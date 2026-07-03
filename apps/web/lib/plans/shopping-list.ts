// Genera la lista de compras a partir de un plan: agrega items por
// food/custom_name, suma cantidades y agrupa por categoría del alimento.
//
// Además sugiere rotación de proteínas: si el plan repite mucho el mismo
// alimento de proteína magra (pollo, pollo, pollo…), proponemos comprar
// variedad para evitar monotonía. La sugerencia es orientativa, no
// modifica el plan.

import { createClient } from "@/lib/supabase/server";

export type ShoppingItem = {
  food_id: string | null;
  name: string;
  category: string | null;
  exchange_group_code: string | null;
  total_quantity_g: number;
  household_measures: string[];
  appears_in_meals: number;
};

export type ProteinRotationSuggestion = {
  current_pick: string;
  servings_in_plan: number;
  alternatives: Array<{ id: string; name: string }>;
};

export type ShoppingList = {
  items: ShoppingItem[];
  protein_rotation: ProteinRotationSuggestion | null;
};

const PROTEIN_ROTATION_PICKS = [
  "Pechuga de pollo",
  "Pierna de pollo",
  "Bonito",
  "Jurel",
  "Filete de res",
  "Lomo de res",
  "Huevo entero",
  "Frijol canario",
  "Lenteja",
  "Garbanzo",
];

export async function buildShoppingList(
  supabase: ReturnType<typeof createClient>,
  planId: string,
): Promise<ShoppingList | null> {
  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) return null;

  const { data: meals } = await supabase
    .from("meals")
    .select("id")
    .eq("meal_plan_id", planId);

  const mealIds = (meals ?? []).map((m) => m.id);
  if (mealIds.length === 0) {
    return { items: [], protein_rotation: null };
  }

  const { data: items } = await supabase
    .from("meal_items")
    .select(
      "meal_id, food_id, custom_name, quantity_g, household_measure, foods(name, category, exchange_group_id, exchange_groups(code))",
    )
    .in("meal_id", mealIds);

  type Aggregate = ShoppingItem & { _measures: Set<string> };
  const aggregates = new Map<string, Aggregate>();

  type RawFood = {
    name?: string;
    category?: string;
    exchange_group_id?: string | null;
    exchange_groups?: { code?: string } | { code?: string }[] | null;
  };

  (items ?? []).forEach((it) => {
    // Supabase a veces modela las relaciones como objeto y a veces como
    // array según la metadata. Normalizamos a objeto único.
    const rawFood = it.foods as RawFood | RawFood[] | null;
    const food: RawFood | null = Array.isArray(rawFood)
      ? rawFood[0] ?? null
      : rawFood;

    const rawExchange = food?.exchange_groups;
    const exchangeCode = Array.isArray(rawExchange)
      ? rawExchange[0]?.code ?? null
      : rawExchange?.code ?? null;

    const name = food?.name ?? it.custom_name ?? "Alimento";
    const key = it.food_id ?? `custom:${name.toLowerCase()}`;

    const existing = aggregates.get(key);
    if (existing) {
      existing.total_quantity_g += Number(it.quantity_g) || 0;
      existing.appears_in_meals += 1;
      if (it.household_measure) existing._measures.add(it.household_measure);
    } else {
      const measures = new Set<string>();
      if (it.household_measure) measures.add(it.household_measure);
      aggregates.set(key, {
        food_id: it.food_id,
        name,
        category: food?.category ?? null,
        exchange_group_code: exchangeCode,
        total_quantity_g: Number(it.quantity_g) || 0,
        household_measures: [],
        appears_in_meals: 1,
        _measures: measures,
      });
    }
  });

  // Vuelco _measures (Set) a household_measures (Array).
  const shopping: ShoppingItem[] = Array.from(aggregates.values()).map(
    ({ _measures, ...rest }) => ({
      ...rest,
      household_measures: Array.from(_measures),
    }),
  );

  shopping.sort((a, b) => {
    // Primero por categoría (consistente para hacer la compra), después por nombre.
    const ca = a.category ?? "zzz";
    const cb = b.category ?? "zzz";
    if (ca !== cb) return ca.localeCompare(cb);
    return a.name.localeCompare(b.name);
  });

  // Rotación de proteínas: detectamos si hay una sola proteína magra
  // repetida más de N veces; si sí, sugerimos alternativas del catálogo.
  const lean = shopping.filter((s) => s.exchange_group_code === "lean_protein");
  let proteinRotation: ProteinRotationSuggestion | null = null;
  if (lean.length === 1 && lean[0]!.appears_in_meals >= 3) {
    const currentName = lean[0]!.name;
    const { data: alts } = await supabase
      .from("foods")
      .select("id, name, exchange_groups(code)")
      .eq("exchange_groups.code", "lean_protein")
      .not("exchange_group_id", "is", null)
      .neq("name", currentName)
      .limit(50);

    const altsFiltered = (alts ?? [])
      .filter((a) => {
        const eg = a.exchange_groups as { code?: string } | null;
        return eg?.code === "lean_protein";
      })
      .map((a) => ({ id: a.id, name: a.name }))
      .filter((a) =>
        PROTEIN_ROTATION_PICKS.some((pick) =>
          a.name.toLowerCase().includes(pick.toLowerCase()),
        ),
      )
      .slice(0, 5);

    proteinRotation = {
      current_pick: currentName,
      servings_in_plan: lean[0]!.appears_in_meals,
      alternatives: altsFiltered,
    };
  }

  return { items: shopping, protein_rotation: proteinRotation };
}
