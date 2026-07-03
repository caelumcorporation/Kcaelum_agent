"use client";

// Builder de intercambios v2 — dos pasos.
//
// Paso 1 (distribución): 5 categorías de macronutriente
// (Proteínas, Carbohidratos, Grasas, Frutas, Verduras). El nutri reparte
// intercambios por comida en dos vistas que comparten estado:
//   • Matriz: filas = comidas (editables), columnas = categorías.
//   • Tarjetas: una tarjeta por comida con chips por categoría.
// Hay un único ítem por (comida, categoría); el subtipo NO se elige aún.
//
// Paso 2 (subtipos): al pulsar "Continuar", para cada ítem de
// Proteínas/Carbohidratos/Grasas el nutri elige el subtipo (lista ADA/INTA).
// Frutas y Verduras son categoría única. Luego "Guardar plan".
//
// El plan se serializa en hidden inputs: "plan_blob" (que persiste
// saveBuilderV2 como meals + meal_items) y "builder_content" (estado canónico).

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  Loader2,
  Minus,
  Plus,
  Rows3,
  Save,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ExchangeGroup, MacroCategory } from "./builder-intercambios";
import type { PlanTargetsV2 } from "./types";
import { CATEGORY_COLORS, IntercambiosSummary } from "./intercambios-summary";

// ---- Comidas (slots válidos para saveBuilderV2 / DB) ------------------------
type MealTypeValue =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "evening_snack";

const MEAL_TYPES: { value: MealTypeValue; label: string; time: string }[] = [
  { value: "breakfast", label: "Desayuno", time: "07:30" },
  { value: "morning_snack", label: "Media mañana", time: "10:30" },
  { value: "lunch", label: "Almuerzo", time: "13:30" },
  { value: "afternoon_snack", label: "Media tarde", time: "17:00" },
  { value: "dinner", label: "Cena", time: "20:00" },
  { value: "evening_snack", label: "Noche", time: "22:00" },
];

const MEAL_LABEL = new Map(MEAL_TYPES.map((m) => [m.value, m.label]));

// ---- Categorías -------------------------------------------------------------
const CATEGORY_ORDER: MacroCategory[] = [
  "protein",
  "carb",
  "fat",
  "fruit",
  "vegetable",
];
const CATEGORY_LABEL: Record<MacroCategory, string> = {
  protein: "Proteínas",
  carb: "Carbohidratos",
  fat: "Grasas",
  fruit: "Frutas",
  vegetable: "Verduras",
};
// Orden de presentación (entregable): proteína → carbos → grasa → verdura → fruta.
const CHIP_ORDER: MacroCategory[] = [
  "protein",
  "carb",
  "fat",
  "vegetable",
  "fruit",
];

// Fallback por code cuando macro_category aún es null (migración no aplicada).
const CODE_TO_CATEGORY: Record<string, MacroCategory> = {
  starch: "carb",
  legume: "carb",
  lean_protein: "protein",
  dairy: "protein",
  fat: "fat",
  fruit: "fruit",
  vegetable: "vegetable",
};
const DEFAULT_CODES = new Set([
  "starch",
  "lean_protein",
  "fat",
  "fruit",
  "vegetable",
]);

function categoryOf(g: ExchangeGroup): MacroCategory | null {
  return g.macro_category ?? CODE_TO_CATEGORY[g.code] ?? null;
}
function isDefaultGroup(g: ExchangeGroup): boolean {
  return g.is_default ?? DEFAULT_CODES.has(g.code);
}

type Category = {
  key: MacroCategory;
  label: string;
  color: string;
  subtypes: ExchangeGroup[]; // default primero
  defaultId: string;
  hasSubtypes: boolean;
};

// ---- Estado (un ítem por comida×categoría) ----------------------------------
type Item = {
  uid: string;
  category: MacroCategory;
  subtypeId: string;
  servings: number;
};
type Meal = {
  uid: string;
  meal_type: MealTypeValue;
  name: string;
  items: Item[];
};

// Recomendación que puede llegar del wizard (plantilla) o de la IA.
export type IntercambiosSeedMeal = {
  meal_type: string;
  name?: string;
  items: { category: MacroCategory; subtypeId?: string; servings: number }[];
};

let _uid = 0;
function uid(prefix = "r"): string {
  _uid += 1;
  return `${prefix}${_uid}`;
}

const STEP = 0.5;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function formatServings(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function BuilderIntercambiosMatriz({
  groups,
  targets,
  initialMeals,
  aiAssist = false,
  recommend,
}: {
  groups: ExchangeGroup[];
  targets: PlanTargetsV2;
  initialMeals?: IntercambiosSeedMeal[];
  aiAssist?: boolean;
  recommend?: () => Promise<{ meals: IntercambiosSeedMeal[] } | null>;
}) {
  // Catálogo: categorías con subtipos + índice por id.
  const { categories, subtypeById, categoryByKey } = useMemo(() => {
    const byCat = new Map<MacroCategory, ExchangeGroup[]>();
    const byId = new Map<string, ExchangeGroup>();
    groups.forEach((g) => {
      byId.set(g.id, g);
      const cat = categoryOf(g);
      if (!cat) return;
      const arr = byCat.get(cat) ?? [];
      arr.push(g);
      byCat.set(cat, arr);
    });
    const cats: Category[] = CATEGORY_ORDER.flatMap((key) => {
      const subs = (byCat.get(key) ?? []).slice().sort((a, b) => {
        const ad = isDefaultGroup(a) ? 0 : 1;
        const bd = isDefaultGroup(b) ? 0 : 1;
        if (ad !== bd) return ad - bd;
        return a.order_index - b.order_index;
      });
      if (subs.length === 0) return [];
      const def = subs.find(isDefaultGroup) ?? subs[0]!;
      return [
        {
          key,
          label: CATEGORY_LABEL[key],
          color: CATEGORY_COLORS[key],
          subtypes: subs,
          defaultId: def.id,
          hasSubtypes:
            (key === "protein" || key === "carb" || key === "fat") &&
            subs.length > 1,
        },
      ];
    });
    const catByKey = new Map(cats.map((c) => [c.key, c]));
    return { categories: cats, subtypeById: byId, categoryByKey: catByKey };
  }, [groups]);

  const seedToMeals = useMemo(
    () =>
      function seed(src: IntercambiosSeedMeal[]): Meal[] {
        return src.map((m) => {
          const mealType = (MEAL_LABEL.has(m.meal_type as MealTypeValue)
            ? m.meal_type
            : "lunch") as MealTypeValue;
          // Un ítem por categoría: si la semilla trae duplicados, se suman.
          const byCat = new Map<MacroCategory, Item>();
          m.items.forEach((it) => {
            const cat = categoryByKey.get(it.category);
            if (!cat || !(it.servings > 0)) return;
            const subtypeId =
              it.subtypeId && subtypeById.has(it.subtypeId)
                ? it.subtypeId
                : cat.defaultId;
            const existing = byCat.get(it.category);
            if (existing) existing.servings = round1(existing.servings + it.servings);
            else
              byCat.set(it.category, {
                uid: uid("i"),
                category: it.category,
                subtypeId,
                servings: it.servings,
              });
          });
          return {
            uid: uid("m"),
            meal_type: mealType,
            name: m.name?.trim() || MEAL_LABEL.get(mealType) || "Comida",
            items: [...byCat.values()],
          };
        });
      },
    [categoryByKey, subtypeById],
  );

  function defaultMeals(): Meal[] {
    if (initialMeals && initialMeals.length > 0) return seedToMeals(initialMeals);
    return (["breakfast", "lunch", "dinner"] as MealTypeValue[]).map((mt) => ({
      uid: uid("m"),
      meal_type: mt,
      name: MEAL_LABEL.get(mt)!,
      items: [],
    }));
  }

  const [meals, setMeals] = useState<Meal[]>(defaultMeals);
  const [view, setView] = useState<"matriz" | "tarjetas">("matriz");
  const [phase, setPhase] = useState<"distribute" | "subtypes">("distribute");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Recomendación con IA al entrar (si el wizard lo pidió).
  useEffect(() => {
    if (!aiAssist || !recommend) return;
    let cancel = false;
    setAiLoading(true);
    setAiError(null);
    recommend()
      .then((res) => {
        if (cancel) return;
        if (res && Array.isArray(res.meals) && res.meals.length > 0) {
          setMeals(seedToMeals(res.meals));
        } else {
          setAiError("No se pudo generar la recomendación. Arma el plan manualmente.");
        }
      })
      .catch(() => {
        if (!cancel) setAiError("Falló la recomendación con IA. Arma el plan manualmente.");
      })
      .finally(() => {
        if (!cancel) setAiLoading(false);
      });
    return () => {
      cancel = true;
    };
    // Solo en el montaje.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Mutaciones -----------------------------------------------------------
  function patchMeal(mealUid: string, fn: (m: Meal) => Meal) {
    setMeals((prev) => prev.map((m) => (m.uid === mealUid ? fn(m) : m)));
  }
  function addMeal() {
    setMeals((prev) => {
      const used = new Set(prev.map((m) => m.meal_type));
      const next = MEAL_TYPES.find((m) => !used.has(m.value))?.value ?? "morning_snack";
      return [
        ...prev,
        { uid: uid("m"), meal_type: next, name: MEAL_LABEL.get(next)!, items: [] },
      ];
    });
  }
  function removeMeal(mealUid: string) {
    setMeals((prev) => prev.filter((m) => m.uid !== mealUid));
  }
  function setMealName(mealUid: string, name: string) {
    patchMeal(mealUid, (m) => ({ ...m, name }));
  }
  function setMealType(mealUid: string, mt: MealTypeValue) {
    patchMeal(mealUid, (m) => ({ ...m, meal_type: mt }));
  }

  // Un único ítem por (comida, categoría). +/- ajusta ese ítem.
  function bumpCategory(mealUid: string, catKey: MacroCategory, delta: number) {
    const cat = categoryByKey.get(catKey);
    if (!cat) return;
    patchMeal(mealUid, (m) => {
      const idx = m.items.findIndex((it) => it.category === catKey);
      if (idx === -1) {
        if (delta <= 0) return m;
        return {
          ...m,
          items: [
            ...m.items,
            { uid: uid("i"), category: catKey, subtypeId: cat.defaultId, servings: STEP },
          ],
        };
      }
      const next = Math.max(0, round1(m.items[idx]!.servings + delta));
      const items =
        next === 0
          ? m.items.filter((_, i) => i !== idx)
          : m.items.map((it, i) => (i === idx ? { ...it, servings: next } : it));
      return { ...m, items };
    });
  }
  function addCategory(mealUid: string, catKey: MacroCategory) {
    const cat = categoryByKey.get(catKey);
    if (!cat) return;
    patchMeal(mealUid, (m) => {
      if (m.items.some((it) => it.category === catKey)) return m;
      return {
        ...m,
        items: [
          ...m.items,
          { uid: uid("i"), category: catKey, subtypeId: cat.defaultId, servings: 1 },
        ],
      };
    });
  }
  function removeCategory(mealUid: string, catKey: MacroCategory) {
    patchMeal(mealUid, (m) => ({
      ...m,
      items: m.items.filter((it) => it.category !== catKey),
    }));
  }
  function setItemSubtype(mealUid: string, catKey: MacroCategory, subtypeId: string) {
    patchMeal(mealUid, (m) => ({
      ...m,
      items: m.items.map((it) =>
        it.category === catKey ? { ...it, subtypeId } : it,
      ),
    }));
  }

  // ---- Cálculos -------------------------------------------------------------
  function itemMacros(it: Item) {
    const g = subtypeById.get(it.subtypeId);
    if (!g || it.servings <= 0) return { kcal: 0, p: 0, c: 0, f: 0 };
    return {
      kcal: g.kcal_per_serving * it.servings,
      p: g.protein_per_serving_g * it.servings,
      c: g.carbs_per_serving_g * it.servings,
      f: g.fat_per_serving_g * it.servings,
    };
  }
  function mealMacros(m: Meal) {
    return m.items.reduce(
      (acc, it) => {
        const mm = itemMacros(it);
        return { kcal: acc.kcal + mm.kcal, p: acc.p + mm.p, c: acc.c + mm.c, f: acc.f + mm.f };
      },
      { kcal: 0, p: 0, c: 0, f: 0 },
    );
  }
  const dayTotal = useMemo(
    () =>
      meals.reduce(
        (acc, m) => {
          const mm = mealMacros(m);
          return { kcal: acc.kcal + mm.kcal, p: acc.p + mm.p, c: acc.c + mm.c, f: acc.f + mm.f };
        },
        { kcal: 0, p: 0, c: 0, f: 0 },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meals, subtypeById],
  );
  function categoryServings(meal: Meal, catKey: MacroCategory): number {
    return meal.items.find((it) => it.category === catKey)?.servings ?? 0;
  }
  const itemCount = useMemo(
    () => meals.reduce((s, m) => s + m.items.filter((it) => it.servings > 0).length, 0),
    [meals],
  );

  // ---- Serialización --------------------------------------------------------
  const planBlob = useMemo(() => {
    const out = meals
      .map((m) => {
        const mm = mealMacros(m);
        if (mm.kcal <= 0) return null;
        const items = m.items
          .filter((it) => it.servings > 0)
          .map((it) => {
            const g = subtypeById.get(it.subtypeId);
            const subtypeName = g?.name ?? "";
            const catLabel = CATEGORY_LABEL[it.category];
            const name =
              it.category === "fruit" || it.category === "vegetable"
                ? catLabel
                : `${catLabel} ${subtypeName}`.trim();
            return {
              food_id: null,
              custom_name: `${formatServings(it.servings)} int. ${name}`,
              quantity_g: 0,
              household_measure: null,
            };
          });
        return {
          meal_type: m.meal_type,
          name: m.name.trim() || MEAL_LABEL.get(m.meal_type) || "Comida",
          description: null,
          calories: Math.round(mm.kcal),
          protein_g: Math.round(mm.p),
          carbs_g: Math.round(mm.c),
          fat_g: Math.round(mm.f),
          items,
        };
      })
      .filter(Boolean);
    return {
      total_calories: Math.round(dayTotal.kcal),
      target_protein_g: Math.round(targets.protein_g ?? dayTotal.p),
      target_carbs_g: Math.round(targets.carbs_g ?? dayTotal.c),
      target_fat_g: Math.round(targets.fat_g ?? dayTotal.f),
      meals: out,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals, dayTotal, subtypeById, targets]);

  const builderContent = useMemo(
    () => ({
      kind: "intercambios_v2",
      meals: meals.map((m) => ({
        meal_type: m.meal_type,
        name: m.name,
        items: m.items.map((it) => ({
          category: it.category,
          subtypeId: it.subtypeId,
          servings: it.servings,
        })),
      })),
    }),
    [meals],
  );

  // ---- Render ---------------------------------------------------------------
  return (
    <div className="space-y-4">
      {aiError ? (
        <p className="rounded-md border border-warn/30 bg-warn-tint px-3 py-2 text-xs text-warn-ink">
          {aiError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-4">
          {phase === "distribute" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
                  <TabButton active={view === "matriz"} onClick={() => setView("matriz")}>
                    <Rows3 className="size-3.5" aria-hidden="true" /> Matriz
                  </TabButton>
                  <TabButton active={view === "tarjetas"} onClick={() => setView("tarjetas")}>
                    <LayoutGrid className="size-3.5" aria-hidden="true" /> Tarjetas
                  </TabButton>
                </div>
                {aiLoading ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Generando recomendación…
                  </span>
                ) : null}
              </div>

              {view === "matriz" ? (
                <MatrixView
                  meals={meals}
                  categories={categories}
                  categoryServings={categoryServings}
                  mealMacros={mealMacros}
                  onBump={bumpCategory}
                  onAddMeal={addMeal}
                  onRemoveMeal={removeMeal}
                  onMealName={setMealName}
                  onMealType={setMealType}
                />
              ) : (
                <CardsView
                  meals={meals}
                  categories={categories}
                  categoryServings={categoryServings}
                  mealMacros={mealMacros}
                  onBump={bumpCategory}
                  onAddCategory={addCategory}
                  onRemoveCategory={removeCategory}
                  onAddMeal={addMeal}
                  onRemoveMeal={removeMeal}
                  onMealName={setMealName}
                  onMealType={setMealType}
                />
              )}
            </>
          ) : (
            <SubtypesPhase
              meals={meals}
              categoryByKey={categoryByKey}
              subtypeById={subtypeById}
              onSubtype={setItemSubtype}
            />
          )}
        </div>

        <div className="xl:sticky xl:top-24">
          <IntercambiosSummary totals={dayTotal} targets={targets} />
        </div>
      </div>

      {phase === "distribute" ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPhase("subtypes")}
            disabled={itemCount === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            Continuar · asignar subtipos
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPhase("distribute")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a la distribución
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            <Save className="size-4" aria-hidden="true" />
            Guardar plan
          </button>
        </div>
      )}

      <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
      <input
        type="hidden"
        name="builder_content"
        value={JSON.stringify(builderContent)}
      />
    </div>
  );
}

// ---- Paso 1: Vista Matriz ---------------------------------------------------
function MatrixView({
  meals,
  categories,
  categoryServings,
  mealMacros,
  onBump,
  onAddMeal,
  onRemoveMeal,
  onMealName,
  onMealType,
}: {
  meals: Meal[];
  categories: Category[];
  categoryServings: (m: Meal, c: MacroCategory) => number;
  mealMacros: (m: Meal) => { kcal: number; p: number; c: number; f: number };
  onBump: (mealUid: string, c: MacroCategory, d: number) => void;
  onAddMeal: () => void;
  onRemoveMeal: (uid: string) => void;
  onMealName: (uid: string, name: string) => void;
  onMealType: (uid: string, mt: MealTypeValue) => void;
}) {
  const colTotals = categories.map((cat) =>
    meals.reduce((s, m) => s + categoryServings(m, cat.key), 0),
  );
  const dayKcal = meals.reduce((s, m) => s + mealMacros(m).kcal, 0);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-soft">
            <th className="sticky left-0 z-10 bg-surface-soft px-3 py-2 text-left font-mono text-[11px] uppercase tracking-wide text-ink-muted">
              Comida
            </th>
            {categories.map((cat) => (
              <th
                key={cat.key}
                className="px-2 py-2 text-center font-mono text-[11px] uppercase tracking-wide text-ink-muted"
              >
                <span className="inline-flex items-center gap-1.5">
                  <i
                    className="inline-block size-2 rounded-sm"
                    style={{ background: cat.color }}
                    aria-hidden="true"
                  />
                  {cat.label}
                </span>
              </th>
            ))}
            <th className="px-3 py-2 text-right font-mono text-[11px] uppercase tracking-wide text-ink-muted">
              kcal
            </th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {meals.map((m) => {
            const mm = mealMacros(m);
            return (
              <tr key={m.uid} className="border-b border-border/60">
                <td className="sticky left-0 z-10 bg-surface px-2 py-1.5">
                  <Input
                    aria-label="Nombre de la comida"
                    value={m.name}
                    onChange={(e) => onMealName(m.uid, e.target.value)}
                    className="h-8 max-w-[10rem] border-none bg-transparent px-1 text-sm font-medium"
                  />
                  <div className="px-1">
                    <Select
                      aria-label="Tiempo de comida"
                      value={m.meal_type}
                      onChange={(e) => onMealType(m.uid, e.target.value as MealTypeValue)}
                      className="h-6 w-[8.5rem] text-[11px]"
                    >
                      {MEAL_TYPES.map((mt) => (
                        <option key={mt.value} value={mt.value}>
                          {mt.label} · {mt.time}
                        </option>
                      ))}
                    </Select>
                  </div>
                </td>
                {categories.map((cat) => (
                  <td key={cat.key} className="px-1.5 py-1.5 text-center">
                    <Stepper
                      value={categoryServings(m, cat.key)}
                      onDec={() => onBump(m.uid, cat.key, -STEP)}
                      onInc={() => onBump(m.uid, cat.key, STEP)}
                    />
                  </td>
                ))}
                <td className="px-3 py-2 text-right font-mono text-xs text-ink">
                  {Math.round(mm.kcal)}
                </td>
                <td className="px-1 text-center">
                  <button
                    type="button"
                    onClick={() => onRemoveMeal(m.uid)}
                    aria-label={`Quitar ${m.name}`}
                    className="text-ink-faint transition-colors hover:text-destructive"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-surface-soft">
            <td className="sticky left-0 z-10 bg-surface-soft px-3 py-2 font-mono text-[11px] uppercase tracking-wide text-ink">
              Total intercambios
            </td>
            {colTotals.map((t, i) => (
              <td
                key={categories[i]!.key}
                className="px-2 py-2 text-center font-mono text-xs text-ink-muted"
              >
                {formatServings(t)}
              </td>
            ))}
            <td className="px-3 py-2 text-right font-mono text-xs font-semibold text-ink">
              {Math.round(dayKcal)}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
      <div className="border-t border-dashed border-border">
        <button
          type="button"
          onClick={onAddMeal}
          className="flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent-glow"
        >
          <Plus className="size-4" aria-hidden="true" />
          Agregar comida
        </button>
      </div>
    </div>
  );
}

// ---- Paso 1: Vista Tarjetas -------------------------------------------------
function CardsView({
  meals,
  categories,
  categoryServings,
  mealMacros,
  onBump,
  onAddCategory,
  onRemoveCategory,
  onAddMeal,
  onRemoveMeal,
  onMealName,
  onMealType,
}: {
  meals: Meal[];
  categories: Category[];
  categoryServings: (m: Meal, c: MacroCategory) => number;
  mealMacros: (m: Meal) => { kcal: number; p: number; c: number; f: number };
  onBump: (mealUid: string, c: MacroCategory, d: number) => void;
  onAddCategory: (mealUid: string, c: MacroCategory) => void;
  onRemoveCategory: (mealUid: string, c: MacroCategory) => void;
  onAddMeal: () => void;
  onRemoveMeal: (uid: string) => void;
  onMealName: (uid: string, name: string) => void;
  onMealType: (uid: string, mt: MealTypeValue) => void;
}) {
  const catByKey = new Map(categories.map((c) => [c.key, c]));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {meals.map((m) => {
          const mm = mealMacros(m);
          const present = CHIP_ORDER.filter(
            (k) => catByKey.has(k) && categoryServings(m, k) > 0,
          );
          const absent = CHIP_ORDER.filter(
            (k) => catByKey.has(k) && categoryServings(m, k) === 0,
          );
          return (
            <div
              key={m.uid}
              className="overflow-hidden rounded-2xl border border-border bg-surface"
            >
              <header className="flex items-center justify-between gap-2 border-b border-border bg-surface-soft px-3 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col">
                  <Input
                    aria-label="Nombre de la comida"
                    value={m.name}
                    onChange={(e) => onMealName(m.uid, e.target.value)}
                    className="h-7 border-none bg-transparent px-0 text-sm font-semibold"
                  />
                  <Select
                    aria-label="Tiempo de comida"
                    value={m.meal_type}
                    onChange={(e) => onMealType(m.uid, e.target.value as MealTypeValue)}
                    className="h-6 w-[8.5rem] text-[11px]"
                  >
                    {MEAL_TYPES.map((mt) => (
                      <option key={mt.value} value={mt.value}>
                        {mt.label} · {mt.time}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-extrabold leading-none text-ink">
                    {Math.round(mm.kcal)}
                    <span className="ml-1 font-mono text-[10px] font-normal text-ink-faint">
                      kcal
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveMeal(m.uid)}
                    aria-label={`Quitar ${m.name}`}
                    className="text-ink-faint transition-colors hover:text-destructive"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="flex flex-wrap gap-2 px-3 py-3">
                {present.map((catKey) => {
                  const cat = catByKey.get(catKey)!;
                  return (
                    <span
                      key={catKey}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-1 pl-2.5 pr-1 text-[13px]"
                    >
                      <i
                        className="size-2.5 rounded-sm"
                        style={{ background: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="text-ink">{cat.label}</span>
                      <span className="ml-1 inline-flex items-center border-l border-border pl-1">
                        <button
                          type="button"
                          onClick={() => onBump(m.uid, catKey, -STEP)}
                          aria-label={`Quitar porción de ${cat.label}`}
                          className="flex size-5 items-center justify-center rounded text-ink-muted hover:text-accent"
                        >
                          <Minus className="size-3" aria-hidden="true" />
                        </button>
                        <span className="min-w-[1.75rem] text-center font-mono text-xs font-semibold tabular-nums">
                          {formatServings(categoryServings(m, catKey))}
                        </span>
                        <button
                          type="button"
                          onClick={() => onBump(m.uid, catKey, STEP)}
                          aria-label={`Agregar porción de ${cat.label}`}
                          className="flex size-5 items-center justify-center rounded text-ink-muted hover:text-accent"
                        >
                          <Plus className="size-3" aria-hidden="true" />
                        </button>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveCategory(m.uid, catKey)}
                        aria-label={`Eliminar ${cat.label}`}
                        className="flex size-5 items-center justify-center rounded text-ink-faint hover:text-destructive"
                      >
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>

              {absent.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t border-dashed border-border px-3 py-2.5">
                  {absent.map((catKey) => {
                    const cat = catByKey.get(catKey)!;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => onAddCategory(m.uid, catKey)}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-[12px] text-ink-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        <Plus className="size-3" aria-hidden="true" />
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onAddMeal}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border px-4 py-3.5 text-[13px] font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Plus className="size-4" aria-hidden="true" />
        Agregar comida
      </button>
    </div>
  );
}

// ---- Paso 2: Subtipos -------------------------------------------------------
function SubtypesPhase({
  meals,
  categoryByKey,
  subtypeById,
  onSubtype,
}: {
  meals: Meal[];
  categoryByKey: Map<MacroCategory, Category>;
  subtypeById: Map<string, ExchangeGroup>;
  onSubtype: (mealUid: string, c: MacroCategory, subtypeId: string) => void;
}) {
  const withItems = meals.filter((m) => m.items.some((it) => it.servings > 0));
  return (
    <div className="space-y-3">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
          Paso 2 · Subtipos
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Elige el subtipo de cada intercambio de Proteínas, Carbohidratos y
          Grasas. Frutas y Verduras no tienen subtipo.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {withItems.map((m) => {
          const items = CHIP_ORDER.map((k) =>
            m.items.find((it) => it.category === k && it.servings > 0),
          ).filter((x): x is Item => x != null);
          return (
            <div
              key={m.uid}
              className="overflow-hidden rounded-2xl border border-border bg-surface"
            >
              <header className="border-b border-border bg-surface-soft px-3 py-2.5">
                <span className="text-sm font-semibold text-ink">{m.name}</span>
              </header>
              <ul className="divide-y divide-border">
                {items.map((it) => {
                  const cat = categoryByKey.get(it.category)!;
                  return (
                    <li
                      key={it.uid}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <span className="inline-flex items-center gap-2 text-[13px]">
                        <i
                          className="size-2.5 rounded-sm"
                          style={{ background: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-ink">{cat.label}</span>
                        <span className="font-mono text-[11px] text-ink-faint">
                          {formatServings(it.servings)} int.
                        </span>
                      </span>
                      {cat.hasSubtypes ? (
                        <Select
                          aria-label={`Subtipo de ${cat.label} en ${m.name}`}
                          value={it.subtypeId}
                          onChange={(e) => onSubtype(m.uid, it.category, e.target.value)}
                          className="h-8 w-[12rem] text-xs"
                        >
                          {cat.subtypes.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <span className="font-mono text-[11px] text-ink-faint">
                          {subtypeById.get(it.subtypeId)?.name ?? cat.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- Controles --------------------------------------------------------------
function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[12px] transition-colors",
        active ? "bg-ink text-cream" : "text-ink-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function Stepper({
  value,
  onDec,
  onInc,
}: {
  value: number;
  onDec: () => void;
  onInc: () => void;
}) {
  const active = value > 0;
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border px-0.5",
        active ? "border-accent/40 bg-accent-glow" : "border-border bg-surface",
      )}
    >
      <button
        type="button"
        onClick={onDec}
        disabled={!active}
        className="flex size-5 items-center justify-center rounded text-ink-muted transition-colors hover:text-ink disabled:opacity-30"
        aria-label="Quitar intercambio"
      >
        <Minus className="size-3" aria-hidden="true" />
      </button>
      <span
        className={cn(
          "w-6 text-center font-mono text-xs tabular-nums",
          active ? "font-semibold text-accent" : "text-ink-faint",
        )}
      >
        {active ? formatServings(value) : "·"}
      </span>
      <button
        type="button"
        onClick={onInc}
        className="flex size-5 items-center justify-center rounded text-ink-muted transition-colors hover:text-accent"
        aria-label="Agregar intercambio"
      >
        <Plus className="size-3" aria-hidden="true" />
      </button>
    </div>
  );
}
