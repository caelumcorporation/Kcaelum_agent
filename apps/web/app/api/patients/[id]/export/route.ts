import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import JSZip from "jszip";
import { renderToBuffer } from "@react-pdf/renderer";

import { PlanPdfDocument } from "@/components/plan-pdf";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Exporta TODOS los datos de un paciente en un ZIP (habeas data / portabilidad).
// Solo el nutri dueño del paciente (RLS) puede descargarlo.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: patient } = await supabase
    .from("patients")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!patient) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const [
    { data: measurements },
    { data: plans },
    { data: consultations },
    { data: payments },
    { data: onboarding },
    { data: professional },
  ] = await Promise.all([
    supabase.from("measurements").select("*").eq("patient_id", id),
    supabase.from("meal_plans").select("*").eq("patient_id", id),
    supabase.from("consultations").select("*").eq("patient_id", id),
    supabase
      .from("payments")
      // sin números de tarjeta: solo metadata
      .select("id, amount, currency, method, status, paid_at, created_at, notes")
      .eq("patient_id", id),
    supabase.from("onboarding_responses").select("*").eq("patient_id", id),
    supabase
      .from("professionals")
      .select(
        "full_name, specialty, professional_license, whatsapp_number, pdf_theme, pdf_accent_color, pdf_tagline, legal_disclaimer",
      )
      .eq("id", patient.professional_id)
      .maybeSingle(),
  ]);

  const zip = new JSZip();
  const stamp = new Date().toISOString();
  zip.file(
    "README.txt",
    `Exportación de datos — ${patient.full_name}\nGenerado: ${stamp}\n\n` +
      `Incluye: ficha del paciente, mediciones, planes (JSON + PDF),\n` +
      `consultas, pagos (solo metadata, sin datos de tarjeta) y respuestas\n` +
      `de onboarding. Portabilidad de datos (habeas data).\n`,
  );
  zip.file("patient.json", JSON.stringify(patient, null, 2));
  zip.file("measurements.json", JSON.stringify(measurements ?? [], null, 2));
  zip.file("consultations.json", JSON.stringify(consultations ?? [], null, 2));
  zip.file("payments.json", JSON.stringify(payments ?? [], null, 2));
  zip.file(
    "onboarding_responses.json",
    JSON.stringify(onboarding ?? [], null, 2),
  );

  const plansFolder = zip.folder("plans");
  for (const plan of plans ?? []) {
    plansFolder?.file(`${plan.id}.json`, JSON.stringify(plan, null, 2));

    // PDF por plan (best-effort; si falla, dejamos un .txt con el error).
    try {
      const { data: meals } = await supabase
        .from("meals")
        .select(
          "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, day_type, scheduled_time, order_index",
        )
        .eq("meal_plan_id", plan.id)
        .order("order_index");
      const mealIds = (meals ?? []).map((m) => m.id);
      const { data: items } =
        mealIds.length > 0
          ? await supabase
              .from("meal_items")
              .select(
                "meal_id, custom_name, quantity_g, household_measure, foods(name)",
              )
              .in("meal_id", mealIds)
          : { data: [] };
      const itemsByMeal = new Map<
        string,
        { name: string; quantity_g: number; household_measure: string | null }[]
      >();
      for (const it of items ?? []) {
        const name =
          (it.foods as { name?: string } | null)?.name ??
          it.custom_name ??
          "Alimento";
        const arr = itemsByMeal.get(it.meal_id) ?? [];
        arr.push({
          name,
          quantity_g: Number(it.quantity_g),
          household_measure: it.household_measure,
        });
        itemsByMeal.set(it.meal_id, arr);
      }

      const buffer = await renderToBuffer(
        PlanPdfDocument({
          professionalName: professional?.full_name ?? "—",
          professionalLicense: professional?.professional_license ?? null,
          professionalWhatsapp: professional?.whatsapp_number ?? null,
          patientName: patient.full_name,
          patientGoal: patient.goal ?? null,
          planTitle: plan.title,
          planDescription: plan.description ?? null,
          totalCalories: plan.total_calories ?? 0,
          proteinG: plan.target_protein_g ?? 0,
          carbsG: plan.target_carbs_g ?? 0,
          fatG: plan.target_fat_g ?? 0,
          startDate: plan.start_date,
          endDate: plan.end_date ?? null,
          theme: professional?.pdf_theme ?? null,
          accentColor: professional?.pdf_accent_color ?? null,
          tagline: professional?.pdf_tagline ?? null,
          legalDisclaimer: professional?.legal_disclaimer ?? null,
          indications: [],
          clinicalNotes: null,
          meals: (meals ?? []).map((m) => ({
            day_type:
              m.day_type === "training" || m.day_type === "rest"
                ? m.day_type
                : "both",
            scheduled_time:
              typeof m.scheduled_time === "string"
                ? m.scheduled_time.slice(0, 5)
                : null,
            meal_type: m.meal_type,
            name: m.name,
            description: m.description,
            calories: m.calories ?? 0,
            protein_g: Number(m.protein_g ?? 0),
            carbs_g: Number(m.carbs_g ?? 0),
            fat_g: Number(m.fat_g ?? 0),
            items: itemsByMeal.get(m.id) ?? [],
          })),
        }),
      );
      plansFolder?.file(`${plan.id}.pdf`, buffer);
    } catch (err) {
      plansFolder?.file(
        `${plan.id}.pdf.error.txt`,
        `No se pudo generar el PDF de este plan: ${
          err instanceof Error ? err.message : "error desconocido"
        }`,
      );
    }
  }

  const blob = await zip.generateAsync({ type: "uint8array" });
  const filename = `export-${String(patient.full_name)
    .toLowerCase()
    .replace(/\s+/g, "-")}-${stamp.slice(0, 10)}.zip`;

  return new NextResponse(new Uint8Array(blob), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
