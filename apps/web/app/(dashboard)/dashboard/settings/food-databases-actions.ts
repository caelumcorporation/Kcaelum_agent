"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// ── Server action de la pestaña "Bases de alimentos" ────────────────
//
// Persiste el array `active_food_databases` del professional. Recibe un
// checkbox por cada base (name = `db_<code>`); recopila los que vienen
// marcados ("on"), valida contra el catálogo real de food_databases y
// guarda la lista. CENAN-PE queda siempre activa como base mínima.

function ok(): never {
  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?tab=alimentos&saved=1");
}

function fail(message: string): never {
  redirect(
    `/dashboard/settings?tab=alimentos&error=${encodeURIComponent(message)}`,
  );
}

export async function updateFoodDatabases(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Códigos válidos según el catálogo global. Si la tabla aún no existe
  // (migración 0054 sin aplicar), avisamos sin romper.
  const { data: dbRows, error: dbErr } = await supabase
    .from("food_databases")
    .select("code")
    .eq("is_active", true);

  if (dbErr) {
    console.error("[settings/updateFoodDatabases] catálogo", dbErr);
    fail("No se pudo guardar. Falta aplicar la migración 0054.");
  }

  const validCodes = new Set(
    (dbRows ?? [])
      .map((r) => (typeof r.code === "string" ? r.code : null))
      .filter((c): c is string => c !== null),
  );

  // Recolecta los códigos marcados en el formulario (name = `db_<code>`).
  const selected = new Set<string>();
  for (const code of validCodes) {
    if (formData.get(`db_${code}`) === "on") selected.add(code);
  }

  // CENAN-PE es la base mínima: si existe en el catálogo, siempre activa.
  if (validCodes.has("cenan-pe")) selected.add("cenan-pe");

  // Si el nutri desmarcó todo y no hay CENAN-PE en catálogo, dejamos al
  // menos una base para no vaciar el buscador.
  const active = Array.from(selected);
  if (active.length === 0 && validCodes.size > 0) {
    const first = Array.from(validCodes)[0];
    if (first) active.push(first);
  }

  const { error } = await supabase
    .from("professionals")
    .update({
      active_food_databases: active,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updateFoodDatabases]", error);
    fail("No se pudo guardar. Falta aplicar la migración 0054.");
  }

  ok();
}
