import { NextResponse } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";
import { resolvePortalPatient } from "@/lib/portal/token";

// POST /api/portal/[token]/meal-completed — el paciente marca una comida del
// plan como cumplida. Crea un meal_log (source='web', followed_plan=true).
// Idempotente por (paciente, meal_type, día): si ya está marcada, no duplica.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const patient = await resolvePortalPatient(token);
  if (!patient) {
    return NextResponse.json({ error: "Token inválido" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const mealType = String((body as { mealType?: unknown })?.mealType ?? "");
  const mealPlanId =
    (body as { mealPlanId?: unknown })?.mealPlanId != null
      ? String((body as { mealPlanId?: unknown }).mealPlanId)
      : null;
  if (!mealType) {
    return NextResponse.json({ error: "Falta meal_type" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);

  const { data: existing } = await supabase
    .from("meal_logs")
    .select("id")
    .eq("patient_id", patient.id)
    .eq("meal_type", mealType)
    .gte("logged_at", dayStart.toISOString())
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ ok: true, already: true });
  }

  const { error } = await supabase.from("meal_logs").insert({
    patient_id: patient.id,
    meal_plan_id: mealPlanId,
    meal_type: mealType,
    source: "web",
    followed_plan: true,
  });
  if (error) {
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
