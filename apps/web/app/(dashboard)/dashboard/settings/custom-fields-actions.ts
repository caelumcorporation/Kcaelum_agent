"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

const VALID_FIELD_TYPES = ["text", "number", "select", "date", "boolean"];
const VALID_APPLIES_TO = ["patient", "consultation"];

function back(error?: string): never {
  const q = error
    ? `?tab=campos-propios&error=${encodeURIComponent(error)}`
    : "?tab=campos-propios&saved=1";
  redirect(`/dashboard/settings${q}`);
}

function parseOptions(formData: FormData): string[] {
  const raw = formData.get("options");
  if (typeof raw !== "string") return [];
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 40);
}

export async function createCustomField(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) back("El nombre del campo es obligatorio");

  const fieldTypeRaw = String(formData.get("field_type") ?? "text");
  if (!VALID_FIELD_TYPES.includes(fieldTypeRaw)) back("Tipo de campo inválido");

  const appliesToRaw = String(formData.get("applies_to") ?? "patient");
  const appliesTo = VALID_APPLIES_TO.includes(appliesToRaw)
    ? appliesToRaw
    : "patient";

  const isRequired = formData.get("is_required") != null;

  let options: string[] | null = null;
  if (fieldTypeRaw === "select") {
    options = parseOptions(formData);
    if (options.length === 0) {
      back("Un campo de selección necesita al menos una opción");
    }
  }

  // display_order = (máximo actual) + 1, o 0 si no hay campos.
  const { data: existing } = await supabase
    .from("professional_custom_fields")
    .select("display_order")
    .eq("professional_id", user.id)
    .order("display_order", { ascending: false })
    .limit(1);
  const maxOrder =
    Array.isArray(existing) && existing[0]
      ? Number(existing[0].display_order)
      : -1;
  const displayOrder = Number.isFinite(maxOrder) ? maxOrder + 1 : 0;

  const { error } = await supabase.from("professional_custom_fields").insert({
    professional_id: user.id,
    name,
    field_type: fieldTypeRaw,
    options,
    applies_to: appliesTo,
    is_required: isRequired,
    display_order: displayOrder,
  });

  if (error) back("No se pudo crear. ¿Aplicaste la migración 0064?");
  revalidatePath("/dashboard/settings");
  back();
}

export async function updateCustomField(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) back("Datos incompletos");

  const fieldTypeRaw = String(formData.get("field_type") ?? "text");
  if (!VALID_FIELD_TYPES.includes(fieldTypeRaw)) back("Tipo de campo inválido");

  const appliesToRaw = String(formData.get("applies_to") ?? "patient");
  const appliesTo = VALID_APPLIES_TO.includes(appliesToRaw)
    ? appliesToRaw
    : "patient";

  const isRequired = formData.get("is_required") != null;

  let options: string[] | null = null;
  if (fieldTypeRaw === "select") {
    options = parseOptions(formData);
    if (options.length === 0) {
      back("Un campo de selección necesita al menos una opción");
    }
  }

  await supabase
    .from("professional_custom_fields")
    .update({
      name,
      field_type: fieldTypeRaw,
      options,
      applies_to: appliesTo,
      is_required: isRequired,
    })
    .eq("id", id);

  revalidatePath("/dashboard/settings");
  back();
}

export async function deleteCustomField(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (id) {
    await supabase.from("professional_custom_fields").delete().eq("id", id);
  }
  revalidatePath("/dashboard/settings");
  back();
}

export async function reorderCustomField(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (!id || (direction !== "up" && direction !== "down")) back("Datos incompletos");

  const { data: rows } = await supabase
    .from("professional_custom_fields")
    .select("id, display_order")
    .eq("professional_id", user.id)
    .order("display_order", { ascending: true });

  if (!Array.isArray(rows) || rows.length < 2) {
    revalidatePath("/dashboard/settings");
    back();
  }

  const list = rows as { id: string; display_order: number }[];
  const index = list.findIndex((r) => r.id === id);
  if (index === -1) {
    revalidatePath("/dashboard/settings");
    back();
  }

  const neighborIndex = direction === "up" ? index - 1 : index + 1;
  if (neighborIndex < 0 || neighborIndex >= list.length) {
    // Está en el borde: nada que hacer.
    revalidatePath("/dashboard/settings");
    back();
  }

  const current = list[index]!;
  const neighbor = list[neighborIndex]!;

  await supabase
    .from("professional_custom_fields")
    .update({ display_order: neighbor.display_order })
    .eq("id", current.id);
  await supabase
    .from("professional_custom_fields")
    .update({ display_order: current.display_order })
    .eq("id", neighbor.id);

  revalidatePath("/dashboard/settings");
  back();
}
