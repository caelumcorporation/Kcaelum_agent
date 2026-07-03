import { NextResponse } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";
import { resolvePortalPatient } from "@/lib/portal/token";

// POST /api/portal/[token]/weight  — el paciente registra su peso de hoy desde
// el portal. Valida el token → paciente y crea una medición con source='patient'.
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
  const weight = Number((body as { weight?: unknown })?.weight);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 400) {
    return NextResponse.json({ error: "Peso inválido" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const today = new Date().toISOString().slice(0, 10);
  // Un registro por día: si ya existe medición hoy, actualiza el peso.
  const { data: existing } = await supabase
    .from("measurements")
    .select("id")
    .eq("patient_id", patient.id)
    .eq("measured_at", today)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("measurements")
      .update({ weight_kg: weight, source: "patient" })
      .eq("id", existing.id);
  } else {
    const { error } = await supabase.from("measurements").insert({
      patient_id: patient.id,
      weight_kg: weight,
      measured_at: today,
      source: "patient",
    });
    if (error) {
      return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
