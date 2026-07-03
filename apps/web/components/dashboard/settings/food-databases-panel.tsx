import { cookies } from "next/headers";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

import { updateFoodDatabases } from "@/app/(dashboard)/dashboard/settings/food-databases-actions";

// ── Panel "Bases de alimentos" (Settings) ───────────────────────────
//
// Server Component autónomo: hace su propia query a food_databases (catálogo
// global) y al array `active_food_databases` del professional. Tolerante a
// migración 0054 no aplicada: si la tabla/columna no existe, muestra un aviso
// en lugar de romper la pestaña.
//
// Renderiza un checkbox por base (bandera + nombre + país). Por defecto solo
// CENAN-PE viene marcada. La server action persiste la selección.

type DatabaseRow = {
  code: string;
  name: string;
  country_code: string;
  flag_emoji: string | null;
};

export async function FoodDatabasesPanel({ userId }: { userId: string }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Catálogo global de bases activas. Si falla → migración pendiente.
  const { data: dbData, error: dbErr } = await supabase
    .from("food_databases")
    .select("code, name, country_code, flag_emoji")
    .eq("is_active", true)
    .order("country_code", { ascending: true });

  const migrationMissing = Boolean(dbErr);

  const databases: DatabaseRow[] = Array.isArray(dbData)
    ? dbData.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          code: String(r.code),
          name: typeof r.name === "string" ? r.name : "Sin nombre",
          country_code:
            typeof r.country_code === "string" ? r.country_code : "",
          flag_emoji: typeof r.flag_emoji === "string" ? r.flag_emoji : null,
        };
      })
    : [];

  // Bases activas del nutri. Tolerante: si la columna no existe, default a
  // solo CENAN-PE.
  let active: string[] = ["cenan-pe"];
  const { data: profRow } = await supabase
    .from("professionals")
    .select("active_food_databases")
    .eq("id", userId)
    .maybeSingle();

  if (profRow) {
    const value = (profRow as Record<string, unknown>).active_food_databases;
    if (Array.isArray(value)) {
      const list = value.filter((v): v is string => typeof v === "string");
      if (list.length > 0) active = list;
    }
  }
  const activeSet = new Set(active);

  return (
    <section className="kc-enter-item space-y-5 rounded-xl border border-border bg-card p-6">
      <header>
        <p className="kc-eyebrow mb-2">Catálogo</p>
        <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
          Bases de alimentos
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Fuentes nacionales e internacionales de composición de alimentos.
        </p>
      </header>

      {migrationMissing ? (
        <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
          Las bases de alimentos estarán disponibles tras aplicar la migración (
          <code className="font-mono">0054</code>).
        </p>
      ) : (
        <form action={updateFoodDatabases} className="space-y-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {databases.map((db) => (
              <label
                key={db.code}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-ink has-[:checked]:border-ink"
              >
                <input
                  type="checkbox"
                  name={`db_${db.code}`}
                  defaultChecked={activeSet.has(db.code)}
                  className="size-4 accent-accent"
                />
                <span className="text-lg leading-none" aria-hidden="true">
                  {db.flag_emoji ?? "🏳️"}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{db.name}</span>
                  <span className="block font-mono text-[11px] uppercase tracking-wide text-ink-faint">
                    {db.country_code}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <p className="rounded-lg border border-border bg-surface-soft p-3 text-xs text-ink-muted">
            Las BDs activas aparecerán en el buscador de alimentos del plan
            builder.
          </p>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" variant="primary">
              Guardar bases
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
