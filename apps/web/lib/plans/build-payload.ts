// Helper compartido: lee un plan (meal_plans + meals + meal_items con join
// foods) y arma el PlanPayload listo para mandar al Daily Coach.
//
// Lo usan:
//   - plans/actions.ts (tras generar el plan, envío inicial)
//   - plans/[planId]/actions.ts (botón "Enviar por WhatsApp", reenvío)

import type { PlanPayload } from "@plataforma-nutri/integrations-daily-coach";

import { createClient } from "@/lib/supabase/server";

export async function buildPlanPayloadFromDb(
  supabase: ReturnType<typeof createClient>,
  planId: string,
): Promise<PlanPayload | null> {
  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id, title, description, total_calories")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) return null;

  const { data: persistedMeals } = await supabase
    .from("meals")
    .select("id, meal_type, name, description, calories, order_index")
    .eq("meal_plan_id", planId)
    .order("order_index");

  const persistedMealIds = (persistedMeals ?? []).map((m) => m.id);
  const { data: persistedItems } =
    persistedMealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "meal_id, custom_name, quantity_g, household_measure, order_index, foods(name)",
          )
          .in("meal_id", persistedMealIds)
          .order("order_index")
      : { data: [] as never[] };

  type PayloadItem = PlanPayload["meals"][number]["items"][number];
  const itemsByMealId = new Map<string, PayloadItem[]>();
  (persistedItems ?? []).forEach((it) => {
    const foodRecord = it.foods as { name?: string } | null;
    const arr = itemsByMealId.get(it.meal_id) ?? [];
    arr.push({
      food_name: foodRecord?.name ?? it.custom_name ?? null,
      quantity_g: Number(it.quantity_g),
      household_measure: it.household_measure,
    });
    itemsByMealId.set(it.meal_id, arr);
  });

  return {
    plan_id: plan.id,
    title: plan.title,
    description: plan.description,
    total_calories: plan.total_calories,
    meals: (persistedMeals ?? []).map((m) => ({
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      items: itemsByMealId.get(m.id) ?? [],
    })),
  };
}
