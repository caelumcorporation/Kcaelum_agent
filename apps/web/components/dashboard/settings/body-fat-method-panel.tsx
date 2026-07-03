import { cookies } from "next/headers";

import { Button } from "@/components/ui/button";
import {
  BODY_FAT_METHOD_META,
  PROFESSIONAL_BODY_FAT_METHODS,
  DEFAULT_BODY_FAT_METHOD,
  SKINFOLD_LABELS,
  asBodyFatMethod,
  requiredSkinfolds,
  type BodyFatMethod,
} from "@/lib/anthropometry/body-fat";
import { createClient } from "@/lib/supabase/server";

import { updateBodyFatMethod } from "@/app/(dashboard)/dashboard/settings/science-tools-actions";

// Sección "% de grasa corporal" dentro de la pestaña "Herramientas
// científicas" (tab=ciencia). Autocontenida: lee professionals.body_fat_method
// de forma tolerante a la migración 0056 no aplicada.
//
// La pestaña "ciencia" puede contener más secciones (p. ej. FFQ): este panel
// renderiza SOLO la sección de % grasa, sin asumir nada del resto.
export async function BodyFatMethodPanel({ userId }: { userId: string }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Tolerante: si la columna no existe (migración 0056 pendiente), Supabase
  // devuelve error → caemos al default y mostramos la nota de migración.
  const { data, error } = await supabase
    .from("professionals")
    .select("body_fat_method")
    .eq("id", userId)
    .maybeSingle();

  const migrationMissing = Boolean(error);
  const current: BodyFatMethod = migrationMissing
    ? DEFAULT_BODY_FAT_METHOD
    : asBodyFatMethod((data as { body_fat_method?: unknown } | null)?.body_fat_method);

  return (
    <section
      className="kc-enter-item space-y-5 rounded-xl border border-border bg-card p-6"
      style={{ "--kc-i": 0 } as React.CSSProperties}
    >
      <header>
        <p className="kc-eyebrow mb-2">Antropometría</p>
        <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
          Método de cálculo de % grasa
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Fórmula con la que se estima el porcentaje de grasa corporal a partir
          de los pliegues cutáneos de cada medición.
        </p>
      </header>

      {migrationMissing ? (
        <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
          La configuración del método de % grasa estará disponible tras aplicar
          la migración (<code className="font-mono">0056</code>). Por ahora se
          usa <span className="font-medium text-ink">Yuhasz</span> por defecto.
        </p>
      ) : (
        <form action={updateBodyFatMethod} className="space-y-4">
          <fieldset className="space-y-2.5">
            {PROFESSIONAL_BODY_FAT_METHODS.map((method) => {
              const meta = BODY_FAT_METHOD_META[method];
              const required = requiredSkinfolds(method, "male");
              const requiredFemale = requiredSkinfolds(method, "female");
              const sameForBoth =
                required.length === requiredFemale.length &&
                required.every((k, i) => k === requiredFemale[i]);

              return (
                <label
                  key={method}
                  className="flex cursor-pointer flex-col gap-1 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-ink transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-glow"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="body_fat_method"
                      value={method}
                      defaultChecked={current === method}
                      className="size-4 accent-accent"
                    />
                    <span className="font-medium text-ink">{meta.label}</span>
                  </span>
                  <span className="pl-[26px] text-xs text-ink-muted">
                    {meta.short}
                  </span>
                  {meta.needsBodyDensity ? (
                    <span className="pl-[26px] text-[11px] text-ink-faint">
                      Requiere una densidad corporal estimada.
                    </span>
                  ) : sameForBoth ? (
                    <span className="pl-[26px] text-[11px] text-ink-faint">
                      Pliegues:{" "}
                      {required.map((k) => SKINFOLD_LABELS[k]).join(" · ")}
                    </span>
                  ) : (
                    <span className="pl-[26px] text-[11px] text-ink-faint">
                      Hombres:{" "}
                      {required.map((k) => SKINFOLD_LABELS[k]).join(" · ")} —
                      Mujeres:{" "}
                      {requiredFemale
                        .map((k) => SKINFOLD_LABELS[k])
                        .join(" · ")}
                    </span>
                  )}
                </label>
              );
            })}
          </fieldset>

          <p className="rounded-lg border border-border bg-surface-soft p-3 text-xs text-ink-muted">
            Yuhasz es orientativo (suma de pliegues). Jackson-Pollock estima la
            densidad corporal y la convierte a % grasa con Siri. Siri y Brozek
            parten de una densidad corporal ya estimada.
          </p>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" variant="primary">
              Guardar método
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
