"use client";

// Editor de plan ya guardado. Permite editar título/descripción del plan,
// nombre/notas de cada comida, y agregar/quitar/editar items.
//
// Serializa el estado a JSON dentro de un hidden input "plan_blob" que el
// Server Action updatePlanContents parsea y persiste reemplazando los meals
// e items existentes (mismo patrón que el builder por intercambios).

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ChefHat, Plus, Save, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PickedRecipeItem } from "@/components/dashboard/recipe-picker-modal";
// Lazy: el selector de recetas solo se monta al elegir "añadir receta".
const RecipePickerModal = dynamic(
  () =>
    import("@/components/dashboard/recipe-picker-modal").then(
      (m) => m.RecipePickerModal,
    ),
  { ssr: false },
);
import {
  type AthleteModules,
  EMPTY_ATHLETE_MODULES,
} from "@/lib/plans/athlete-types";
import { AthleteModulesPanel } from "@/components/dashboard/athlete/athlete-modules-panel";
import { HydrationProtocolForm } from "@/components/dashboard/athlete/hydration-protocol-form";
import { SodiumProtocolForm } from "@/components/dashboard/athlete/sodium-protocol-form";
import { WaterCutForm } from "@/components/dashboard/athlete/water-cut-form";
import { CarbCyclingForm } from "@/components/dashboard/athlete/carb-cycling-form";
import { ProteinDetailForm } from "@/components/dashboard/athlete/protein-detail-form";
import { SupplementsForm } from "@/components/dashboard/athlete/supplements-form";
import { MicronutrientsTargetForm } from "@/components/dashboard/athlete/micronutrients-target-form";
import { TrainingTimingForm } from "@/components/dashboard/athlete/training-timing-form";
import { RecoveryIndicatorsForm } from "@/components/dashboard/athlete/recovery-indicators-form";
import { BodyCompositionTargetsForm } from "@/components/dashboard/athlete/body-composition-targets-form";

// Mapa de cuerpos del acordeón deportista: una clave de protocolo -> su form.
const ATHLETE_BODIES = {
  hydration_protocol: HydrationProtocolForm,
  sodium_protocol: SodiumProtocolForm,
  water_cut: WaterCutForm,
  carb_cycling: CarbCyclingForm,
  protein_detail: ProteinDetailForm,
  supplements: SupplementsForm,
  micronutrients_target: MicronutrientsTargetForm,
  training_timing: TrainingTimingForm,
  recovery_indicators: RecoveryIndicatorsForm,
  body_composition_targets: BodyCompositionTargetsForm,
} as const;

export type FoodOption = {
  id: string;
  name: string;
  category: string | null;
};

export type EditorItem = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
};

export type DayType = "both" | "training" | "rest";

export type EditorMeal = {
  meal_type: string;
  name: string;
  description: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  day_type: DayType;
  scheduled_time: string | null; // "HH:MM" o null
  items: EditorItem[];
};

export type ClinicalNotes = {
  schedule: string | null;
  non_negotiable: string | null;
  digestion: string | null;
  hydration: string | null;
  consultation: string | null;
};

export type PlanMode = "basic" | "athlete";

export type EditorPlan = {
  title: string;
  description: string | null;
  has_training_variant: boolean;
  clinical_notes: ClinicalNotes;
  mode: PlanMode;
  athlete: AthleteModules;
  meals: EditorMeal[];
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  initial: EditorPlan;
  foods: FoodOption[];
  cancelHref: string;
  error?: string;
};

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

export function PlanEditor({
  action,
  initial,
  foods,
  cancelHref,
  error,
}: Props) {
  const [plan, setPlan] = useState<EditorPlan>({
    ...initial,
    mode: initial.mode ?? "basic",
    athlete: initial.athlete ?? EMPTY_ATHLETE_MODULES,
  });
  // Índice de la comida para la que está abierto el selector de recetas.
  const [recipePickerMeal, setRecipePickerMeal] = useState<number | null>(null);

  const foodsSorted = useMemo(
    () => [...foods].sort((a, b) => a.name.localeCompare(b.name)),
    [foods],
  );

  // ----- mutadores -----

  function setPlanField<K extends keyof EditorPlan>(
    key: K,
    value: EditorPlan[K],
  ) {
    setPlan((p) => ({ ...p, [key]: value }));
  }

  function setMealField<K extends keyof EditorMeal>(
    mealIdx: number,
    key: K,
    value: EditorMeal[K],
  ) {
    setPlan((p) => ({
      ...p,
      meals: p.meals.map((m, i) => (i === mealIdx ? { ...m, [key]: value } : m)),
    }));
  }

  function addItem(mealIdx: number) {
    setPlan((p) => ({
      ...p,
      meals: p.meals.map((m, i) =>
        i === mealIdx
          ? {
              ...m,
              items: [
                ...m.items,
                {
                  food_id: null,
                  custom_name: "",
                  quantity_g: 0,
                  household_measure: "",
                },
              ],
            }
          : m,
      ),
    }));
  }

  // Expande los ingredientes de una receta como items de la comida.
  function addRecipeItems(mealIdx: number, items: PickedRecipeItem[]) {
    if (items.length === 0) return;
    setPlan((p) => ({
      ...p,
      meals: p.meals.map((m, i) =>
        i === mealIdx
          ? {
              ...m,
              items: [
                ...m.items,
                ...items.map((it) => ({
                  food_id: it.food_id,
                  custom_name: it.food_id ? null : (it.custom_name ?? ""),
                  quantity_g: it.quantity_g,
                  household_measure: it.household_measure ?? "",
                })),
              ],
            }
          : m,
      ),
    }));
  }

  function removeItem(mealIdx: number, itemIdx: number) {
    setPlan((p) => ({
      ...p,
      meals: p.meals.map((m, i) =>
        i === mealIdx
          ? { ...m, items: m.items.filter((_, j) => j !== itemIdx) }
          : m,
      ),
    }));
  }

  function updateItem<K extends keyof EditorItem>(
    mealIdx: number,
    itemIdx: number,
    key: K,
    value: EditorItem[K],
  ) {
    setPlan((p) => ({
      ...p,
      meals: p.meals.map((m, i) =>
        i !== mealIdx
          ? m
          : {
              ...m,
              items: m.items.map((it, j) =>
                j === itemIdx ? { ...it, [key]: value } : it,
              ),
            },
      ),
    }));
  }

  return (
    <form action={action} className="space-y-6">
      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plan_title">Título</Label>
            <Input
              id="plan_title"
              value={plan.title}
              onChange={(e) => setPlanField("title", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plan_description">Descripción</Label>
            <Input
              id="plan_description"
              value={plan.description ?? ""}
              onChange={(e) =>
                setPlanField("description", e.target.value || null)
              }
            />
          </div>
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={plan.has_training_variant}
            onChange={(e) =>
              setPlanField("has_training_variant", e.target.checked)
            }
            className="mt-0.5 size-4 rounded border-border text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
          <span>
            <span className="font-medium">Plan con día entreno y día descanso</span>
            <span className="ml-2 text-xs text-muted-foreground">
              Marca cada comida como entreno, descanso o ambos. El PDF
              renderiza dos secciones.
            </span>
          </span>
        </label>

        {/* Toggle de modo básico / deportista */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="text-sm font-medium text-foreground">Modo del plan:</span>
          {(
            [
              { value: "basic", label: "Plan básico" },
              { value: "athlete", label: "Plan deportista" },
            ] as const
          ).map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setPlanField("mode", m.value)}
              className={
                "rounded-full px-3 py-1.5 text-sm font-medium transition-colors " +
                (plan.mode === m.value
                  ? "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground")
              }
            >
              {m.label}
            </button>
          ))}
          <span className="text-xs text-muted-foreground">
            El modo deportista desbloquea 10 sub-protocolos clínicos.
          </span>
        </div>
      </Card>

      {plan.mode === "athlete" && (
        <Card>
          <h3 className="text-sm font-semibold text-foreground">
            Sub-protocolos deportistas
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Configura solo los que necesites. Cada sección se guarda con el plan.
          </p>
          <div className="mt-4">
            <AthleteModulesPanel
              value={plan.athlete}
              onChange={(next) => setPlanField("athlete", next)}
              bodies={ATHLETE_BODIES}
            />
          </div>
        </Card>
      )}

      {plan.meals.map((meal, mIdx) => (
        <Card key={mIdx}>
          <header className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div className="flex-1 space-y-2">
              <Label
                htmlFor={`meal_name_${mIdx}`}
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                {MEAL_LABEL[meal.meal_type] ?? meal.meal_type}
                {plan.has_training_variant && (
                  <Select
                    value={meal.day_type}
                    onChange={(e) =>
                      setMealField(
                        mIdx,
                        "day_type",
                        e.target.value as DayType,
                      )
                    }
                    className="ml-2 inline-block h-7 w-auto text-[11px]"
                  >
                    <option value="both">Ambos</option>
                    <option value="training">Entreno</option>
                    <option value="rest">Descanso</option>
                  </Select>
                )}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id={`meal_name_${mIdx}`}
                  value={meal.name}
                  onChange={(e) => setMealField(mIdx, "name", e.target.value)}
                  className="font-semibold"
                />
                <Input
                  type="time"
                  value={meal.scheduled_time ?? ""}
                  onChange={(e) =>
                    setMealField(
                      mIdx,
                      "scheduled_time",
                      e.target.value || null,
                    )
                  }
                  aria-label="Hora sugerida"
                  className="w-28 shrink-0 text-xs"
                />
              </div>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              {meal.calories != null && (
                <p className="font-semibold text-foreground">
                  {meal.calories} kcal
                </p>
              )}
              {meal.protein_g != null && (
                <p>
                  P {meal.protein_g}g · C {meal.carbs_g ?? 0}g · G{" "}
                  {meal.fat_g ?? 0}g
                </p>
              )}
            </div>
          </header>

          <div className="mt-3 space-y-2">
            {meal.items.map((it, iIdx) => (
              <div
                key={iIdx}
                className="grid grid-cols-12 items-center gap-2 rounded-md border border-border bg-secondary/30 p-2"
              >
                <div className="col-span-12 sm:col-span-5">
                  <Select
                    value={it.food_id ?? "__custom"}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "__custom") {
                        updateItem(mIdx, iIdx, "food_id", null);
                      } else {
                        updateItem(mIdx, iIdx, "food_id", v);
                        updateItem(mIdx, iIdx, "custom_name", null);
                      }
                    }}
                    className="h-9 text-xs"
                  >
                    <option value="__custom">— Personalizado —</option>
                    {foodsSorted.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </Select>
                  {it.food_id == null && (
                    <Input
                      value={it.custom_name ?? ""}
                      onChange={(e) =>
                        updateItem(
                          mIdx,
                          iIdx,
                          "custom_name",
                          e.target.value || null,
                        )
                      }
                      placeholder="Nombre del alimento"
                      className="mt-1 h-9 text-xs"
                    />
                  )}
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={it.quantity_g}
                    onChange={(e) =>
                      updateItem(
                        mIdx,
                        iIdx,
                        "quantity_g",
                        Number(e.target.value) || 0,
                      )
                    }
                    placeholder="g"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="col-span-7 sm:col-span-4">
                  <Input
                    value={it.household_measure ?? ""}
                    onChange={(e) =>
                      updateItem(
                        mIdx,
                        iIdx,
                        "household_measure",
                        e.target.value || null,
                      )
                    }
                    placeholder="Medida casera"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(mIdx, iIdx)}
                    aria-label="Quitar item"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <Textarea
            value={meal.description ?? ""}
            onChange={(e) =>
              setMealField(mIdx, "description", e.target.value || null)
            }
            rows={1}
            placeholder="Notas de la comida (opcional)"
            className="mt-3 text-xs"
          />

          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRecipePickerMeal(mIdx)}
              title="Expande los ingredientes de una receta como items"
            >
              <ChefHat aria-hidden="true" />
              Agregar receta
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addItem(mIdx)}
            >
              <Plus aria-hidden="true" />
              Agregar item
            </Button>
          </div>
        </Card>
      ))}

      {recipePickerMeal !== null && (
        <RecipePickerModal
          onPick={(_name, items) => addRecipeItems(recipePickerMeal, items)}
          onClose={() => setRecipePickerMeal(null)}
        />
      )}

      <Card>
        <h3 className="text-sm font-semibold text-foreground">
          Indicaciones clínicas (opcional)
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Aparecen en una sección al final del PDF.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              { key: "schedule", label: "Horarios y frecuencia" },
              { key: "non_negotiable", label: "Reglas no negociables" },
              { key: "digestion", label: "Digestión / hábitos" },
              { key: "hydration", label: "Hidratación" },
              { key: "consultation", label: "Próxima consulta / contacto" },
            ] as const
          ).map((field) => (
            <div key={field.key} className="space-y-1">
              <Label
                htmlFor={`cn_${field.key}`}
                className="text-xs text-muted-foreground"
              >
                {field.label}
              </Label>
              <Textarea
                id={`cn_${field.key}`}
                rows={2}
                value={plan.clinical_notes[field.key] ?? ""}
                onChange={(e) =>
                  setPlan((p) => ({
                    ...p,
                    clinical_notes: {
                      ...p.clinical_notes,
                      [field.key]: e.target.value || null,
                    },
                  }))
                }
              />
            </div>
          ))}
        </div>
      </Card>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <input type="hidden" name="plan_blob" value={JSON.stringify(plan)} />

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <a
          href={cancelHref}
          className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          Cancelar
        </a>
        <Button type="submit" size="default">
          <Save aria-hidden="true" />
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-6">
      {children}
    </div>
  );
}
