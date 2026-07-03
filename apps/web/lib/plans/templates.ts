// Helpers para plantillas de plan. Tabla plan_templates (0001):
// id, professional_id, title, total_calories, format, meals_json jsonb,
// times_used, created_at.

import { createClient } from "@/lib/supabase/server";

export type TemplateMealJson = {
  meal_type: string;
  name: string;
  description: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  items: Array<{
    food_id: string | null;
    custom_name: string | null;
    quantity_g: number;
    household_measure: string | null;
  }>;
};

export type TemplateBlob = {
  description: string | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  meals: TemplateMealJson[];
};

/**
 * Lee un plan + meals + items y devuelve el blob serializado para
 * guardar como plantilla.
 */
export async function buildTemplateBlobFromPlan(
  supabase: ReturnType<typeof createClient>,
  planId: string,
): Promise<{
  title: string;
  total_calories: number | null;
  format: string;
  blob: TemplateBlob;
} | null> {
  const { data: plan } = await supabase
    .from("meal_plans")
    .select(
      "id, title, description, total_calories, target_protein_g, target_carbs_g, target_fat_g, format",
    )
    .eq("id", planId)
    .maybeSingle();
  if (!plan) return null;

  const { data: meals } = await supabase
    .from("meals")
    .select(
      "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, order_index",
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

  const itemsByMeal = new Map<string, TemplateMealJson["items"]>();
  (items ?? []).forEach((it) => {
    const arr = itemsByMeal.get(it.meal_id) ?? [];
    arr.push({
      food_id: it.food_id,
      custom_name: it.custom_name,
      quantity_g: Number(it.quantity_g),
      household_measure: it.household_measure,
    });
    itemsByMeal.set(it.meal_id, arr);
  });

  return {
    title: plan.title,
    total_calories: plan.total_calories,
    format: plan.format ?? "flexible",
    blob: {
      description: plan.description,
      target_protein_g: plan.target_protein_g,
      target_carbs_g: plan.target_carbs_g,
      target_fat_g: plan.target_fat_g,
      meals: (meals ?? []).map((m) => ({
        meal_type: m.meal_type,
        name: m.name,
        description: m.description,
        calories: m.calories,
        protein_g: m.protein_g != null ? Number(m.protein_g) : null,
        carbs_g: m.carbs_g != null ? Number(m.carbs_g) : null,
        fat_g: m.fat_g != null ? Number(m.fat_g) : null,
        items: itemsByMeal.get(m.id) ?? [],
      })),
    },
  };
}

/**
 * Crea un meal_plan + meals + items para un paciente desde un template.
 * Devuelve el id del plan creado.
 */
export async function createPlanFromTemplateBlob(
  supabase: ReturnType<typeof createClient>,
  args: {
    patientId: string;
    professionalId: string;
    templateId: string;
    title: string;
    totalCalories: number | null;
    format: string;
    blob: TemplateBlob;
  },
): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: created, error } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: args.patientId,
      professional_id: args.professionalId,
      title: args.title,
      description: args.blob.description,
      total_calories: args.totalCalories,
      target_protein_g: args.blob.target_protein_g,
      target_carbs_g: args.blob.target_carbs_g,
      target_fat_g: args.blob.target_fat_g,
      format: args.format,
      start_date: today,
      active: true,
      generated_by_ai: false,
      ai_prompt: null,
    })
    .select("id")
    .single();
  if (error || !created) return null;

  const planId = created.id;

  // Validar food_id contra catálogo.
  const { data: foods } = await supabase.from("foods").select("id");
  const validFoodIds = new Set((foods ?? []).map((f) => f.id));

  const mealsPayload = args.blob.meals.map((m, idx) => ({
    meal_plan_id: planId,
    meal_type: m.meal_type,
    name: m.name,
    description: m.description,
    calories: m.calories,
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
    order_index: idx,
  }));

  const { data: insertedMeals } = await supabase
    .from("meals")
    .insert(mealsPayload)
    .select("id, order_index")
    .order("order_index");

  if (insertedMeals && insertedMeals.length > 0) {
    const itemsPayload = insertedMeals.flatMap((meal) => {
      const draft = args.blob.meals[meal.order_index];
      if (!draft) return [];
      return draft.items.map((it, idx) => {
        const validatedFoodId =
          it.food_id && validFoodIds.has(it.food_id) ? it.food_id : null;
        return {
          meal_id: meal.id,
          food_id: validatedFoodId,
          custom_name: it.custom_name,
          quantity_g: it.quantity_g,
          household_measure: it.household_measure,
          order_index: idx,
        };
      });
    });
    if (itemsPayload.length > 0) {
      await supabase.from("meal_items").insert(itemsPayload);
    }
  }

  // Incrementar times_used del template.
  const { data: tpl } = await supabase
    .from("plan_templates")
    .select("times_used")
    .eq("id", args.templateId)
    .maybeSingle();
  if (tpl) {
    await supabase
      .from("plan_templates")
      .update({ times_used: (tpl.times_used ?? 0) + 1 })
      .eq("id", args.templateId);
  }

  return planId;
}
