import { NextResponse, type NextRequest } from "next/server";

import { requireDailyCoachToken } from "@/lib/daily-coach/auth";
import { createServiceClient } from "@/lib/supabase/service";
import { fetchOffByBarcode } from "@/lib/external-foods/off";

// POST /api/events
//
// Endpoint consumido por el Daily Coach (servicio externo) para emitir
// eventos hacia la Plataforma. La Plataforma los persiste según su tipo.
//
// Auth: header X-Service-Token = DAILY_COACH_SERVICE_TOKEN
//
// Body esperado:
//   {
//     "event_id":    "uuid generado por el cliente (idempotencia)",
//     "type":        "conversation_message" | "meal_logged" | ...,
//     "patient_id":  "uuid del paciente en la Plataforma",
//     "occurred_at": "ISO 8601",
//     "data":        { ... payload específico del tipo ... }
//   }
//
// La respuesta es 200 con { ok: true, persisted: { ... } } o 4xx/5xx con
// { error, detail }.

type EventInput = {
  event_id?: string;
  type: string;
  patient_id: string;
  occurred_at?: string;
  data?: Record<string, unknown>;
};

const VALID_TYPES = new Set([
  "conversation_message",
  "meal_logged",
  "meal_logged_via_barcode",
  "weight_logged",
  "alert_clinical",
  "alert_tca",
  "alert_suplemento_prohibido",
  "alert_plan_change_request",
]);

export async function POST(request: NextRequest) {
  const denied = requireDailyCoachToken(request);
  if (denied) return denied;

  let body: EventInput;
  try {
    body = (await request.json()) as EventInput;
  } catch {
    return NextResponse.json(
      { error: "invalid_json" },
      { status: 400 },
    );
  }

  if (!body.type || !VALID_TYPES.has(body.type)) {
    return NextResponse.json(
      { error: "invalid_event_type", received: body.type, allowed: [...VALID_TYPES] },
      { status: 400 },
    );
  }

  if (!body.patient_id || typeof body.patient_id !== "string") {
    return NextResponse.json(
      { error: "missing_patient_id" },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();

  // Resolver el professional_id a partir del paciente.
  const { data: patient, error: patientErr } = await supabase
    .from("patients")
    .select("id, professional_id")
    .eq("id", body.patient_id)
    .maybeSingle();

  if (patientErr) {
    return NextResponse.json(
      { error: "database_error", detail: patientErr.message },
      { status: 500 },
    );
  }
  if (!patient) {
    return NextResponse.json(
      { error: "patient_not_found", patient_id: body.patient_id },
      { status: 404 },
    );
  }

  const data = body.data ?? {};
  const occurredAt = body.occurred_at ?? new Date().toISOString();

  try {
    switch (body.type) {
      case "conversation_message":
        return await persistConversationMessage(supabase, patient, data, occurredAt);
      case "meal_logged":
        return await persistMealLogged(supabase, patient, data, occurredAt);
      case "meal_logged_via_barcode":
        return await persistMealLoggedViaBarcode(
          supabase,
          patient,
          data,
          occurredAt,
        );
      case "weight_logged":
        return await persistWeightLogged(supabase, patient, data, occurredAt);
      case "alert_clinical":
      case "alert_tca":
      case "alert_suplemento_prohibido":
      case "alert_plan_change_request":
        return await persistAlert(supabase, patient, body.type, data, occurredAt);
      default:
        return NextResponse.json(
          { error: "unhandled_event_type" },
          { status: 400 },
        );
    }
  } catch (e) {
    const detail = e instanceof Error ? e.message : "unknown";
    return NextResponse.json(
      { error: "internal_error", detail },
      { status: 500 },
    );
  }
}

type PatientRef = { id: string; professional_id: string };
type Sb = ReturnType<typeof createServiceClient>;

// --------- handlers por tipo ---------

async function persistConversationMessage(
  supabase: Sb,
  patient: PatientRef,
  data: Record<string, unknown>,
  occurredAt: string,
) {
  const role = String(data.role ?? "user");
  const content = String(data.content ?? "").trim();
  if (!content) {
    return NextResponse.json(
      { error: "missing_content" },
      { status: 400 },
    );
  }

  // Buscar conversación activa daily_coach_external para este paciente,
  // o crear una nueva.
  const { data: existing } = await supabase
    .from("agent_conversations")
    .select("id")
    .eq("patient_id", patient.id)
    .eq("agent_type", "daily_coach_external")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let conversationId = existing?.id;
  if (!conversationId) {
    const { data: created, error } = await supabase
      .from("agent_conversations")
      .insert({
        professional_id: patient.professional_id,
        patient_id: patient.id,
        agent_type: "daily_coach_external",
        channel: "whatsapp",
        status: "active",
        title: "Conversación Daily Coach",
      })
      .select("id")
      .single();
    if (error || !created) {
      throw new Error(error?.message ?? "no se pudo crear la conversación");
    }
    conversationId = created.id;
  }

  const { data: inserted, error: msgErr } = await supabase
    .from("agent_messages")
    .insert({
      conversation_id: conversationId,
      role,
      content,
      created_at: occurredAt,
    })
    .select("id")
    .single();
  if (msgErr) throw new Error(msgErr.message);

  return NextResponse.json({
    ok: true,
    persisted: {
      table: "agent_messages",
      id: inserted.id,
      conversation_id: conversationId,
    },
  });
}

async function persistMealLogged(
  supabase: Sb,
  patient: PatientRef,
  data: Record<string, unknown>,
  occurredAt: string,
) {
  const mealType = String(data.meal_type ?? "lunch");
  const description = stringOrNull(data.description);
  const photoUrl = stringOrNull(data.photo_url);
  const followedPlan = data.followed_plan == null ? null : Boolean(data.followed_plan);
  const notes = stringOrNull(data.notes);

  const { data: inserted, error } = await supabase
    .from("meal_logs")
    .insert({
      patient_id: patient.id,
      meal_type: mealType,
      description,
      photo_url: photoUrl,
      logged_at: occurredAt,
      source: "daily_coach",
      followed_plan: followedPlan,
      notes,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  return NextResponse.json({
    ok: true,
    persisted: { table: "meal_logs", id: inserted.id },
  });
}

// meal_logged_via_barcode: el paciente escaneó un producto. Busca el food por
// barcode (o lo crea desde OFF como alimento comunitario aportado por el
// paciente) y registra el consumo en meal_logs.
async function persistMealLoggedViaBarcode(
  supabase: Sb,
  patient: PatientRef,
  data: Record<string, unknown>,
  occurredAt: string,
) {
  const barcode = stringOrNull(data.barcode);
  if (!barcode) {
    return NextResponse.json({ error: "missing_barcode" }, { status: 400 });
  }
  const mealType = String(data.meal_type ?? "lunch");
  const quantityG = numberOrNull(data.quantity_g);

  // 1. ¿Existe ya la entrada comunitaria para este barcode?
  const { data: existing } = await supabase
    .from("foods")
    .select("id, scan_count")
    .eq("source", "off")
    .eq("external_id", barcode)
    .is("professional_id", null)
    .maybeSingle();

  let foodId: string | null = existing?.id ?? null;
  let foodWasNew = false;

  if (existing) {
    // Suma escaneo y evalúa auto-promoción de visibilidad.
    await supabase
      .from("foods")
      .update({ scan_count: (existing.scan_count ?? 0) + 1 })
      .eq("id", existing.id);
    await supabase.rpc("maybe_promote_food_visibility", {
      food_id: existing.id,
    });
  } else {
    // 2. No existe: consultar OFF e insertar como comunitario del paciente.
    const mapped = await fetchOffByBarcode(barcode);
    if (mapped) {
      const { data: inserted, error } = await supabase
        .from("foods")
        .insert({
          professional_id: null,
          name: mapped.name,
          category: mapped.category,
          calories_per_100g: mapped.calories_per_100g,
          protein_g: mapped.protein_g,
          carbs_g: mapped.carbs_g,
          fat_g: mapped.fat_g,
          fiber_g: mapped.fiber_g,
          sugar_g: mapped.sugar_g,
          sodium_mg: mapped.sodium_mg,
          saturated_fat_g: mapped.saturated_fat_g,
          vitamin_d_iu: mapped.vitamin_d_iu,
          vitamin_b12_ug: mapped.vitamin_b12_ug,
          iron_mg: mapped.iron_mg,
          calcium_mg: mapped.calcium_mg,
          magnesium_mg: mapped.magnesium_mg,
          zinc_mg: mapped.zinc_mg,
          omega3_g: mapped.omega3_g,
          source: "off",
          external_id: mapped.external_id,
          external_source_url: mapped.external_source_url,
          visibility: "community",
          scan_count: 1,
          contributed_by_patient_id: patient.id,
        })
        .select("id")
        .single();
      if (!error && inserted) {
        foodId = inserted.id;
        foodWasNew = true;
      }
    }
  }

  // 3. Registrar el consumo en meal_logs.
  const { data: log, error: logErr } = await supabase
    .from("meal_logs")
    .insert({
      patient_id: patient.id,
      meal_type: mealType,
      food_id: foodId,
      quantity_g: quantityG,
      logged_at: occurredAt,
      source: "patient_scan",
    })
    .select("id")
    .single();
  if (logErr) throw new Error(logErr.message);

  return NextResponse.json({
    ok: true,
    persisted: {
      table: "meal_logs",
      id: log.id,
      food_was_new: foodWasNew,
    },
  });
}

async function persistWeightLogged(
  supabase: Sb,
  patient: PatientRef,
  data: Record<string, unknown>,
  occurredAt: string,
) {
  const weightKg = numberOrNull(data.weight_kg);
  if (weightKg == null || weightKg <= 0) {
    return NextResponse.json(
      { error: "invalid_weight_kg" },
      { status: 400 },
    );
  }
  const notes = stringOrNull(data.notes);

  const { data: inserted, error } = await supabase
    .from("measurements")
    .insert({
      patient_id: patient.id,
      measured_at: occurredAt.slice(0, 10),
      weight_kg: weightKg,
      notes,
      source: "daily_coach",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  return NextResponse.json({
    ok: true,
    persisted: { table: "measurements", id: inserted.id },
  });
}

async function persistAlert(
  supabase: Sb,
  patient: PatientRef,
  type: string,
  data: Record<string, unknown>,
  occurredAt: string,
) {
  const { data: inserted, error } = await supabase
    .from("agent_actions")
    .insert({
      patient_id: patient.id,
      professional_id: patient.professional_id,
      agent_type: "daily_coach_external",
      action_type: type,
      payload: { ...data, occurred_at: occurredAt },
      reviewed_by_professional: false,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  return NextResponse.json({
    ok: true,
    persisted: { table: "agent_actions", id: inserted.id, action_type: type },
  });
}

// --------- helpers ---------

function stringOrNull(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function numberOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
