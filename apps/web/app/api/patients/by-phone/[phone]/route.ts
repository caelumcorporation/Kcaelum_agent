import { NextResponse, type NextRequest } from "next/server";

import { requireDailyCoachToken } from "@/lib/daily-coach/auth";
import { createServiceClient } from "@/lib/supabase/service";

// GET /api/patients/by-phone/{phone_e164}
//
// Endpoint consumido por el Daily Coach (servicio externo) para obtener la
// ficha completa de un paciente identificado por su número de WhatsApp en
// formato E.164 (ej. +51999999999).
//
// Auth: header X-Service-Token = DAILY_COACH_SERVICE_TOKEN
// 404 si no hay paciente activo con ese número.
//
// El cliente debe URL-encodear el "+" si lo manda: %2B51999999999 o sin él.
// Aceptamos ambos formatos y normalizamos.

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ phone: string }> },
) {
  const denied = requireDailyCoachToken(request);
  if (denied) return denied;

  const { phone: rawPhone } = await params;
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return NextResponse.json(
      { error: "invalid_phone", detail: "Formato esperado: E.164 (+51999999999)" },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();

  const { data: patient, error } = await supabase
    .from("patients")
    .select(
      `
        id,
        professional_id,
        full_name,
        email,
        phone,
        whatsapp_number,
        birth_date,
        gender,
        initial_weight_kg,
        height_cm,
        target_weight_kg,
        goal,
        allergies,
        medical_conditions,
        medications,
        food_preferences,
        food_dislikes,
        lesions,
        supplements_authorized,
        supplements_prohibited,
        process_stage,
        notes,
        active,
        last_activity_at,
        created_at
      `,
    )
    .eq("whatsapp_number", phone)
    .eq("active", true)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "database_error", detail: error.message },
      { status: 500 },
    );
  }

  if (!patient) {
    return NextResponse.json(
      { error: "patient_not_found", phone },
      { status: 404 },
    );
  }

  // Profesional responsable
  const { data: professional } = await supabase
    .from("professionals")
    .select(
      "id, full_name, specialty, whatsapp_number, phone, country, city",
    )
    .eq("id", patient.professional_id)
    .maybeSingle();

  // Plan vigente (activo más reciente)
  const { data: plan } = await supabase
    .from("meal_plans")
    .select(
      "id, title, description, total_calories, target_protein_g, target_carbs_g, target_fat_g, format, start_date, end_date, generated_by_ai",
    )
    .eq("patient_id", patient.id)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let meals: unknown[] = [];
  if (plan) {
    const { data: planMeals } = await supabase
      .from("meals")
      .select(
        "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, order_index",
      )
      .eq("meal_plan_id", plan.id)
      .order("order_index");

    const mealIds = (planMeals ?? []).map((m) => m.id);
    const { data: items } =
      mealIds.length > 0
        ? await supabase
            .from("meal_items")
            .select(
              "id, meal_id, food_id, custom_name, quantity_g, household_measure, order_index, foods(name)",
            )
            .in("meal_id", mealIds)
            .order("order_index")
        : { data: [] as never[] };

    const itemsByMeal = new Map<string, unknown[]>();
    (items ?? []).forEach((it) => {
      const arr = itemsByMeal.get(it.meal_id) ?? [];
      arr.push({
        food_id: it.food_id,
        food_name:
          (it.foods as { name?: string } | null)?.name ?? it.custom_name,
        custom_name: it.custom_name,
        quantity_g: Number(it.quantity_g),
        household_measure: it.household_measure,
      });
      itemsByMeal.set(it.meal_id, arr);
    });

    meals = (planMeals ?? []).map((m) => ({
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      protein_g: m.protein_g != null ? Number(m.protein_g) : null,
      carbs_g: m.carbs_g != null ? Number(m.carbs_g) : null,
      fat_g: m.fat_g != null ? Number(m.fat_g) : null,
      items: itemsByMeal.get(m.id) ?? [],
    }));
  }

  return NextResponse.json({
    patient: {
      id: patient.id,
      full_name: patient.full_name,
      email: patient.email,
      phone: patient.phone,
      whatsapp_number: patient.whatsapp_number,
      birth_date: patient.birth_date,
      gender: patient.gender,
      initial_weight_kg: numOrNull(patient.initial_weight_kg),
      height_cm: numOrNull(patient.height_cm),
      target_weight_kg: numOrNull(patient.target_weight_kg),
      goal: patient.goal,
      process_stage: patient.process_stage,
      last_activity_at: patient.last_activity_at,
      created_at: patient.created_at,
    },
    restrictions: {
      allergies: patient.allergies,
      medical_conditions: patient.medical_conditions,
      medications: patient.medications,
      lesions: patient.lesions,
      food_preferences: patient.food_preferences,
      food_dislikes: patient.food_dislikes,
    },
    supplements: {
      authorized: patient.supplements_authorized,
      prohibited: patient.supplements_prohibited,
    },
    notes: patient.notes,
    plan: plan
      ? {
          id: plan.id,
          title: plan.title,
          description: plan.description,
          total_calories: plan.total_calories,
          target_protein_g: plan.target_protein_g,
          target_carbs_g: plan.target_carbs_g,
          target_fat_g: plan.target_fat_g,
          format: plan.format,
          start_date: plan.start_date,
          end_date: plan.end_date,
          generated_by_ai: plan.generated_by_ai,
          meals,
        }
      : null,
    professional: professional
      ? {
          id: professional.id,
          full_name: professional.full_name,
          specialty: professional.specialty,
          whatsapp_number: professional.whatsapp_number,
          phone: professional.phone,
          country: professional.country,
          city: professional.city,
        }
      : null,
  });
}

function normalizePhone(raw: string): string | null {
  const decoded = decodeURIComponent(raw).trim();
  // Aceptar con o sin "+" y sin espacios/guiones; reescribir a E.164.
  const stripped = decoded.replace(/[\s\-()]/g, "");
  if (!stripped) return null;
  const withPlus = stripped.startsWith("+") ? stripped : `+${stripped}`;
  // E.164: + seguido de 8 a 15 dígitos.
  if (!/^\+\d{8,15}$/.test(withPlus)) return null;
  return withPlus;
}

function numOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
