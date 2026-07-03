"use client";

// Builder Flexible (equivalencias custom del profesional) — Lote C.
//
// A diferencia de los 9 grupos INTA fijos, usa la librería de equivalencias del
// profesional (equivalence_groups + equivalence_group_items, migración 0065).
// El nutri arma cada comida agregando grupos de su librería y eligiendo cuántas
// porciones; el paciente luego sustituye libremente entre las opciones del
// grupo. Donut de distribución de kcal por grupo en tiempo real.
//
// Serializa a hidden "plan_blob" (meals/items) para saveBuilderV2.

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/select";
import type { PlanTargetsV2 } from "./types";

export type EquivOption = {
  id: string;
  label: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type EquivGroupLib = {
  id: string;
  name: string;
  meal_type: string | null;
  options: EquivOption[];
};

const MEAL_ROWS = [
  { meal_type: "breakfast", label: "Desayuno", time: "07:30" },
  { meal_type: "morning_snack", label: "Media mañana", time: "10:30" },
  { meal_type: "lunch", label: "Almuerzo", time: "13:30" },
  { meal_type: "afternoon_snack", label: "Media tarde", time: "17:00" },
  { meal_type: "dinner", label: "Cena", time: "20:00" },
  { meal_type: "evening_snack", label: "Noche", time: "22:00" },
] as const;

const DONUT_COLORS = [
  "#1F4E3D",
  "#2A6B53",
  "#4a9fd4",
  "#d4a838",
  "#c33a52",
  "#8a6bbf",
  "#3a8bc2",
  "#5c503f",
];

type MealGroupRef = { uid: string; groupId: string; servings: number };

let seq = 0;
const nextUid = () => `fg_${(seq += 1)}`;

// Macros promedio de un grupo (promedio de sus opciones).
function avgMacros(group: EquivGroupLib): {
  kcal: number;
  p: number;
  c: number;
  f: number;
} {
  if (group.options.length === 0) return { kcal: 0, p: 0, c: 0, f: 0 };
  const sum = group.options.reduce(
    (acc, o) => ({
      kcal: acc.kcal + o.kcal,
      p: acc.p + o.protein_g,
      c: acc.c + o.carbs_g,
      f: acc.f + o.fat_g,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
  const n = group.options.length;
  return { kcal: sum.kcal / n, p: sum.p / n, c: sum.c / n, f: sum.f / n };
}

export function BuilderFlexible({
  library,
  targets,
}: {
  library: EquivGroupLib[];
  targets: PlanTargetsV2;
}) {
  const libById = useMemo(() => {
    const m = new Map<string, EquivGroupLib>();
    library.forEach((g) => m.set(g.id, g));
    return m;
  }, [library]);

  // Estado: por comida, lista de grupos agregados.
  const [meals, setMeals] = useState<Record<string, MealGroupRef[]>>({});

  function addGroup(meal: string, groupId: string) {
    if (!groupId) return;
    setMeals((prev) => ({
      ...prev,
      [meal]: [...(prev[meal] ?? []), { uid: nextUid(), groupId, servings: 1 }],
    }));
  }
  function removeGroup(meal: string, uid: string) {
    setMeals((prev) => ({
      ...prev,
      [meal]: (prev[meal] ?? []).filter((r) => r.uid !== uid),
    }));
  }
  function setServings(meal: string, uid: string, servings: number) {
    setMeals((prev) => ({
      ...prev,
      [meal]: (prev[meal] ?? []).map((r) =>
        r.uid === uid ? { ...r, servings: Math.max(0.5, servings) } : r,
      ),
    }));
  }

  // kcal por grupo (acumulado del día) para el donut.
  const perGroupKcal = useMemo(() => {
    const m = new Map<string, number>();
    Object.values(meals)
      .flat()
      .forEach((ref) => {
        const g = libById.get(ref.groupId);
        if (!g) return;
        m.set(ref.groupId, (m.get(ref.groupId) ?? 0) + avgMacros(g).kcal * ref.servings);
      });
    return m;
  }, [meals, libById]);

  const dayTotals = useMemo(() => {
    let kcal = 0,
      p = 0,
      c = 0,
      f = 0;
    Object.values(meals)
      .flat()
      .forEach((ref) => {
        const g = libById.get(ref.groupId);
        if (!g) return;
        const a = avgMacros(g);
        kcal += a.kcal * ref.servings;
        p += a.p * ref.servings;
        c += a.c * ref.servings;
        f += a.f * ref.servings;
      });
    return { kcal, p, c, f };
  }, [meals, libById]);

  const planBlob = useMemo(() => {
    const builtMeals = MEAL_ROWS.map((row) => {
      const refs = meals[row.meal_type] ?? [];
      if (refs.length === 0) return null;
      let kcal = 0,
        p = 0,
        c = 0,
        f = 0;
      const items = refs.map((ref) => {
        const g = libById.get(ref.groupId);
        const a = g ? avgMacros(g) : { kcal: 0, p: 0, c: 0, f: 0 };
        kcal += a.kcal * ref.servings;
        p += a.p * ref.servings;
        c += a.c * ref.servings;
        f += a.f * ref.servings;
        return {
          food_id: null,
          custom_name: `${ref.servings} porción(es) · ${g?.name ?? "Grupo"} (elige una opción)`,
          quantity_g: 0,
          household_measure: null,
        };
      });
      return {
        meal_type: row.meal_type,
        name: row.label,
        description: null,
        calories: Math.round(kcal),
        protein_g: Math.round(p),
        carbs_g: Math.round(c),
        fat_g: Math.round(f),
        items,
      };
    }).filter(Boolean);

    return {
      total_calories: Math.round(dayTotals.kcal),
      target_protein_g: Math.round(targets.protein_g ?? dayTotals.p),
      target_carbs_g: Math.round(targets.carbs_g ?? dayTotals.c),
      target_fat_g: Math.round(targets.fat_g ?? dayTotals.f),
      meals: builtMeals,
    };
  }, [meals, libById, dayTotals, targets]);

  if (library.length === 0) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-dashed border-border bg-surface p-8 text-center">
          <h3 className="text-base font-semibold text-ink">
            No tienes grupos de equivalencias aún
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            El builder flexible usa tu librería de equivalencias custom. Créala
            en Configuración → Equivalencias y vuelve a armar el plan, o usa el
            formato Intercambios INTA (grupos estándar).
          </p>
        </div>
        <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
      </div>
    );
  }

  // Donut: segmentos por grupo.
  const donutTotal = Array.from(perGroupKcal.values()).reduce((a, b) => a + b, 0);
  const segments: { id: string; name: string; kcal: number; color: string }[] =
    Array.from(perGroupKcal.entries())
      .map(([id, kcal], i) => ({
        id,
        name: libById.get(id)?.name ?? "Grupo",
        kcal,
        color: DONUT_COLORS[i % DONUT_COLORS.length]!,
      }))
      .sort((a, b) => b.kcal - a.kcal);

  let acc = 0;
  const gradientStops = segments
    .map((s) => {
      const start = donutTotal > 0 ? (acc / donutTotal) * 360 : 0;
      acc += s.kcal;
      const end = donutTotal > 0 ? (acc / donutTotal) * 360 : 0;
      return `${s.color} ${start}deg ${end}deg`;
    })
    .join(", ");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_220px]">
        {/* Comidas */}
        <div className="space-y-3">
          {MEAL_ROWS.map((row) => {
            const refs = meals[row.meal_type] ?? [];
            const available = library.filter(
              (g) => g.meal_type == null || g.meal_type === row.meal_type,
            );
            return (
              <div
                key={row.meal_type}
                className="rounded-lg border border-border bg-surface"
              >
                <div className="flex items-center justify-between border-b border-border bg-surface-soft px-4 py-2">
                  <span className="text-sm font-medium text-ink">
                    {row.label}{" "}
                    <span className="font-mono text-[10px] text-ink-faint">
                      {row.time}
                    </span>
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  {refs.map((ref) => {
                    const g = libById.get(ref.groupId);
                    if (!g) return null;
                    return (
                      <div
                        key={ref.uid}
                        className="rounded-md border border-border p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-ink">
                            {g.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={ref.servings}
                              onChange={(e) =>
                                setServings(
                                  row.meal_type,
                                  ref.uid,
                                  Number(e.target.value),
                                )
                              }
                              className="h-7 w-16 rounded border border-border bg-surface px-2 text-right font-mono text-xs text-ink"
                              aria-label="Porciones"
                            />
                            <span className="font-mono text-[10px] text-ink-faint">
                              porc.
                            </span>
                            <button
                              type="button"
                              onClick={() => removeGroup(row.meal_type, ref.uid)}
                              className="text-ink-faint hover:text-destructive"
                              aria-label="Quitar grupo"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {g.options.length === 0 ? (
                            <span className="text-[11px] text-ink-faint">
                              Sin opciones cargadas
                            </span>
                          ) : (
                            g.options.map((o) => (
                              <span
                                key={o.id}
                                className="rounded-full bg-accent-glow px-2 py-0.5 text-[11px] text-ink-muted"
                              >
                                {o.label}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <AddGroupSelect
                    groups={available}
                    onAdd={(gid) => addGroup(row.meal_type, gid)}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Donut + totales */}
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-surface p-4 text-center">
            <div
              className="mx-auto size-32 rounded-full"
              style={{
                background:
                  donutTotal > 0
                    ? `conic-gradient(${gradientStops})`
                    : "var(--bg-soft)",
                WebkitMask:
                  "radial-gradient(circle at center, transparent 52%, black 53%)",
                mask: "radial-gradient(circle at center, transparent 52%, black 53%)",
              }}
              aria-hidden="true"
            />
            <div className="mt-2 text-lg font-semibold text-ink">
              {Math.round(dayTotals.kcal)}
              <span className="ml-1 text-[10px] font-normal text-ink-faint">
                kcal
              </span>
            </div>
          </div>
          <ul className="space-y-1">
            {segments.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-2 text-[11px] text-ink-muted"
              >
                <span
                  className="inline-block size-2.5 shrink-0 rounded-sm"
                  style={{ background: s.color }}
                />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="font-mono text-ink-faint">
                  {Math.round(s.kcal)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
    </div>
  );
}

function AddGroupSelect({
  groups,
  onAdd,
}: {
  groups: EquivGroupLib[];
  onAdd: (groupId: string) => void;
}) {
  if (groups.length === 0) {
    return (
      <p className="text-[11px] text-ink-faint">
        No hay grupos de equivalencias para esta comida.
      </p>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Plus className="size-3.5 text-accent" aria-hidden="true" />
      <Select
        value=""
        onChange={(e) => {
          onAdd(e.target.value);
        }}
        className={cn("h-8 max-w-[240px] text-xs")}
      >
        <option value="">Agregar grupo de equivalencias…</option>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
