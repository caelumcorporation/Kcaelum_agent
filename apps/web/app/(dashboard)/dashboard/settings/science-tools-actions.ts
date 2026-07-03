"use server";

// Server actions de la pestaña "Herramientas científicas" (tab=ciencia).
//
// Esta pestaña puede contener varias secciones (% grasa, FFQ, …). Este archivo
// solo cubre la sección de % grasa (Bloque 3). Otras secciones (p. ej. FFQ)
// viven en sus propios archivos de acciones para evitar choques entre agentes.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  PROFESSIONAL_BODY_FAT_METHODS,
  type BodyFatMethod,
} from "@/lib/anthropometry/body-fat";

function isValidMethod(value: unknown): value is BodyFatMethod {
  return (
    typeof value === "string" &&
    (PROFESSIONAL_BODY_FAT_METHODS as readonly string[]).includes(value)
  );
}

export async function updateBodyFatMethod(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const raw = formData.get("body_fat_method");
  if (!isValidMethod(raw)) {
    redirect(
      `/dashboard/settings?tab=ciencia&error=${encodeURIComponent(
        "Método de % grasa no válido.",
      )}`,
    );
  }

  const { error } = await supabase
    .from("professionals")
    .update({ body_fat_method: raw, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updateBodyFatMethod]", error);
    redirect(
      `/dashboard/settings?tab=ciencia&error=${encodeURIComponent(
        "No se pudo guardar. Puede que falte la migración 0056.",
      )}`,
    );
  }

  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?tab=ciencia&saved=1");
}
