import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";

import { PlanPdfDocument } from "@/components/plan-pdf";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ planId: string }> },
) {
  const { planId } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: plan } = await supabase
    .from("meal_plans")
    .select(
      "id, patient_id, professional_id, title, description, total_calories, target_protein_g, target_carbs_g, target_fat_g, start_date, end_date, has_training_variant, clinical_notes",
    )
    .eq("id", planId)
    .maybeSingle();

  if (!plan) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const [
    { data: patient },
    { data: professional },
    { data: meals },
    { data: indicationsRaw },
  ] = await Promise.all([
    supabase
      .from("patients")
      .select("full_name, goal")
      .eq("id", plan.patient_id)
      .maybeSingle(),
    supabase
      .from("professionals")
      .select(
        "full_name, specialty, professional_license, whatsapp_number, pdf_theme, pdf_accent_color, pdf_tagline, legal_disclaimer",
      )
      .eq("id", plan.professional_id)
      .maybeSingle(),
    supabase
      .from("meals")
      .select(
        "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, day_type, scheduled_time, order_index",
      )
      .eq("meal_plan_id", planId)
      .order("order_index"),
    supabase
      .from("plan_indications")
      .select("type, title, content, order_index")
      .eq("meal_plan_id", planId)
      .order("order_index"),
  ]);

  const indications = (indicationsRaw ?? []).map((ind) => ({
    type: ind.type as string,
    title: (ind.title ?? null) as string | null,
    content: ind.content as string,
  }));

  const mealIds = (meals ?? []).map((m) => m.id);
  const { data: items } =
    mealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "id, meal_id, custom_name, quantity_g, household_measure, slot_index, order_index, foods(name)",
          )
          .in("meal_id", mealIds)
          .order("slot_index")
          .order("order_index")
      : { data: [] };

  // Agrupamos los items por (meal_id, slot_index). Slots con varias
  // alternativas se aplastan a un solo "item" cuyo `name` lista las
  // alternativas separadas con "  o  ". Cantidad/medida casera se toman
  // del primer item del slot (típicamente todas las alternativas comparten
  // porción).
  type Slot = { slot_index: number; items: Array<{
    name: string;
    quantity_g: number;
    household_measure: string | null;
  }>; };
  const slotsByMeal = new Map<string, Map<number, Slot>>();
  (items ?? []).forEach((it) => {
    const name =
      (it.foods as { name?: string } | null)?.name ??
      it.custom_name ??
      "Alimento";
    const mealMap =
      slotsByMeal.get(it.meal_id) ?? new Map<number, Slot>();
    const slotIdx = Number(it.slot_index ?? 0);
    const slot = mealMap.get(slotIdx) ?? {
      slot_index: slotIdx,
      items: [],
    };
    slot.items.push({
      name,
      quantity_g: Number(it.quantity_g),
      household_measure: it.household_measure,
    });
    mealMap.set(slotIdx, slot);
    slotsByMeal.set(it.meal_id, mealMap);
  });
  const itemsByMeal = new Map<
    string,
    Array<{
      name: string;
      quantity_g: number;
      household_measure: string | null;
    }>
  >();
  slotsByMeal.forEach((mealMap, mealId) => {
    const slots = Array.from(mealMap.values()).sort(
      (a, b) => a.slot_index - b.slot_index,
    );
    const flat = slots.map((slot) => {
      const first = slot.items[0]!;
      if (slot.items.length === 1) return first;
      const alternativesText = slot.items.map((i) => i.name).join("  o  ");
      return {
        name: alternativesText,
        quantity_g: first.quantity_g,
        household_measure: first.household_measure,
      };
    });
    itemsByMeal.set(mealId, flat);
  });

  const buffer = await renderToBuffer(
    PlanPdfDocument({
      professionalName: professional?.full_name ?? "—",
      professionalSpecialty: formatSpecialty(professional?.specialty),
      professionalLicense: professional?.professional_license ?? null,
      professionalWhatsapp: professional?.whatsapp_number ?? null,
      patientName: patient?.full_name ?? "—",
      patientGoal: patient?.goal ?? null,
      planTitle: plan.title,
      planDescription: plan.description,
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
      hasTrainingVariant: plan.has_training_variant ?? false,
      clinicalNotes: (plan.clinical_notes ?? null) as unknown as
        | {
            schedule?: string | null;
            non_negotiable?: string | null;
            digestion?: string | null;
            hydration?: string | null;
            consultation?: string | null;
          }
        | null,
      indications,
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

  const filename = `plan-${(patient?.full_name ?? "paciente")
    .toLowerCase()
    .replace(/\s+/g, "-")}-${plan.start_date}.pdf`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function formatSpecialty(value: string | null | undefined): string | null {
  if (!value) return null;
  const map: Record<string, string> = {
    nutricionista: "Nutricionista",
    entrenador: "Entrenador personal",
    nutricionista_deportivo: "Nutricionista deportivo",
    ambos: "Nutricionista y entrenador",
  };
  return map[value] ?? value;
}
