"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const VALID_CATEGORIES = new Set([
  "frutas",
  "verduras",
  "tuberculos_andinos",
  "cereales",
  "cereales_andinos",
  "legumbres",
  "carnes",
  "pescados",
  "lacteos",
  "huevos",
  "bebidas",
  "grasas",
  "azucares",
  "comidas_preparadas",
  "snacks",
  "otros",
]);

function strOrNull(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function numOrZero(formData: FormData, key: string): number {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function numOrNull(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

type FoodPayload = {
  professional_id: string;
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  saturated_fat_g: number | null;
  vitamin_d_iu: number | null;
  vitamin_b12_ug: number | null;
  iron_mg: number | null;
  calcium_mg: number | null;
  magnesium_mg: number | null;
  zinc_mg: number | null;
  omega3_g: number | null;
  visibility: string;
  notes: string | null;
  is_typical_peruvian: boolean;
};

function payloadFrom(
  formData: FormData,
  userId: string,
): { error: string; payload: null } | { error: null; payload: FoodPayload } {
  const name = strOrNull(formData, "name");
  if (!name) return { error: "El nombre es obligatorio.", payload: null };

  const category = strOrNull(formData, "category");
  if (!category || !VALID_CATEGORIES.has(category)) {
    return { error: "Selecciona una categoría válida.", payload: null };
  }

  const calories = numOrNull(formData, "calories_per_100g");
  if (calories === null) {
    return {
      error: "Las calorías por 100 g son obligatorias.",
      payload: null,
    };
  }

  const visibilityRaw = strOrNull(formData, "visibility");
  const visibility = visibilityRaw === "community" ? "community" : "private";

  return {
    error: null,
    payload: {
      professional_id: userId,
      name,
      category,
      calories_per_100g: calories,
      protein_g: numOrZero(formData, "protein_g"),
      carbs_g: numOrZero(formData, "carbs_g"),
      fat_g: numOrZero(formData, "fat_g"),
      fiber_g: numOrZero(formData, "fiber_g"),
      sugar_g: numOrZero(formData, "sugar_g"),
      sodium_mg: numOrZero(formData, "sodium_mg"),
      saturated_fat_g: numOrNull(formData, "saturated_fat_g"),
      vitamin_d_iu: numOrNull(formData, "vitamin_d_iu"),
      vitamin_b12_ug: numOrNull(formData, "vitamin_b12_ug"),
      iron_mg: numOrNull(formData, "iron_mg"),
      calcium_mg: numOrNull(formData, "calcium_mg"),
      magnesium_mg: numOrNull(formData, "magnesium_mg"),
      zinc_mg: numOrNull(formData, "zinc_mg"),
      omega3_g: numOrNull(formData, "omega3_g"),
      visibility,
      notes: strOrNull(formData, "notes"),
      is_typical_peruvian: formData.get("is_typical_peruvian") === "on",
    },
  };
}

export async function createFood(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) {
    redirect("/dashboard/foods/new?error=" + encodeURIComponent(result.error));
  }

  const { error } = await supabase.from("foods").insert(result.payload);
  if (error) {
    redirect(
      "/dashboard/foods/new?error=" +
        encodeURIComponent(friendlyDbError(error, "el alimento")),
    );
  }

  revalidatePath("/dashboard/foods");
  redirect("/dashboard/foods");
}

export async function updateFood(foodId: string, formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) {
    redirect(
      `/dashboard/foods/${foodId}/edit?error=` +
        encodeURIComponent(result.error),
    );
  }

  const { error } = await supabase
    .from("foods")
    .update(result.payload)
    .eq("id", foodId);

  if (error) {
    redirect(
      `/dashboard/foods/${foodId}/edit?error=` +
        encodeURIComponent(friendlyDbError(error, "el alimento")),
    );
  }

  revalidatePath("/dashboard/foods");
  redirect("/dashboard/foods");
}

export async function deleteFood(foodId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("foods").delete().eq("id", foodId);

  revalidatePath("/dashboard/foods");
  redirect("/dashboard/foods");
}
