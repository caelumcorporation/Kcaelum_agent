"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const ROUTE = "/dashboard/equivalencias";

const VALID_MEAL_TYPES = new Set(["desayuno", "almuerzo", "cena", "merienda"]);

function strOrNull(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function numOrNull(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function mealTypeOrNull(formData: FormData): string | null {
  const v = strOrNull(formData, "meal_type");
  if (!v) return null;
  return VALID_MEAL_TYPES.has(v) ? v : null;
}

function ok(): never {
  revalidatePath(ROUTE);
  redirect(`${ROUTE}?saved=1`);
}

function fail(message: string): never {
  redirect(`${ROUTE}?error=${encodeURIComponent(message)}`);
}

async function requireUser() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function createGroup(formData: FormData) {
  const { supabase, user } = await requireUser();

  const name = strOrNull(formData, "name");
  if (!name) fail("El nombre del grupo es obligatorio.");

  const { count } = await supabase
    .from("equivalence_groups")
    .select("id", { count: "exact", head: true })
    .eq("professional_id", user.id);

  const { error } = await supabase.from("equivalence_groups").insert({
    professional_id: user.id,
    name,
    meal_type: mealTypeOrNull(formData),
    display_order: count ?? 0,
  });
  if (error) fail(friendlyDbError(error, "el grupo"));

  ok();
}

export async function renameGroup(formData: FormData) {
  const { supabase } = await requireUser();

  const id = strOrNull(formData, "id");
  if (!id) fail("Falta el identificador del grupo.");

  const name = strOrNull(formData, "name");
  if (!name) fail("El nombre del grupo es obligatorio.");

  const { error } = await supabase
    .from("equivalence_groups")
    .update({ name, meal_type: mealTypeOrNull(formData) })
    .eq("id", id);
  if (error) fail(friendlyDbError(error, "el grupo"));

  ok();
}

export async function deleteGroup(formData: FormData) {
  const { supabase } = await requireUser();

  const id = strOrNull(formData, "id");
  if (!id) fail("Falta el identificador del grupo.");

  const { error } = await supabase
    .from("equivalence_groups")
    .delete()
    .eq("id", id);
  if (error) fail(friendlyDbError(error, "el grupo"));

  ok();
}

export async function addItem(formData: FormData) {
  const { supabase } = await requireUser();

  const groupId = strOrNull(formData, "group_id");
  if (!groupId) fail("Falta el grupo al que agregar el alimento.");

  const foodId = strOrNull(formData, "food_id");
  if (!foodId) fail("Selecciona un alimento.");

  const { count } = await supabase
    .from("equivalence_group_items")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId);

  // La policy de subconsulta (with check) garantiza que el grupo sea del nutri.
  const { error } = await supabase.from("equivalence_group_items").insert({
    group_id: groupId,
    food_id: foodId,
    amount_grams: numOrNull(formData, "amount_grams"),
    amount_units: numOrNull(formData, "amount_units"),
    unit_label: strOrNull(formData, "unit_label"),
    display_order: count ?? 0,
  });
  if (error) fail(friendlyDbError(error, "el alimento equivalente"));

  ok();
}

export async function removeItem(formData: FormData) {
  const { supabase } = await requireUser();

  const id = strOrNull(formData, "id");
  if (!id) fail("Falta el identificador del alimento.");

  const { error } = await supabase
    .from("equivalence_group_items")
    .delete()
    .eq("id", id);
  if (error) fail(friendlyDbError(error, "el alimento equivalente"));

  ok();
}

export async function reorderItem(formData: FormData) {
  const { supabase } = await requireUser();

  const id = strOrNull(formData, "id");
  if (!id) fail("Falta el identificador del alimento.");

  const directionRaw = strOrNull(formData, "direction");
  const direction = directionRaw === "up" ? "up" : "down";

  // Item actual.
  const { data: current } = await supabase
    .from("equivalence_group_items")
    .select("id, group_id, display_order")
    .eq("id", id)
    .maybeSingle();
  if (!current) fail("No se encontró el alimento a reordenar.");

  // Vecino: el item adyacente por display_order dentro del mismo grupo.
  const neighborQuery = supabase
    .from("equivalence_group_items")
    .select("id, display_order")
    .eq("group_id", current.group_id)
    .limit(1);

  const { data: neighbors } =
    direction === "up"
      ? await neighborQuery
          .lt("display_order", current.display_order)
          .order("display_order", { ascending: false })
      : await neighborQuery
          .gt("display_order", current.display_order)
          .order("display_order", { ascending: true });

  const neighbor = neighbors?.[0];
  if (!neighbor) ok(); // Ya está en el extremo; nada que hacer.

  // Swap de display_order.
  const { error: e1 } = await supabase
    .from("equivalence_group_items")
    .update({ display_order: neighbor.display_order })
    .eq("id", current.id);
  const { error: e2 } = await supabase
    .from("equivalence_group_items")
    .update({ display_order: current.display_order })
    .eq("id", neighbor.id);
  if (e1 || e2) fail(friendlyDbError(e1 ?? e2, "el orden"));

  ok();
}
