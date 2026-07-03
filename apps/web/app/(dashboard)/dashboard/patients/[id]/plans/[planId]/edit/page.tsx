import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  PlanEditor,
  type EditorPlan,
  type FoodOption,
} from "@/components/dashboard/plan-editor";
import {
  type AthleteModules,
  EMPTY_ATHLETE_MODULES,
} from "@/lib/plans/athlete-types";
import { createClient } from "@/lib/supabase/server";

import { updatePlanContents } from "./actions";

type Params = Promise<{ id: string; planId: string }>;
type SearchParams = Promise<{ error?: string }>;

export default async function EditPlanPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id, planId } = await params;
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: plan } = await supabase
    .from("meal_plans")
    .select(
      "id, patient_id, title, description, has_training_variant, clinical_notes, mode, hydration_protocol, sodium_protocol, water_cut, carb_cycling, protein_detail, supplements, micronutrients_target, training_timing, recovery_indicators, body_composition_targets",
    )
    .eq("id", planId)
    .maybeSingle();
  if (!plan) notFound();

  const { data: patient } = await supabase
    .from("patients")
    .select("full_name")
    .eq("id", id)
    .maybeSingle();
  if (!patient) notFound();

  const { data: meals } = await supabase
    .from("meals")
    .select(
      "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, day_type, scheduled_time, order_index",
    )
    .eq("meal_plan_id", planId)
    .order("order_index");

  const mealIds = (meals ?? []).map((m) => m.id);
  const { data: items } =
    mealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "meal_id, food_id, custom_name, quantity_g, household_measure, order_index",
          )
          .in("meal_id", mealIds)
          .order("order_index")
      : { data: [] as never[] };

  const itemsByMealId = new Map<string, EditorPlan["meals"][number]["items"]>();
  (items ?? []).forEach((it) => {
    const arr = itemsByMealId.get(it.meal_id) ?? [];
    arr.push({
      food_id: it.food_id,
      custom_name: it.custom_name,
      quantity_g: Number(it.quantity_g),
      household_measure: it.household_measure,
    });
    itemsByMealId.set(it.meal_id, arr);
  });

  const planRow = plan as Record<string, unknown>;
  // Cada columna jsonb viene como objeto ya parseado o null.
  const athlete: AthleteModules = {
    ...EMPTY_ATHLETE_MODULES,
    hydration_protocol:
      (planRow.hydration_protocol as AthleteModules["hydration_protocol"]) ??
      null,
    sodium_protocol:
      (planRow.sodium_protocol as AthleteModules["sodium_protocol"]) ?? null,
    water_cut: (planRow.water_cut as AthleteModules["water_cut"]) ?? null,
    carb_cycling:
      (planRow.carb_cycling as AthleteModules["carb_cycling"]) ?? null,
    protein_detail:
      (planRow.protein_detail as AthleteModules["protein_detail"]) ?? null,
    supplements:
      (planRow.supplements as AthleteModules["supplements"]) ?? null,
    micronutrients_target:
      (planRow.micronutrients_target as AthleteModules["micronutrients_target"]) ??
      null,
    training_timing:
      (planRow.training_timing as AthleteModules["training_timing"]) ?? null,
    recovery_indicators:
      (planRow.recovery_indicators as AthleteModules["recovery_indicators"]) ??
      null,
    body_composition_targets:
      (planRow.body_composition_targets as AthleteModules["body_composition_targets"]) ??
      null,
  };

  const cn = (plan.clinical_notes ?? {}) as Record<string, unknown>;
  const initial: EditorPlan = {
    title: plan.title,
    description: plan.description,
    has_training_variant: plan.has_training_variant ?? false,
    mode: planRow.mode === "athlete" ? "athlete" : "basic",
    athlete,
    clinical_notes: {
      schedule: typeof cn.schedule === "string" ? cn.schedule : null,
      non_negotiable:
        typeof cn.non_negotiable === "string" ? cn.non_negotiable : null,
      digestion: typeof cn.digestion === "string" ? cn.digestion : null,
      hydration: typeof cn.hydration === "string" ? cn.hydration : null,
      consultation:
        typeof cn.consultation === "string" ? cn.consultation : null,
    },
    meals: (meals ?? []).map((m) => ({
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      protein_g: m.protein_g != null ? Number(m.protein_g) : null,
      carbs_g: m.carbs_g != null ? Number(m.carbs_g) : null,
      fat_g: m.fat_g != null ? Number(m.fat_g) : null,
      day_type:
        m.day_type === "training" || m.day_type === "rest"
          ? m.day_type
          : "both",
      scheduled_time:
        typeof m.scheduled_time === "string"
          ? m.scheduled_time.slice(0, 5)
          : null,
      items: itemsByMealId.get(m.id) ?? [],
    })),
  };

  const { data: foodsRaw } = await supabase
    .from("foods")
    .select("id, name, category")
    .order("name");
  const foods: FoodOption[] = (foodsRaw ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    category: f.category ?? null,
  }));

  async function action(formData: FormData) {
    "use server";
    await updatePlanContents(id, planId, formData);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}/plans/${planId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al plan
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          Editar plan
        </h1>
        <p className="mt-2 text-muted-foreground">
          {patient.full_name}. Agrega, quita o ajusta items y guarda. Al
          guardar, el plan se vuelve a enviar al Daily Coach.
        </p>
      </div>

      <PlanEditor
        action={action}
        initial={initial}
        foods={foods}
        cancelHref={`/dashboard/patients/${id}/plans/${planId}`}
        error={error}
      />
    </div>
  );
}
