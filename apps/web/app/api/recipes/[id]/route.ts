import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// GET /api/recipes/[id]
//
// Devuelve una receta visible (RLS) con sus ingredientes ya mapeados a la
// forma de meal_items, para expandirla dentro de una comida del plan:
//   { id, name, servings, items: [{ food_id, custom_name, quantity_g,
//     household_measure }] }

type IngredientRow = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number | null;
  household_measure: string | null;
  order_index: number | null;
  food: { name: string } | null;
};
type RecipeRow = {
  id: string;
  name: string;
  servings: number | null;
  recipe_ingredients: IngredientRow[] | null;
};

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

  const { data, error } = await supabase
    .from("recipes")
    .select(
      "id, name, servings, " +
        "recipe_ingredients(food_id, custom_name, quantity_g, household_measure, order_index, food:foods(name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "database_error", detail: error.message },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const recipe = data as unknown as RecipeRow;
  const items = [...(recipe.recipe_ingredients ?? [])]
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    .map((ing) => ({
      food_id: ing.food_id,
      // Si el ingrediente está atado a un food, el editor usa food_id; si no,
      // arrastra el nombre custom de la receta.
      custom_name: ing.food_id ? null : (ing.custom_name ?? ing.food?.name ?? null),
      quantity_g: ing.quantity_g ?? 0,
      household_measure: ing.household_measure,
    }));

  return NextResponse.json({
    id: recipe.id,
    name: recipe.name,
    servings: recipe.servings ?? 1,
    items,
  });
}
