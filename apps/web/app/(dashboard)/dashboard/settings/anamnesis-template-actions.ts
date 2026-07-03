"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

const VALID_KINDS = ["first_visit", "followup", "custom"];

function parseSections(formData: FormData): string[] {
  const raw = formData.get("sections");
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((s) => String(s).trim())
        .filter((s) => s.length > 0)
        .slice(0, 40);
    }
  } catch {
    /* ignore */
  }
  return [];
}

function back(error?: string) {
  const q = error
    ? `?tab=anamnesis&error=${encodeURIComponent(error)}`
    : "?tab=anamnesis&saved=1";
  redirect(`/dashboard/settings${q}`);
}

export async function createAnamnesisTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) back("El nombre de la plantilla es obligatorio");

  const kindRaw = String(formData.get("kind") ?? "custom");
  const kind = VALID_KINDS.includes(kindRaw) ? kindRaw : "custom";

  const { error } = await supabase.from("anamnesis_templates").insert({
    professional_id: user.id,
    name,
    kind,
    sections: parseSections(formData),
    is_default: false,
  });

  if (error) back("No se pudo crear. ¿Aplicaste la migración 0052?");
  revalidatePath("/dashboard/settings");
  back();
}

export async function updateAnamnesisTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) back("Datos incompletos");

  await supabase
    .from("anamnesis_templates")
    .update({ name, sections: parseSections(formData) })
    .eq("id", id);

  revalidatePath("/dashboard/settings");
  back();
}

export async function deleteAnamnesisTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const id = String(formData.get("id") ?? "");
  if (id) {
    await supabase.from("anamnesis_templates").delete().eq("id", id);
  }
  revalidatePath("/dashboard/settings");
  back();
}

export async function setDefaultAnamnesisTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const kind = String(formData.get("kind") ?? "");
  if (!id) back("Datos incompletos");

  // Solo una plantilla default por tipo: limpia el resto del mismo kind.
  await supabase
    .from("anamnesis_templates")
    .update({ is_default: false })
    .eq("professional_id", user.id)
    .eq("kind", kind);
  await supabase
    .from("anamnesis_templates")
    .update({ is_default: true })
    .eq("id", id);

  revalidatePath("/dashboard/settings");
  back();
}
