import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { formatRecipeCategory } from "@/components/dashboard/recipe-form";

import { deleteRecipe } from "../../actions";

type Params = Promise<{ id: string }>;

type IngredientRow = {
  id: string;
  custom_name: string | null;
  quantity_g: number | null;
  household_measure: string | null;
  order_index: number | null;
  food: { name: string; calories_per_100g: number | null } | null;
};
type StepRow = { id: string; step_number: number; instruction: string };
type RecipeRow = {
  id: string;
  name: string;
  category: string;
  difficulty: string;
  prep_time_min: number | null;
  description: string | null;
  servings: number | null;
  visibility: string;
  professional_id: string;
  recipe_ingredients: IngredientRow[] | null;
  recipe_steps: StepRow[] | null;
};

const DIFFICULTY_LABEL: Record<string, string> = {
  facil: "Fácil",
  medio: "Medio",
  dificil: "Difícil",
};

export default async function RecipeDetailPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("recipes")
    .select(
      "id, name, category, difficulty, prep_time_min, description, servings, visibility, professional_id, " +
        "recipe_ingredients(id, custom_name, quantity_g, household_measure, order_index, food:foods(name, calories_per_100g)), " +
        "recipe_steps(id, step_number, instruction)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const recipe = data as unknown as RecipeRow;
  const isOwner = user?.id === recipe.professional_id;

  const ingredients = [...(recipe.recipe_ingredients ?? [])].sort(
    (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
  );
  const steps = [...(recipe.recipe_steps ?? [])].sort(
    (a, b) => a.step_number - b.step_number,
  );

  const totalKcal = ingredients.reduce((acc, ing) => {
    const cal = ing.food?.calories_per_100g ?? 0;
    const q = ing.quantity_g ?? 0;
    return acc + (cal * q) / 100;
  }, 0);
  const servings = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;

  async function remove() {
    "use server";
    await deleteRecipe(id);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard/recipes"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a recetas
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          {recipe.name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {formatRecipeCategory(recipe.category)} ·{" "}
          {DIFFICULTY_LABEL[recipe.difficulty] ?? recipe.difficulty}
          {recipe.prep_time_min ? ` · ${recipe.prep_time_min} min` : ""} ·{" "}
          {servings} {servings === 1 ? "porción" : "porciones"}
        </p>
      </div>

      {recipe.description && (
        <p className="text-sm text-foreground">{recipe.description}</p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Ingredientes</h2>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {ingredients.map((ing) => (
            <li
              key={ing.id}
              className="flex items-center justify-between px-4 py-2 text-sm"
            >
              <span className="text-foreground">
                {ing.food?.name ?? ing.custom_name ?? "Ingrediente"}
              </span>
              <span className="text-muted-foreground">
                {ing.quantity_g ?? 0} g
                {ing.household_measure ? ` · ${ing.household_measure}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Preparación</h2>
        <ol className="space-y-2">
          {steps.map((s) => (
            <li key={s.id} className="flex gap-3 text-sm">
              <span className="font-medium text-muted-foreground">
                {s.step_number}.
              </span>
              <span className="text-foreground">{s.instruction}</span>
            </li>
          ))}
          {steps.length === 0 && (
            <li className="text-sm text-muted-foreground">Sin pasos.</li>
          )}
        </ol>
      </section>

      <section className="rounded-lg border border-border bg-secondary/40 p-4 text-sm">
        <span className="font-semibold text-foreground">
          {(totalKcal / servings).toFixed(0)} kcal
        </span>{" "}
        <span className="text-muted-foreground">por porción</span>
      </section>

      {isOwner && (
        <form action={remove} className="border-t border-border pt-4">
          <Button type="submit" variant="outline" size="sm">
            <Trash2 className="size-4" aria-hidden="true" />
            Eliminar receta
          </Button>
        </form>
      )}
    </div>
  );
}
