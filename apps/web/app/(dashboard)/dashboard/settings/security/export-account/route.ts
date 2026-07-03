import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// GET /dashboard/settings/security/export-account
// Exporta TODOS los datos del nutri (respetando RLS por professional_id) como
// un único JSON descargable. Requisito de compliance (Ley 29733 Perú +
// portabilidad App Store / Google Play) antes de eliminar la cuenta.
export async function GET() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  // Cada query queda acotada a las filas del nutri por RLS (auth.uid()).
  const [
    professional,
    patients,
    measurements,
    mealPlans,
    consultations,
    payments,
    appointments,
    patientNotes,
  ] = await Promise.all([
    supabase.from("professionals").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("patients").select("*"),
    supabase.from("measurements").select("*"),
    supabase.from("meal_plans").select("*"),
    supabase.from("consultations").select("*"),
    supabase.from("payments").select("*"),
    supabase.from("appointments").select("*"),
    supabase.from("patient_notes").select("*"),
  ]);

  const bundle = {
    exported_at: new Date().toISOString(),
    account_email: user.email,
    professional: professional.data ?? null,
    patients: patients.data ?? [],
    measurements: measurements.data ?? [],
    meal_plans: mealPlans.data ?? [],
    consultations: consultations.data ?? [],
    payments: payments.data ?? [],
    appointments: appointments.data ?? [],
    patient_notes: patientNotes.data ?? [],
  };

  const filename = `kcaelum-datos-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(bundle, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
