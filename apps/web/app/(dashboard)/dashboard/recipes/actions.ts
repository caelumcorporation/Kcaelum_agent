"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const VALID_CATEGORIES = new Set([
  "entrada",
  "plato_principal",
  "postre",
  "snack",
  "batido",
  "ensalada",
  "sopa",
  "otro",
]);
const VALID_DIFFICULTY = new Set(["facil", "medio", "dificil"]);

function strOrNull(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function intOrNull(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

type IngredientInput = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
  order_index: number;
};
type StepInput = { step_number: number; instruction: string };

function parseIngredients(raw: string | null): IngredientInput[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x, idx): IngredientInput | null => {
        if (typeof x !== "object" || x === null) return null;
        const o = x as Record<string, unknown>;
        const quantity = Number(o.quantity_g);
        if (!Number.isFinite(quantity) || quantity <= 0) return null;
        const foodId = typeof o.food_id === "string" ? o.food_id : null;
        const customName =
          typeof o.custom_name === "string" && o.custom_name.trim() !== ""
            ? o.custom_name.trim()
            : null;
        if (!foodId && !customName) return null;
        return {
          food_id: foodId,
          custom_name: foodId ? null : customName,
          quantity_g: quantity,
          household_measure:
            typeof o.household_measure === "string" &&
            o.household_measure.trim() !== ""
              ? o.household_measure.trim()
              : null,
          order_index:
            typeof o.order_index === "number" ? o.order_index : idx,
        };
      })
      .filter((x): x is IngredientInput => x !== null);
  } catch {
    return [];
  }
}

function parseSteps(raw: string | null): StepInput[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x, idx): StepInput | null => {
        if (typeof x !== "object" || x === null) return null;
        const o = x as Record<string, unknown>;
        const instruction =
          typeof o.instruction === "string" ? o.instruction.trim() : "";
        if (instruction === "") return null;
        return {
          step_number:
            typeof o.step_number === "number" ? o.step_number : idx + 1,
          instruction,
        };
      })
      .filter((x): x is StepInput => x !== null);
  } catch {
    return [];
  }
}

export async function createRecipe(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const fail = (msg: string) =>
    redirect("/dashboard/recipes/new?error=" + encodeURIComponent(msg));

  const name = strOrNull(formData, "name");
  if (!name) fail("El nombre de la receta es obligatorio.");

  const category = strOrNull(formData, "category");
  if (!category || !VALID_CATEGORIES.has(category)) {
    fail("Selecciona una categoría válida.");
  }

  const difficultyRaw = strOrNull(formData, "difficulty") ?? "medio";
  const difficulty = VALID_DIFFICULTY.has(difficultyRaw)
    ? difficultyRaw
    : "medio";

  const servings = intOrNull(formData, "servings") ?? 1;
  const visibilityRaw = strOrNull(formData, "visibility");
  const visibility = visibilityRaw === "community" ? "community" : "private";

  const ingredients = parseIngredients(formData.get("ingredients") as string | null);
  const steps = parseSteps(formData.get("steps") as string | null);

  if (ingredients.length === 0) {
    fail("Agrega al menos un ingrediente.");
  }

  const { data: recipe, error } = await supabase
    .from("recipes")
    .insert({
      professional_id: user.id,
      name,
      category,
      difficulty,
      prep_time_min: intOrNull(formData, "prep_time_min"),
      image_url: strOrNull(formData, "image_url"),
      description: strOrNull(formData, "description"),
      servings: servings > 0 ? servings : 1,
      visibility,
    })
    .select("id")
    .single();

  if (error || !recipe) {
    fail(friendlyDbError(error, "la receta"));
  }

  const recipeId = recipe!.id as string;

  if (ingredients.length > 0) {
    const { error: ingErr } = await supabase.from("recipe_ingredients").insert(
      ingredients.map((i) => ({
        recipe_id: recipeId,
        food_id: i.food_id,
        custom_name: i.custom_name,
        quantity_g: i.quantity_g,
        household_measure: i.household_measure,
        order_index: i.order_index,
      })),
    );
    if (ingErr) fail(friendlyDbError(ingErr, "los ingredientes"));
  }

  if (steps.length > 0) {
    const { error: stepErr } = await supabase.from("recipe_steps").insert(
      steps.map((s) => ({
        recipe_id: recipeId,
        step_number: s.step_number,
        instruction: s.instruction,
      })),
    );
    if (stepErr) fail(friendlyDbError(stepErr, "los pasos"));
  }

  revalidatePath("/dashboard/recipes");
  redirect("/dashboard/recipes");
}

export async function deleteRecipe(recipeId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("recipes").delete().eq("id", recipeId);

  revalidatePath("/dashboard/recipes");
  redirect("/dashboard/recipes");
}
