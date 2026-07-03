import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

// GET /api/plans/[planId]/preview — datos del plan para el modal de vista
// previa del dashboard. Auth por RLS (solo el profesional dueño ve su plan).

// Columnas jsonb del "modo deportista" (migración 0025). Si alguna trae
// contenido, el modal muestra la sección colapsable.
const ATHLETE_FIELDS = [
  ["hydration_protocol", "Hidratación"],
  ["sodium_protocol", "Sodio"],
  ["water_cut", "Corte de agua"],
  ["carb_cycling", "Carb cycling"],
  ["protein_detail", "Proteína"],
  ["supplements", "Suplementos"],
  ["micronutrients_target", "Micronutrientes"],
  ["training_timing", "Timing de entreno"],
  ["recovery_indicators", "Recuperación"],
  ["body_composition_targets", "Composición corporal"],
] as const;

function notEmpty(v: unknown): boolean {
  if (v == null) return false;
  if (typeof v === "string") return v.trim() !== "";
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v as object).length > 0;
  return true;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ planId: string }> },
) {
  const { planId } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "No autorizado" }, { status: 401 });
  }

  const { data: plan } = await supabase
    .from("meal_plans")
    .select("*")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) {
    return NextResponse.json({ ok: false, message: "Plan no encontrado" }, { status: 404 });
  }

  const [{ data: meals }, { data: indications }, { data: patient }, { data: token }] =
    await Promise.all([
      supabase
        .from("meals")
        .select(
          "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, order_index, scheduled_time, day_type",
        )
        .eq("meal_plan_id", planId)
        .order("order_index"),
      supabase
        .from("plan_indications")
        .select("id, type, title, content, order_index")
        .eq("meal_plan_id", planId)
        .order("order_index"),
      supabase
        .from("patients")
        .select("full_name")
        .eq("id", plan.patient_id)
        .maybeSingle(),
      supabase
        .from("plan_share_tokens")
        .select("token")
        .eq("meal_plan_id", planId)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const mealRows = meals ?? [];
  const mealIds = mealRows.map((m) => m.id as string);
  const { data: items } =
    mealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "id, meal_id, custom_name, quantity_g, household_measure, order_index, foods(name)",
          )
          .in("meal_id", mealIds)
          .order("order_index")
      : { data: [] as unknown[] };

  const itemsByMeal = new Map<string, { name: string; quantityG: number | null; householdMeasure: string | null }[]>();
  for (const it of (items ?? []) as {
    meal_id: string;
    custom_name: string | null;
    quantity_g: number | null;
    household_measure: string | null;
    foods: { name: string } | null;
  }[]) {
    const arr = itemsByMeal.get(it.meal_id) ?? [];
    arr.push({
      name: it.foods?.name ?? it.custom_name ?? "Alimento",
      quantityG: it.quantity_g != null ? Number(it.quantity_g) : null,
      householdMeasure: it.household_measure,
    });
    itemsByMeal.set(it.meal_id, arr);
  }

  const athlete = ATHLETE_FIELDS.filter(([key]) => notEmpty(plan[key])).map(
    ([key, label]) => ({
      label,
      summary: summarize(plan[key]),
    }),
  );

  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const shareUrl = token?.token ? `${siteUrl}/plan/${token.token}` : null;

  return NextResponse.json({
    ok: true,
    patientId: plan.patient_id,
    patientName: patient?.full_name ?? null,
    plan: {
      title: plan.title,
      description: plan.description,
      total_calories: plan.total_calories,
      target_protein_g: plan.target_protein_g,
      target_carbs_g: plan.target_carbs_g,
      target_fat_g: plan.target_fat_g,
      format: plan.format,
      created_at: plan.created_at,
    },
    meals: mealRows.map((m) => ({
      mealType: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      proteinG: m.protein_g != null ? Number(m.protein_g) : null,
      carbsG: m.carbs_g != null ? Number(m.carbs_g) : null,
      fatG: m.fat_g != null ? Number(m.fat_g) : null,
      scheduledTime: m.scheduled_time,
      dayType: m.day_type,
      items: itemsByMeal.get(m.id as string) ?? [],
    })),
    indications: (indications ?? []).map((i) => ({
      type: i.type,
      title: i.title,
      content: i.content,
    })),
    athlete,
    shareUrl,
  });
}

// Resumen compacto de un campo jsonb del modo deportista para mostrarlo sin
// volcar el objeto crudo.
function summarize(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.slice(0, 300);
  if (Array.isArray(v)) return v.map((x) => String(typeof x === "object" ? JSON.stringify(x) : x)).join(", ").slice(0, 300);
  if (typeof v === "object") {
    return Object.entries(v as Record<string, unknown>)
      .map(([k, val]) => `${k}: ${typeof val === "object" ? JSON.stringify(val) : String(val)}`)
      .join(" · ")
      .slice(0, 400);
  }
  return String(v);
}
