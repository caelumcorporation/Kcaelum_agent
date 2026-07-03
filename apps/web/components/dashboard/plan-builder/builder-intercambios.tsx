"use client";

// Armador de planes por intercambios — Etapa 2 (rediseño v8: topbar + 2-col).
//
// Usa el sistema clínico estándar (ADA): el nutri agrega filas de alimento a
// cada comida, eligiendo el grupo de intercambio, cuántas porciones y
// (opcional) el alimento específico dentro del grupo. Las macros se calculan
// en vivo a partir de las porciones × macros/porción del grupo, y se comparan
// con el objetivo del plan en el sidebar "Objetivo del día".
//
// El componente serializa todo el plan a JSON dentro de un hidden input
// "plan_blob" que el Server Action (../builder/actions.ts) parsea.

import { useMemo, useState } from "react";
import { ArrowLeft, Eye, Plus, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PlanClinicalGrid,
  type ClinicalCard,
} from "@/components/dashboard/plan-clinical-alerts";
import { ExchangeFoodSelector } from "@/components/dashboard/plans/exchange-food-selector";
import { ExchangeQuantityField } from "@/components/dashboard/plans/exchange-quantity-field";
import { cn } from "@/lib/utils";

// ----- tipos que recibe del server -----

export type MacroCategory = "protein" | "carb" | "fat" | "fruit" | "vegetable";

export type ExchangeGroup = {
  id: string;
  code: string;
  name: string;
  kcal_per_serving: number;
  carbs_per_serving_g: number;
  protein_per_serving_g: number;
  fat_per_serving_g: number;
  order_index: number;
  // Categoría de macronutriente que agrupa al subtipo y si es el subtipo por
  // defecto de esa categoría (migración 0083). Opcionales por compatibilidad
  // con grupos legacy sin clasificar.
  macro_category?: MacroCategory | null;
  is_default?: boolean;
};

export type FoodOption = {
  id: string;
  name: string;
  exchange_group_id: string | null;
  // B19: tiempos de comida en que el alimento suele consumirse. Se usa para
  // sugerir alimentos según el meal_type de la comida.
  typical_meal_times: string[];
};

// B19: gramaje real de 1 intercambio para un alimento concreto + su medida
// casera. Permite auto-rellenar la cantidad cuando el nutri elige el alimento.
export type ExchangePortion = {
  food_id: string;
  grams_per_exchange: number;
  household_measure: string | null;
};

export type PlanTargets = {
  total_calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  exchangeGroups: ExchangeGroup[];
  foods: FoodOption[];
  portions: ExchangePortion[];
  targets: PlanTargets;
  weightKg: number | null;
  patientName: string;
  defaultTitle: string;
  cancelHref: string;
  error?: string;
  // B10: modalidad elegida en el selector. Determina el formato persistido del
  // plan ("strict" para gramaje exacto, "flexible" para el resto).
  format?: "flexible" | "strict";
};

// ----- modelo del builder en cliente -----

const MEAL_TYPES = [
  { value: "breakfast", label: "Desayuno" },
  { value: "morning_snack", label: "Media mañana" },
  { value: "lunch", label: "Almuerzo" },
  { value: "afternoon_snack", label: "Merienda" },
  { value: "dinner", label: "Cena" },
  { value: "evening_snack", label: "Noche" },
] as const;

type MealTypeValue = (typeof MEAL_TYPES)[number]["value"];

let rowSeq = 0;
function nextRowId(): string {
  rowSeq += 1;
  return `row_${rowSeq}`;
}

type ItemRow = {
  uid: string;
  group_id: string;
  servings: number;
  food_id: string | null;
  household_measure: string;
};

type MealState = {
  uid: string;
  meal_type: MealTypeValue;
  name: string;
  description: string;
  rows: ItemRow[];
};

// ----- componente -----

export function PlanBuilder({
  action,
  exchangeGroups,
  foods,
  portions,
  targets,
  weightKg,
  patientName,
  defaultTitle,
  cancelHref,
  error,
  format = "flexible",
}: Props) {
  const sortedGroups = useMemo(
    () => [...exchangeGroups].sort((a, b) => a.order_index - b.order_index),
    [exchangeGroups],
  );

  const foodsByGroup = useMemo(() => {
    const map = new Map<string, FoodOption[]>();
    foods.forEach((f) => {
      if (!f.exchange_group_id) return;
      const arr = map.get(f.exchange_group_id) ?? [];
      arr.push(f);
      map.set(f.exchange_group_id, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => a.name.localeCompare(b.name)));
    return map;
  }, [foods]);

  const groupById = useMemo(() => {
    const m = new Map<string, ExchangeGroup>();
    sortedGroups.forEach((g) => m.set(g.id, g));
    return m;
  }, [sortedGroups]);

  const foodById = useMemo(() => {
    const m = new Map<string, FoodOption>();
    foods.forEach((f) => m.set(f.id, f));
    return m;
  }, [foods]);

  // B19: porción de equivalencia por alimento (gramaje + medida casera).
  const portionByFoodId = useMemo(() => {
    const m = new Map<string, ExchangePortion>();
    portions.forEach((p) => m.set(p.food_id, p));
    return m;
  }, [portions]);

  const firstGroupId = sortedGroups[0]?.id ?? "";

  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState("");
  const [meals, setMeals] = useState<MealState[]>(() => initialMeals());

  // ----- mutadores de filas -----

  function updateRow(
    mealIdx: number,
    rowUid: string,
    patch: Partial<ItemRow>,
  ) {
    setMeals((prev) =>
      prev.map((m, i) =>
        i !== mealIdx
          ? m
          : {
              ...m,
              rows: m.rows.map((r) =>
                r.uid === rowUid ? { ...r, ...patch } : r,
              ),
            },
      ),
    );
  }

  // B19: al elegir un alimento específico con equivalencia, auto-rellenamos la
  // medida casera de la fila con la de la porción (si el nutri no escribió una
  // propia). Al limpiar el alimento, no tocamos lo que ya hubiera escrito.
  function selectFood(
    mealIdx: number,
    rowUid: string,
    foodId: string | null,
  ) {
    const portion = foodId != null ? portionByFoodId.get(foodId) : undefined;
    setMeals((prev) =>
      prev.map((m, i) =>
        i !== mealIdx
          ? m
          : {
              ...m,
              rows: m.rows.map((r) => {
                if (r.uid !== rowUid) return r;
                const nextMeasure =
                  portion?.household_measure && r.household_measure.trim() === ""
                    ? portion.household_measure
                    : r.household_measure;
                return {
                  ...r,
                  food_id: foodId,
                  household_measure: nextMeasure,
                };
              }),
            },
      ),
    );
  }

  function addRow(mealIdx: number) {
    if (!firstGroupId) return;
    setMeals((prev) =>
      prev.map((m, i) =>
        i !== mealIdx
          ? m
          : {
              ...m,
              rows: [
                ...m.rows,
                {
                  uid: nextRowId(),
                  group_id: firstGroupId,
                  servings: 1,
                  food_id: null,
                  household_measure: "",
                },
              ],
            },
      ),
    );
  }

  function removeRow(mealIdx: number, rowUid: string) {
    setMeals((prev) =>
      prev.map((m, i) =>
        i !== mealIdx
          ? m
          : { ...m, rows: m.rows.filter((r) => r.uid !== rowUid) },
      ),
    );
  }

  function updateMealName(mealIdx: number, value: string) {
    setMeals((prev) =>
      prev.map((m, i) => (i !== mealIdx ? m : { ...m, name: value })),
    );
  }

  function updateMealDescription(mealIdx: number, value: string) {
    setMeals((prev) =>
      prev.map((m, i) => (i !== mealIdx ? m : { ...m, description: value })),
    );
  }

  function addMeal() {
    setMeals((prev) => {
      // Siguiente tipo de comida no usado; si están todos, repetimos "Cena".
      const used = new Set(prev.map((m) => m.meal_type));
      const nextType =
        MEAL_TYPES.find((mt) => !used.has(mt.value)) ??
        MEAL_TYPES[MEAL_TYPES.length - 1]!;
      return [
        ...prev,
        {
          uid: nextRowId(),
          meal_type: nextType.value,
          name: nextType.label,
          description: "",
          rows: [],
        },
      ];
    });
  }

  function removeMeal(mealIdx: number) {
    setMeals((prev) => prev.filter((_, i) => i !== mealIdx));
  }

  // ----- cálculos en vivo -----

  function calcMealMacros(meal: MealState) {
    let kcal = 0;
    let prot = 0;
    let carbs = 0;
    let fat = 0;
    meal.rows.forEach((r) => {
      if (r.servings <= 0) return;
      const g = groupById.get(r.group_id);
      if (!g) return;
      kcal += g.kcal_per_serving * r.servings;
      prot += g.protein_per_serving_g * r.servings;
      carbs += g.carbs_per_serving_g * r.servings;
      fat += g.fat_per_serving_g * r.servings;
    });
    return {
      kcal: Math.round(kcal),
      prot: Math.round(prot * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      fat: Math.round(fat * 10) / 10,
    };
  }

  const totals = useMemo(() => {
    let kcal = 0;
    let prot = 0;
    let carbs = 0;
    let fat = 0;
    meals.forEach((m) => {
      const mm = calcMealMacros(m);
      kcal += mm.kcal;
      prot += mm.prot;
      carbs += mm.carbs;
      fat += mm.fat;
    });
    return {
      kcal: Math.round(kcal),
      prot: Math.round(prot * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      fat: Math.round(fat * 10) / 10,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals, groupById]);

  // ----- validación clínica suave (grid 2x2) -----

  const clinicalCards = useMemo<ClinicalCard[]>(
    () => buildClinicalCards({ totals, targets, weightKg }),
    [totals, targets, weightKg],
  );

  // ----- payload para el server action -----

  const planBlob = useMemo(() => {
    const mealsForBlob = meals
      .map((m) => {
        const mm = calcMealMacros(m);
        const items = m.rows
          .filter((r) => r.servings > 0)
          .map((r) => {
            const group = groupById.get(r.group_id);
            const foodName =
              r.food_id != null
                ? (foods.find((f) => f.id === r.food_id)?.name ?? null)
                : null;
            // Si el nutri no eligió alimento dentro del grupo, custom_name
            // describe el grupo. Si eligió alimento, food_id manda y
            // custom_name puede quedar null.
            const custom_name =
              r.food_id == null && group
                ? `${group.name} (${r.servings} porc.)`
                : null;
            return {
              food_id: r.food_id,
              custom_name: foodName ? null : custom_name,
              quantity_g: 0,
              household_measure:
                r.household_measure.trim() ||
                `${r.servings} porción${r.servings === 1 ? "" : "es"}`,
            };
          });
        return {
          meal_type: m.meal_type,
          name: m.name,
          description: m.description.trim() || null,
          calories: mm.kcal,
          protein_g: mm.prot,
          carbs_g: mm.carbs,
          fat_g: mm.fat,
          items,
        };
      })
      .filter((m) => m.items.length > 0);

    return {
      title,
      description: description.trim() || null,
      total_calories: totals.kcal,
      target_protein_g: targets.protein_g ?? totals.prot,
      target_carbs_g: targets.carbs_g ?? totals.carbs,
      target_fat_g: targets.fat_g ?? totals.fat,
      format,
      meals: mealsForBlob,
    };
  }, [title, description, meals, totals, targets, foods, groupById, format]);

  // ----- render -----

  return (
    <form action={action}>
      <Card index={0}>
        {/* ── topbar del editor ── */}
        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <a
              href={cancelHref}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-faint transition-colors duration-150 hover:text-ink"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {patientName} / Plan
            </a>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <Input
                aria-label="Nombre del plan"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Bajada controlada"
                className="h-auto max-w-md border-none bg-transparent px-0 py-0 font-display-sans text-[28px] font-semibold tracking-tight text-ink shadow-none focus-visible:ring-0"
              />
              <span className="inline-flex items-center rounded-full bg-[#1F4E3D]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-[#1F4E3D]">
                Por intercambios
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              disabled
              title="Disponible después de guardar el plan."
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2.5 text-[13px] font-medium text-ink-muted opacity-60"
            >
              <Eye className="size-4" aria-hidden="true" />
              Vista previa
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F4E3D] px-4 py-2.5 text-[13px] font-semibold text-white transition-opacity duration-150 hover:opacity-90"
            >
              Guardar plan
            </button>
          </div>
        </div>

        {/* descripción opcional del plan */}
        <div className="mt-4 space-y-2">
          <Label htmlFor="plan_description" className="text-xs">
            Descripción (opcional)
          </Label>
          <Input
            id="plan_description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej. semana de carga, plan post-vacaciones…"
          />
        </div>

        {/* ── layout 2-col: comidas | objetivo sticky ── */}
        <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.65fr_1fr]">
          {/* columna izquierda: comidas */}
          <div className="flex flex-col gap-3">
            {meals.map((meal, idx) => {
              const mm = calcMealMacros(meal);
              return (
                <div
                  key={meal.uid}
                  className="overflow-hidden rounded-2xl border border-border bg-surface"
                >
                  <header className="flex items-center justify-between gap-3 border-b border-border bg-accent-glow/40 px-4 py-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Input
                        aria-label="Nombre de la comida"
                        value={meal.name}
                        onChange={(e) => updateMealName(idx, e.target.value)}
                        className="h-auto max-w-[14rem] border-none bg-transparent px-0 py-0 font-display-sans text-[15px] font-semibold text-ink shadow-none focus-visible:ring-0"
                      />
                      {timeForMealType(meal.meal_type) ? (
                        <span className="font-mono text-[11px] text-ink-faint">
                          · {timeForMealType(meal.meal_type)}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-lg font-extrabold leading-none text-ink">
                        {mm.kcal}
                        <span className="ml-1 font-mono text-[10px] font-normal text-ink-faint">
                          kcal
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMeal(idx)}
                        aria-label="Eliminar comida"
                        className="text-[#9A8F76] transition-colors duration-150 hover:text-ink"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </header>

                  {meal.rows.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-ink-faint">
                      Sin alimentos todavía. Agrega el primero abajo.
                    </p>
                  ) : (
                    <ul>
                      {meal.rows.map((row) => {
                        const group = groupById.get(row.group_id);
                        const rowKcal = group
                          ? Math.round(group.kcal_per_serving * row.servings)
                          : 0;
                        const rowCarb = group
                          ? Math.round(group.carbs_per_serving_g * row.servings)
                          : 0;
                        const rowProt = group
                          ? Math.round(
                              group.protein_per_serving_g * row.servings,
                            )
                          : 0;
                        const rowFat = group
                          ? Math.round(group.fat_per_serving_g * row.servings)
                          : 0;
                        const opts = foodsByGroup.get(row.group_id) ?? [];
                        const rowPortion =
                          row.food_id != null
                            ? (portionByFoodId.get(row.food_id) ?? null)
                            : null;
                        return (
                          <li
                            key={row.uid}
                            className="grid grid-cols-[1.6fr_auto_1.2fr_auto] items-center gap-x-3 gap-y-2.5 border-b border-[#F0EBDA] px-4 py-3.5 last:border-0 sm:grid-cols-[1.5fr_5rem_1.4fr_1.2fr_auto]"
                          >
                            {/* grupo */}
                            <Select
                              aria-label="Grupo de intercambio"
                              value={row.group_id}
                              onChange={(e) =>
                                updateRow(idx, row.uid, {
                                  group_id: e.target.value,
                                  food_id: null,
                                })
                              }
                              className="h-9 text-xs"
                            >
                              {sortedGroups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </Select>
                            {/* intercambios (multiplicador) + gramaje inline */}
                            <ExchangeQuantityField
                              servings={row.servings}
                              onServingsChange={(value) =>
                                updateRow(idx, row.uid, { servings: value })
                              }
                              portion={rowPortion}
                            />
                            {/* alimento específico (opcional) con sugeridos */}
                            <ExchangeFoodSelector
                              value={row.food_id ?? ""}
                              onChange={(foodId) =>
                                selectFood(idx, row.uid, foodId)
                              }
                              options={opts}
                              mealType={meal.meal_type}
                              className="h-9 text-xs"
                            />
                            {/* medida casera */}
                            <Input
                              aria-label="Medida casera"
                              value={row.household_measure}
                              onChange={(e) =>
                                updateRow(idx, row.uid, {
                                  household_measure: e.target.value,
                                })
                              }
                              placeholder="Ej. 1 taza"
                              className="h-9 text-xs"
                            />
                            {/* kcal + macros + eliminar */}
                            <div className="flex items-center justify-end gap-2.5">
                              <span className="text-right font-mono text-[11px] tabular-nums text-ink">
                                {rowKcal}
                                <span className="ml-1 text-[10px] text-ink-faint">
                                  C{rowCarb} P{rowProt} G{rowFat}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removeRow(idx, row.uid)}
                                aria-label="Eliminar alimento"
                                className="text-[#9A8F76] transition-colors duration-150 hover:text-ink"
                              >
                                <X className="size-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* notas + agregar alimento */}
                  <div className="border-t border-dashed border-border">
                    <button
                      type="button"
                      onClick={() => addRow(idx)}
                      className="flex w-full items-center gap-1.5 px-4 py-2.5 text-left text-[12.5px] font-medium text-[#1F4E3D] transition-colors duration-150 hover:bg-accent-glow/40"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Agregar alimento
                    </button>
                  </div>
                  <div className="border-t border-border px-4 py-3">
                    <Label
                      htmlFor={`meal_notes_${meal.uid}`}
                      className="text-[11px]"
                    >
                      Notas (opcional)
                    </Label>
                    <Textarea
                      id={`meal_notes_${meal.uid}`}
                      rows={1}
                      value={meal.description}
                      onChange={(e) =>
                        updateMealDescription(idx, e.target.value)
                      }
                      placeholder="Ej. preparar a la plancha, sin sal añadida…"
                      className="mt-1.5"
                    />
                  </div>
                </div>
              );
            })}

            {/* agregar comida */}
            <button
              type="button"
              onClick={addMeal}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border px-4 py-3.5 text-[13px] font-medium text-ink-muted transition-colors duration-150 hover:border-ink-faint hover:text-ink"
            >
              <Plus className="size-4" aria-hidden="true" />
              Agregar comida
            </button>
          </div>

          {/* columna derecha: objetivo del día (sticky) */}
          <aside className="lg:sticky lg:top-5">
            <ObjectivePanel targets={targets} totals={totals} />
          </aside>
        </div>

        {/* ── validación clínica (grid 2x2) ── */}
        <section className="mt-6 border-t border-border pt-6">
          <p className="kc-eyebrow text-ink-faint">Validación clínica suave</p>
          <p className="mt-1.5 text-sm text-ink-muted">
            Las alertas no bloquean — solo señalan lo que conviene revisar.
          </p>
          <div className="mt-4">
            <PlanClinicalGrid cards={clinicalCards} />
          </div>
        </section>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <input
          type="hidden"
          name="plan_blob"
          value={JSON.stringify(planBlob)}
        />
      </Card>
    </form>
  );
}

// ----- subcomponentes -----

function Card({
  children,
  index = 0,
}: {
  children: React.ReactNode;
  index?: number;
}) {
  return (
    <div
      className="kc-enter-item rounded-xl border border-border bg-surface p-6"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

// Sidebar "Objetivo del día": número grande (Big Shoulders) + barras de
// progreso de macros. Verde botánico en rango, ámbar cuando hay desvío.
function ObjectivePanel({
  targets,
  totals,
}: {
  targets: PlanTargets;
  totals: { kcal: number; prot: number; carbs: number; fat: number };
}) {
  const targetKcal = targets.total_calories ?? null;
  const macros = [
    { label: "Proteína", actual: totals.prot, target: targets.protein_g },
    { label: "Carbohidratos", actual: totals.carbs, target: targets.carbs_g },
    { label: "Grasa", actual: totals.fat, target: targets.fat_g },
  ];

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <p className="kc-eyebrow text-ink-faint">Objetivo del día</p>

      <div className="mt-3.5 flex items-end gap-2">
        <span className="font-display text-[46px] font-extrabold leading-[0.82] tracking-tight tabular-nums text-ink">
          {totals.kcal.toLocaleString("es-PE")}
        </span>
        <span className="pb-2 font-mono text-[11px] text-ink-faint">
          {targetKcal != null
            ? `/ ${targetKcal.toLocaleString("es-PE")} kcal`
            : "kcal"}
        </span>
      </div>
      <Bar actual={totals.kcal} target={targetKcal} tone="kcal" className="mt-2" />

      <div className="mt-5 flex flex-col gap-3.5">
        {macros.map((m) => (
          <Bar
            key={m.label}
            label={m.label}
            actual={m.actual}
            target={m.target}
            tone="macro"
          />
        ))}
      </div>
    </div>
  );
}

// Barra de progreso de un macro contra su objetivo. Transición suave en el
// ancho para que el avance se sienta vivo conforme el nutri edita porciones.
function Bar({
  label,
  actual,
  target,
  tone,
  className,
}: {
  label?: string;
  actual: number;
  target: number | null;
  tone: "kcal" | "macro";
  className?: string;
}) {
  const pct =
    target != null && target > 0
      ? Math.min(100, Math.round((actual / target) * 100))
      : actual > 0
        ? 100
        : 0;
  const off =
    target != null && target > 0
      ? Math.abs(actual - target) > target * 0.1
      : false;
  const fill = off ? "var(--warn)" : "#1F4E3D";
  const textColor = off ? "text-warn" : "text-[#1F4E3D]";

  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-display-sans text-[12.5px] font-medium text-ink">
            {label}
          </span>
          <span className={cn("font-mono text-[11px] tabular-nums", textColor)}>
            {actual} {target != null ? `/ ${target} g` : "g"}
          </span>
        </div>
      )}
      <div
        className={cn(
          "overflow-hidden rounded-full bg-[#F0EBDA]",
          tone === "kcal" ? "h-2" : "h-1.5",
        )}
      >
        <span
          className="block h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%`, background: fill }}
        />
      </div>
    </div>
  );
}

// ----- helpers -----

// Construye las 4 cards de validación clínica suave a partir de los totales
// vivos y los objetivos del plan. Reusa los mismos umbrales de la validación
// existente (proteína g/kg, grasa % del total). La fibra no se modela en el
// armador por intercambios, así que su card queda en estado "sin dato".
function buildClinicalCards({
  totals,
  targets,
  weightKg,
}: {
  totals: { kcal: number; prot: number; carbs: number; fat: number };
  targets: PlanTargets;
  weightKg: number | null;
}): ClinicalCard[] {
  // Calorías vs objetivo (desvío > 100 kcal = revisar).
  const targetKcal = targets.total_calories ?? null;
  const kcalDelta = targetKcal != null ? totals.kcal - targetKcal : null;
  const energyWarn = kcalDelta != null && Math.abs(kcalDelta) > 100;
  const energyCard: ClinicalCard = {
    field: "energy",
    label: "Calorías",
    value: totals.kcal.toLocaleString("es-PE"),
    unit: "kcal",
    status: targetKcal == null ? "none" : energyWarn ? "warn" : "ok",
    message:
      targetKcal == null
        ? "Sin objetivo de referencia previo."
        : energyWarn
          ? `Revisar: ${kcalDelta! > 0 ? "+" : ""}${kcalDelta} kcal vs objetivo (${targetKcal.toLocaleString("es-PE")}).`
          : "En rango para el objetivo del paciente.",
  };

  // Proteína: 0.8–2.4 g/kg si conocemos el peso; si no, vs objetivo en g.
  let proteinCard: ClinicalCard;
  if (weightKg && weightKg > 0) {
    const perKg = totals.prot / weightKg;
    const warn = perKg < 0.8 || perKg > 2.4;
    proteinCard = {
      field: "protein",
      label: "Proteína",
      value: String(totals.prot),
      unit: `g · ${perKg.toFixed(1)} g/kg`,
      status: warn ? "warn" : "ok",
      message: warn
        ? perKg < 0.8
          ? `Revisar: ${perKg.toFixed(1)} g/kg, baja (rango sano 0.8–2.4).`
          : `Revisar: ${perKg.toFixed(1)} g/kg, alta (rango sano 0.8–2.4).`
        : "En rango para su objetivo.",
    };
  } else {
    const target = targets.protein_g;
    const warn =
      target != null && target > 0
        ? Math.abs(totals.prot - target) > target * 0.1
        : false;
    proteinCard = {
      field: "protein",
      label: "Proteína",
      value: String(totals.prot),
      unit: target != null ? `g / ${target} g` : "g",
      status: target == null ? "none" : warn ? "warn" : "ok",
      message:
        target == null
          ? "Sin objetivo de referencia previo."
          : warn
            ? "Revisar: se aleja del objetivo de proteína."
            : "En rango para su objetivo.",
    };
  }

  // Grasa: 20–35% del total energético.
  const fatPct =
    totals.kcal > 0 ? Math.round(((totals.fat * 9) / totals.kcal) * 100) : null;
  const fatWarn = fatPct != null && (fatPct < 20 || fatPct > 35);
  const fatCard: ClinicalCard = {
    field: "fat",
    label: "Grasa",
    value: String(totals.fat),
    unit: fatPct != null ? `g · ${fatPct}%` : "g",
    status: fatPct == null ? "none" : fatWarn ? "warn" : "ok",
    message:
      fatPct == null
        ? "Aún sin grasa registrada."
        : fatWarn
          ? fatPct < 20
            ? `Revisar: ${fatPct}% del total, por debajo del 20% mínimo.`
            : `Revisar: ${fatPct}% del total, por encima del 35% máximo.`
          : "En rango (20–35% del total).",
  };

  // Fibra: el armador por intercambios no modela fibra → sin dato.
  const fiberCard: ClinicalCard = {
    field: "fiber",
    label: "Fibra",
    value: "—",
    unit: "g",
    status: "none",
    message: "No se calcula en planes por intercambios.",
  };

  return [energyCard, proteinCard, fatCard, fiberCard];
}

function initialMeals(): MealState[] {
  // Arranca con las 3 comidas principales vacías; el nutri agrega filas y
  // comidas según necesite.
  const base: MealTypeValue[] = ["breakfast", "lunch", "dinner"];
  return base.map((value) => {
    const mt = MEAL_TYPES.find((x) => x.value === value)!;
    return {
      uid: nextRowId(),
      meal_type: mt.value,
      name: mt.label,
      description: "",
      rows: [],
    };
  });
}

// Horario orientativo por tipo de comida (mockup nutri3: "Desayuno · 07:30").
const MEAL_TIME: Record<string, string> = {
  breakfast: "07:30",
  morning_snack: "10:30",
  lunch: "13:00",
  afternoon_snack: "17:00",
  dinner: "20:30",
  evening_snack: "22:00",
};

function timeForMealType(mt: string): string | null {
  return MEAL_TIME[mt] ?? null;
}
