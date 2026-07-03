"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GripVertical, Plus, Search, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatCategory } from "@/components/dashboard/food-form";

// Macros por 100 g que arrastramos de cada ingrediente para calcular los
// nutrientes por porción en vivo (no se persisten aquí: se recalculan).
type Per100 = {
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
};

type Ingredient = {
  key: string;
  food_id: string | null;
  name: string;
  quantity_g: number;
  household_measure: string;
  per100: Per100;
};

type Step = { key: string; instruction: string };

type SearchResult = {
  id?: string;
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  source: string;
  isExternal: boolean;
};

const RECIPE_CATEGORIES: { value: string; label: string }[] = [
  { value: "entrada", label: "Entrada" },
  { value: "plato_principal", label: "Plato principal" },
  { value: "postre", label: "Postre" },
  { value: "snack", label: "Snack" },
  { value: "batido", label: "Batido" },
  { value: "ensalada", label: "Ensalada" },
  { value: "sopa", label: "Sopa" },
  { value: "otro", label: "Otro" },
];

let uid = 0;
const nextKey = () => `k${uid++}`;

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
  cancelHref: string;
  error?: string;
};

export function RecipeForm({ action, submitLabel, cancelHref, error }: Props) {
  const [servings, setServings] = useState(1);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [steps, setSteps] = useState<Step[]>([{ key: nextKey(), instruction: "" }]);

  // ── Buscador de ingredientes ──
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const reqId = useRef(0);

  const runSearch = useCallback(async (term: string) => {
    if (term.length < 2) {
      setResults([]);
      return;
    }
    const id = ++reqId.current;
    setSearching(true);
    try {
      const res = await fetch(`/api/foods/search?q=${encodeURIComponent(term)}`);
      const json = (await res.json()) as { results: SearchResult[] };
      if (id !== reqId.current) return;
      setResults(json.results ?? []);
    } catch {
      if (id === reqId.current) setResults([]);
    } finally {
      if (id === reqId.current) setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void runSearch(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q, runSearch]);

  function addIngredient(r: SearchResult) {
    setIngredients((prev) => [
      ...prev,
      {
        key: nextKey(),
        food_id: r.isExternal ? null : (r.id ?? null),
        name: r.name,
        quantity_g: 100,
        household_measure: "",
        per100: {
          calories_per_100g: Number(r.calories_per_100g) || 0,
          protein_g: Number(r.protein_g) || 0,
          carbs_g: Number(r.carbs_g) || 0,
          fat_g: Number(r.fat_g) || 0,
          fiber_g: Number(r.fiber_g) || 0,
          sodium_mg: Number(r.sodium_mg) || 0,
        },
      },
    ]);
    setQ("");
    setResults([]);
  }

  function updateIngredient(key: string, patch: Partial<Ingredient>) {
    setIngredients((prev) =>
      prev.map((i) => (i.key === key ? { ...i, ...patch } : i)),
    );
  }
  function removeIngredient(key: string) {
    setIngredients((prev) => prev.filter((i) => i.key !== key));
  }
  function moveIngredient(key: string, dir: -1 | 1) {
    setIngredients((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      const to = idx + dir;
      if (idx < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(to, 0, item!);
      return next;
    });
  }

  function updateStep(key: string, instruction: string) {
    setSteps((prev) =>
      prev.map((s) => (s.key === key ? { ...s, instruction } : s)),
    );
  }
  function addStep() {
    setSteps((prev) => [...prev, { key: nextKey(), instruction: "" }]);
  }
  function removeStep(key: string) {
    setSteps((prev) => prev.filter((s) => s.key !== key));
  }
  function moveStep(key: string, dir: -1 | 1) {
    setSteps((prev) => {
      const idx = prev.findIndex((s) => s.key === key);
      const to = idx + dir;
      if (idx < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(to, 0, item!);
      return next;
    });
  }

  // ── Nutrientes por porción (auto) ──
  const totals = useMemo(() => {
    const sum = ingredients.reduce(
      (acc, i) => {
        const f = i.quantity_g / 100;
        acc.cal += i.per100.calories_per_100g * f;
        acc.prot += i.per100.protein_g * f;
        acc.cho += i.per100.carbs_g * f;
        acc.fat += i.per100.fat_g * f;
        acc.fiber += i.per100.fiber_g * f;
        acc.sodium += i.per100.sodium_mg * f;
        return acc;
      },
      { cal: 0, prot: 0, cho: 0, fat: 0, fiber: 0, sodium: 0 },
    );
    const s = servings > 0 ? servings : 1;
    return {
      cal: sum.cal / s,
      prot: sum.prot / s,
      cho: sum.cho / s,
      fat: sum.fat / s,
      fiber: sum.fiber / s,
      sodium: sum.sodium / s,
    };
  }, [ingredients, servings]);

  // Payloads serializados que lee la server action.
  const ingredientsPayload = JSON.stringify(
    ingredients.map((i, idx) => ({
      food_id: i.food_id,
      custom_name: i.food_id ? null : i.name,
      quantity_g: i.quantity_g,
      household_measure: i.household_measure || null,
      order_index: idx,
    })),
  );
  const stepsPayload = JSON.stringify(
    steps
      .filter((s) => s.instruction.trim() !== "")
      .map((s, idx) => ({ step_number: idx + 1, instruction: s.instruction.trim() })),
  );

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="ingredients" value={ingredientsPayload} />
      <input type="hidden" name="steps" value={stepsPayload} />

      {/* ── Datos básicos ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">
            Nombre de la receta<span className="ml-0.5 text-destructive">*</span>
          </Label>
          <Input id="name" name="name" required placeholder="Quinua a la jardinera" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">
            Categoría<span className="ml-0.5 text-destructive">*</span>
          </Label>
          <Select id="category" name="category" defaultValue="plato_principal" required>
            {RECIPE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="difficulty">Dificultad</Label>
          <Select id="difficulty" name="difficulty" defaultValue="medio">
            <option value="facil">Fácil</option>
            <option value="medio">Medio</option>
            <option value="dificil">Difícil</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="prep_time_min">Tiempo prep. (min)</Label>
          <Input
            id="prep_time_min"
            name="prep_time_min"
            type="number"
            min="0"
            max="1440"
            placeholder="30"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="servings">
            Porciones<span className="ml-0.5 text-destructive">*</span>
          </Label>
          <Input
            id="servings"
            name="servings"
            type="number"
            min="1"
            max="100"
            required
            value={servings}
            onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="image_url">Imagen (URL)</Label>
          <Input id="image_url" name="image_url" type="url" placeholder="https://…" />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          placeholder="Breve descripción de la receta…"
        />
      </div>

      {/* ── Ingredientes ── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Ingredientes</h2>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar alimento para agregar…"
            className="pl-9"
          />
          {(searching || results.length > 0) && q.trim().length >= 2 && (
            <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-background shadow-lg">
              {searching && results.length === 0 && (
                <li className="px-3 py-2 text-sm text-muted-foreground">Buscando…</li>
              )}
              {results.map((r, i) => (
                <li key={r.id ?? `${r.source}:${i}`}>
                  <button
                    type="button"
                    onClick={() => addIngredient(r)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-secondary"
                  >
                    <span className="truncate">{r.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatCategory(r.category)} ·{" "}
                      {Number(r.calories_per_100g).toFixed(0)} kcal/100g
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {ingredients.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-secondary/40 p-6 text-center text-sm text-muted-foreground">
            Busca y agrega ingredientes. Cada uno entra con 100 g por defecto.
          </p>
        ) : (
          <ul className="space-y-2">
            {ingredients.map((i) => (
              <li
                key={i.key}
                className="flex items-center gap-2 rounded-lg border border-border bg-background p-2"
              >
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => moveIngredient(i.key, -1)}
                    aria-label="Subir"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <GripVertical className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                  {i.name}
                </span>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={i.quantity_g}
                  onChange={(e) =>
                    updateIngredient(i.key, {
                      quantity_g: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-24"
                  aria-label="Cantidad en gramos"
                />
                <span className="text-xs text-muted-foreground">g</span>
                <Input
                  value={i.household_measure}
                  onChange={(e) =>
                    updateIngredient(i.key, { household_measure: e.target.value })
                  }
                  placeholder="1 taza"
                  className="w-28"
                  aria-label="Medida casera"
                />
                <button
                  type="button"
                  onClick={() => removeIngredient(i.key)}
                  aria-label="Eliminar ingrediente"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── Pasos ── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Pasos</h2>
        <ol className="space-y-2">
          {steps.map((s, idx) => (
            <li key={s.key} className="flex items-start gap-2">
              <span className="mt-2 w-6 shrink-0 text-right text-sm font-medium text-muted-foreground">
                {idx + 1}.
              </span>
              <Textarea
                rows={2}
                value={s.instruction}
                onChange={(e) => updateStep(s.key, e.target.value)}
                placeholder="Describe este paso…"
                className="flex-1"
              />
              <div className="flex flex-col gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => moveStep(s.key, -1)}
                  aria-label="Subir paso"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <GripVertical className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => removeStep(s.key)}
                  aria-label="Eliminar paso"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <Button type="button" variant="outline" size="sm" onClick={addStep}>
          <Plus className="size-4" aria-hidden="true" />
          Agregar paso
        </Button>
      </section>

      {/* ── Nutrientes por porción (auto) ── */}
      <section className="space-y-3 rounded-lg border border-border bg-secondary/40 p-4">
        <h2 className="text-sm font-semibold text-foreground">
          Nutrientes por porción (auto)
        </h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          <Macro label="kcal" value={totals.cal} />
          <Macro label="Prot (g)" value={totals.prot} />
          <Macro label="Carbs (g)" value={totals.cho} />
          <Macro label="Grasa (g)" value={totals.fat} />
          <Macro label="Fibra (g)" value={totals.fiber} />
          <Macro label="Sodio (mg)" value={totals.sodium} />
        </div>
      </section>

      {/* ── Visibilidad ── */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Visibilidad</h2>
        <label className="flex items-start gap-3 rounded-lg border border-border p-3">
          <input
            type="radio"
            name="visibility"
            value="private"
            defaultChecked
            className="mt-0.5 size-4 border-border text-primary"
          />
          <span className="text-sm">
            <span className="font-medium text-foreground">Privada</span>
            <span className="mt-0.5 block text-muted-foreground">
              Solo tú verás esta receta.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border border-border p-3">
          <input
            type="radio"
            name="visibility"
            value="community"
            className="mt-0.5 size-4 border-border text-primary"
          />
          <span className="text-sm">
            <span className="font-medium text-foreground">Comunidad</span>
            <span className="mt-0.5 block text-muted-foreground">
              La compartes con la red Kcaelum.
            </span>
          </span>
        </label>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Link
          href={cancelHref}
          className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          Cancelar
        </Link>
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <div className="text-lg font-semibold text-foreground">
        {value.toFixed(0)}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

// Re-export para que la lista de recetas reuse las etiquetas de categoría.
export const recipeCategoryOptions = RECIPE_CATEGORIES;
export function formatRecipeCategory(value: string | null): string {
  if (!value) return "—";
  return RECIPE_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}
