import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import {
  EquivalenceGroupsManager,
  type EquivalenceGroupView,
  type FoodOption,
} from "@/components/dashboard/equivalencias/equivalence-groups-manager";
import { createClient } from "@/lib/supabase/server";

import {
  addItem,
  createGroup,
  deleteGroup,
  removeItem,
  renameGroup,
  reorderItem,
} from "./actions";

type SearchParams = Promise<{ saved?: string; error?: string }>;

type FoodRow = {
  id: string;
  name: string;
  calories_per_100g: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

type GroupRow = {
  id: string;
  name: string;
  meal_type: string | null;
  display_order: number;
};

type ItemRow = {
  id: string;
  group_id: string;
  food_id: string | null;
  amount_grams: number | null;
  amount_units: number | null;
  unit_label: string | null;
  display_order: number;
};

// Macros de un item con gramaje conocido (food.<x> por 100 g * gramos / 100).
// Si el item usa medidas caseras sin gramos, no podemos derivar macros: 0.
function itemMacros(food: FoodRow | undefined, grams: number | null) {
  if (!food || grams === null || grams <= 0) {
    return { protein: 0, carbs: 0, fat: 0, calories: 0 };
  }
  const factor = grams / 100;
  return {
    protein: (food.protein_g ?? 0) * factor,
    carbs: (food.carbs_g ?? 0) * factor,
    fat: (food.fat_g ?? 0) * factor,
    calories: (food.calories_per_100g ?? 0) * factor,
  };
}

export default async function EquivalenciasPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { saved, error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: groups }, { data: items }, { data: foods }] =
    await Promise.all([
      supabase
        .from("equivalence_groups")
        .select("id, name, meal_type, display_order")
        .eq("professional_id", user.id)
        .order("display_order", { ascending: true }),
      supabase
        .from("equivalence_group_items")
        .select(
          "id, group_id, food_id, amount_grams, amount_units, unit_label, display_order",
        )
        .order("group_id", { ascending: true })
        .order("display_order", { ascending: true }),
      supabase
        .from("foods")
        .select("id, name, calories_per_100g, protein_g, carbs_g, fat_g")
        .or(`professional_id.is.null,professional_id.eq.${user.id}`)
        .order("name", { ascending: true })
        .limit(500),
    ]);

  const groupRows = (groups ?? []) as GroupRow[];
  const itemRows = (items ?? []) as ItemRow[];
  const foodRows = (foods ?? []) as FoodRow[];

  const foodById = new Map<string, FoodRow>();
  for (const f of foodRows) foodById.set(f.id, f);

  const foodOptions: FoodOption[] = foodRows.map((f) => ({
    id: f.id,
    name: f.name,
    caloriesPer100g: f.calories_per_100g ?? 0,
    proteinG: f.protein_g ?? 0,
    carbsG: f.carbs_g ?? 0,
    fatG: f.fat_g ?? 0,
  }));

  const groupViews: EquivalenceGroupView[] = groupRows.map((g) => {
    const groupItems = itemRows.filter((it) => it.group_id === g.id);
    const agg = { protein: 0, carbs: 0, fat: 0, calories: 0 };

    const viewItems = groupItems.map((it) => {
      const food = it.food_id ? foodById.get(it.food_id) : undefined;
      const macros = itemMacros(food, it.amount_grams);
      agg.protein += macros.protein;
      agg.carbs += macros.carbs;
      agg.fat += macros.fat;
      agg.calories += macros.calories;
      return {
        id: it.id,
        foodId: it.food_id,
        foodName: food?.name ?? "(alimento eliminado)",
        amountGrams: it.amount_grams,
        amountUnits: it.amount_units,
        unitLabel: it.unit_label,
        macros,
      };
    });

    return {
      id: g.id,
      name: g.name,
      mealType: g.meal_type,
      items: viewItems,
      macros: agg,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catálogo"
        title="Equivalencias"
        sub="Arma grupos de intercambio con nombre propio (ej. «proteína desayuno», «carbos almuerzo»). Cada grupo lista alimentos equivalentes con su gramaje y muestra un donut de macros derivado."
      />

      {saved === "1" ? (
        <p className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-glow px-3 py-2 text-sm text-accent">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Cambios guardados.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <EquivalenceGroupsManager
        groups={groupViews}
        foods={foodOptions}
        createGroupAction={createGroup}
        renameGroupAction={renameGroup}
        deleteGroupAction={deleteGroup}
        addItemAction={addItem}
        removeItemAction={removeItem}
        reorderItemAction={reorderItem}
      />
    </div>
  );
}
