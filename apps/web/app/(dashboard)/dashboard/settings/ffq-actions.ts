"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// Parsea el campo oculto `items` (JSON serializado por el editor client).
function parseItems(formData: FormData): string[] {
  const raw = formData.get("items");
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((s) => String(s).trim())
        .filter((s) => s.length > 0)
        .slice(0, 60);
    }
  } catch {
    /* ignore */
  }
  return [];
}

function back(error?: string) {
  const q = error
    ? `?tab=ciencia&error=${encodeURIComponent(error)}`
    : "?tab=ciencia&saved=1";
  redirect(`/dashboard/settings${q}`);
}

export async function createFfqGroup(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) back("El nombre del grupo es obligatorio");

  const { error } = await supabase.from("ffq_groups").insert({
    professional_id: user.id,
    name,
    items: parseItems(formData),
    is_default: false,
  });

  if (error) back("No se pudo crear. ¿Aplicaste la migración 0058?");
  revalidatePath("/dashboard/settings");
  back();
}

export async function updateFfqGroup(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) back("Datos incompletos");

  // La RLS impide editar grupos globales (professional_id null) o ajenos.
  await supabase
    .from("ffq_groups")
    .update({ name, items: parseItems(formData) })
    .eq("id", id)
    .eq("professional_id", user.id);

  revalidatePath("/dashboard/settings");
  back();
}

export async function deleteFfqGroup(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (id) {
    // Solo grupos propios: los globales no se borran (RLS + filtro explícito).
    await supabase
      .from("ffq_groups")
      .delete()
      .eq("id", id)
      .eq("professional_id", user.id);
  }
  revalidatePath("/dashboard/settings");
  back();
}
