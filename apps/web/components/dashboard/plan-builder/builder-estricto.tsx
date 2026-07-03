"use client";

// Builder Estricto (Lun-Dom, alimento por alimento) — Lote D.
//
// Grilla 7 días × comidas. Cada celda lista alimentos con su gramaje exacto
// (autocomplete del catálogo foods). Días libres opcionales (la columna se
// marca como "come a criterio"). Copiar un día a todos. Sumatoria por día y
// semana. Persiste el grid completo en builder_content (jsonb) y sintetiza
// meals/items por día en plan_blob.

import { useMemo, useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { PlanTargetsV2 } from "./types";

export type EstrictoFood = {
  id: string;
  name: string;
  kcal100: number;
  p100: number;
  c100: number;
  f100: number;
};

const DAYS = [
  { key: 0, short: "Lun", label: "Lunes" },
  { key: 1, short: "Mar", label: "Martes" },
  { key: 2, short: "Mié", label: "Miércoles" },
  { key: 3, short: "Jue", label: "Jueves" },
  { key: 4, short: "Vie", label: "Viernes" },
  { key: 5, short: "Sáb", label: "Sábado" },
  { key: 6, short: "Dom", label: "Domingo" },
] as const;

const MEAL_ROWS = [
  { meal_type: "breakfast", label: "Desayuno" },
  { meal_type: "morning_snack", label: "Media mañana" },
  { meal_type: "lunch", label: "Almuerzo" },
  { meal_type: "afternoon_snack", label: "Media tarde" },
  { meal_type: "dinner", label: "Cena" },
  { meal_type: "evening_snack", label: "Noche" },
] as const;

type Entry = { uid: string; food_id: string; name: string; grams: number };
type DayState = { libre: boolean; meals: Record<string, Entry[]> };

let seq = 0;
const nextUid = () => `e_${(seq += 1)}`;

function emptyDay(): DayState {
  return { libre: false, meals: {} };
}

function entryKcal(e: Entry, food: EstrictoFood | undefined): number {
  if (!food) return 0;
  return (food.kcal100 * e.grams) / 100;
}

export function BuilderEstricto({
  foods,
  targets,
}: {
  foods: EstrictoFood[];
  targets: PlanTargetsV2;
}) {
  const foodById = useMemo(() => {
    const m = new Map<string, EstrictoFood>();
    foods.forEach((f) => m.set(f.id, f));
    return m;
  }, [foods]);

  const [days, setDays] = useState<DayState[]>(() =>
    DAYS.map(() => emptyDay()),
  );

  function addEntry(dayIdx: number, meal: string, food: EstrictoFood) {
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIdx
          ? d
          : {
              ...d,
              meals: {
                ...d.meals,
                [meal]: [
                  ...(d.meals[meal] ?? []),
                  { uid: nextUid(), food_id: food.id, name: food.name, grams: 100 },
                ],
              },
            },
      ),
    );
  }
  function removeEntry(dayIdx: number, meal: string, uid: string) {
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIdx
          ? d
          : {
              ...d,
              meals: {
                ...d.meals,
                [meal]: (d.meals[meal] ?? []).filter((e) => e.uid !== uid),
              },
            },
      ),
    );
  }
  function setGrams(dayIdx: number, meal: string, uid: string, grams: number) {
    setDays((prev) =>
      prev.map((d, i) =>
        i !== dayIdx
          ? d
          : {
              ...d,
              meals: {
                ...d.meals,
                [meal]: (d.meals[meal] ?? []).map((e) =>
                  e.uid === uid ? { ...e, grams: Math.max(0, grams) } : e,
                ),
              },
            },
      ),
    );
  }
  function toggleLibre(dayIdx: number) {
    setDays((prev) =>
      prev.map((d, i) => (i !== dayIdx ? d : { ...d, libre: !d.libre })),
    );
  }
  function copyDayToAll(srcIdx: number) {
    setDays((prev) => {
      const src = prev[srcIdx];
      if (!src) return prev;
      return prev.map((d, i) => {
        if (i === srcIdx) return d;
        // Clona comidas con nuevos uids.
        const meals: Record<string, Entry[]> = {};
        Object.entries(src.meals).forEach(([k, arr]) => {
          meals[k] = arr.map((e) => ({ ...e, uid: nextUid() }));
        });
        return { libre: src.libre, meals };
      });
    });
  }

  const dayKcal = useMemo(
    () =>
      days.map((d) => {
        if (d.libre) return 0;
        let kcal = 0;
        Object.values(d.meals).forEach((arr) =>
          arr.forEach((e) => (kcal += entryKcal(e, foodById.get(e.food_id)))),
        );
        return kcal;
      }),
    [days, foodById],
  );

  const activeDays = days.filter((d) => !d.libre).length;
  const weekKcal = dayKcal.reduce((a, b) => a + b, 0);
  const avgDayKcal = activeDays > 0 ? Math.round(weekKcal / activeDays) : 0;

  const { planBlob, builderContent } = useMemo(() => {
    const meals: unknown[] = [];
    days.forEach((d, dayIdx) => {
      if (d.libre) return;
      const dayDef = DAYS[dayIdx]!;
      MEAL_ROWS.forEach((row) => {
        const arr = d.meals[row.meal_type] ?? [];
        if (arr.length === 0) return;
        let kcal = 0,
          p = 0,
          c = 0,
          f = 0;
        const items = arr.map((e) => {
          const food = foodById.get(e.food_id);
          kcal += entryKcal(e, food);
          p += ((food?.p100 ?? 0) * e.grams) / 100;
          c += ((food?.c100 ?? 0) * e.grams) / 100;
          f += ((food?.f100 ?? 0) * e.grams) / 100;
          return {
            food_id: e.food_id,
            custom_name: e.name,
            quantity_g: e.grams,
            household_measure: null,
          };
        });
        meals.push({
          meal_type: row.meal_type,
          name: `${dayDef.short} · ${row.label}`,
          description: null,
          calories: Math.round(kcal),
          protein_g: Math.round(p),
          carbs_g: Math.round(c),
          fat_g: Math.round(f),
          items,
        });
      });
    });

    return {
      planBlob: {
        total_calories: avgDayKcal,
        target_protein_g: Math.round(targets.protein_g ?? 0),
        target_carbs_g: Math.round(targets.carbs_g ?? 0),
        target_fat_g: Math.round(targets.fat_g ?? 0),
        meals,
      },
      builderContent: {
        kind: "estricto",
        days: days.map((d, i) => ({
          day: DAYS[i]!.label,
          libre: d.libre,
          meals: d.meals,
        })),
      },
    };
  }, [days, foodById, avgDayKcal, targets]);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[1000px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-soft">
              <th className="sticky left-0 z-10 bg-surface-soft px-3 py-2 text-left font-medium text-ink-muted">
                Comida
              </th>
              {DAYS.map((d, i) => (
                <th key={d.key} className="px-2 py-2 align-top">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-xs font-semibold text-ink">
                      {d.label}
                    </span>
                    <span className="font-mono text-[10px] text-ink-faint">
                      {days[i]!.libre ? "libre" : `${Math.round(dayKcal[i]!)} kcal`}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleLibre(i)}
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors",
                          days[i]!.libre
                            ? "bg-warn-tint text-warn-ink"
                            : "bg-surface text-ink-faint hover:text-ink",
                        )}
                        title="Marcar día libre"
                      >
                        libre
                      </button>
                      <button
                        type="button"
                        onClick={() => copyDayToAll(i)}
                        className="text-ink-faint hover:text-accent"
                        title="Copiar este día a todos"
                      >
                        <Copy className="size-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MEAL_ROWS.map((row) => (
              <tr key={row.meal_type} className="border-b border-border/60">
                <td className="sticky left-0 z-10 bg-surface px-3 py-2 text-xs font-medium text-ink">
                  {row.label}
                </td>
                {DAYS.map((d, dayIdx) => (
                  <td
                    key={d.key}
                    className={cn(
                      "min-w-[130px] px-1.5 py-1.5 align-top",
                      days[dayIdx]!.libre &&
                        "bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--bg-soft)_6px,var(--bg-soft)_12px)]",
                    )}
                  >
                    {days[dayIdx]!.libre ? (
                      <span className="block py-2 text-center text-[10px] text-ink-faint">
                        día libre
                      </span>
                    ) : (
                      <CellEditor
                        entries={days[dayIdx]!.meals[row.meal_type] ?? []}
                        foods={foods}
                        foodById={foodById}
                        onAdd={(food) => addEntry(dayIdx, row.meal_type, food)}
                        onRemove={(uid) =>
                          removeEntry(dayIdx, row.meal_type, uid)
                        }
                        onGrams={(uid, g) =>
                          setGrams(dayIdx, row.meal_type, uid, g)
                        }
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-surface-soft">
              <td className="sticky left-0 z-10 bg-surface-soft px-3 py-2 text-xs font-medium text-ink">
                Total día
              </td>
              {DAYS.map((d, i) => (
                <td
                  key={d.key}
                  className="px-2 py-2 text-center font-mono text-xs text-ink-muted"
                >
                  {days[i]!.libre ? "—" : `${Math.round(dayKcal[i]!)}`}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-ink-muted">
          Promedio diario:{" "}
          <strong className="font-mono text-ink">{avgDayKcal} kcal</strong>
          {targets.kcal != null && (
            <span className="text-ink-faint"> · target {targets.kcal}</span>
          )}
        </span>
        <span className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-ink-muted">
          Días con plan:{" "}
          <strong className="font-mono text-ink">{activeDays}/7</strong>
        </span>
      </div>

      <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
      <input
        type="hidden"
        name="builder_content"
        value={JSON.stringify(builderContent)}
      />
    </div>
  );
}

function CellEditor({
  entries,
  foods,
  foodById,
  onAdd,
  onRemove,
  onGrams,
}: {
  entries: Entry[];
  foods: EstrictoFood[];
  foodById: Map<string, EstrictoFood>;
  onAdd: (food: EstrictoFood) => void;
  onRemove: (uid: string) => void;
  onGrams: (uid: string, grams: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return [];
    return foods
      .filter((f) => f.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, foods]);

  return (
    <div className="space-y-1">
      {entries.map((e) => {
        const food = foodById.get(e.food_id);
        return (
          <div
            key={e.uid}
            className="flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-1"
          >
            <input
              type="number"
              min={0}
              value={e.grams}
              onChange={(ev) => onGrams(e.uid, Number(ev.target.value))}
              className="h-6 w-12 rounded border border-border bg-surface px-1 text-right font-mono text-[11px] text-ink"
              aria-label="Gramos"
            />
            <span className="font-mono text-[9px] text-ink-faint">g</span>
            <span className="min-w-0 flex-1 truncate text-[11px] text-ink">
              {e.name}
            </span>
            <span className="font-mono text-[9px] text-ink-faint">
              {Math.round(entryKcal(e, food))}
            </span>
            <button
              type="button"
              onClick={() => onRemove(e.uid)}
              className="text-ink-faint hover:text-destructive"
              aria-label="Quitar"
            >
              <Trash2 className="size-3" aria-hidden="true" />
            </button>
          </div>
        );
      })}

      <div className="relative">
        <div className="flex items-center gap-1 rounded border border-dashed border-border px-1.5 py-1">
          <Plus className="size-3 text-accent" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder="alimento…"
            className="h-5 w-full bg-transparent text-[11px] text-ink outline-none placeholder:text-ink-faint"
          />
        </div>
        {open && matches.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-48 w-full min-w-[160px] overflow-y-auto rounded-md border border-border bg-surface shadow-md">
            {matches.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    onAdd(f);
                    setQuery("");
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-[11px] text-ink hover:bg-surface-soft"
                >
                  <span className="min-w-0 truncate">{f.name}</span>
                  <span className="shrink-0 font-mono text-[9px] text-ink-faint">
                    {Math.round(f.kcal100)}/100g
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
