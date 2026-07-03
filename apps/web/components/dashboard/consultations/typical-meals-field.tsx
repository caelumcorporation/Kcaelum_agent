"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type TypicalMeal = {
  id: string;
  name: string;
  time: string;
  description: string;
};

// Normaliza el jsonb previo (que puede ser un array de comidas, un string
// legacy con la alimentación en texto libre, o null) a un array de comidas.
function normalize(defaultValue: string | unknown[] | null | undefined): TypicalMeal[] {
  if (Array.isArray(defaultValue)) {
    return defaultValue
      .map((raw, i): TypicalMeal | null => {
        if (raw == null || typeof raw !== "object") return null;
        const obj = raw as Record<string, unknown>;
        const name = typeof obj.name === "string" ? obj.name : `Comida ${i + 1}`;
        const time = typeof obj.time === "string" ? obj.time : "";
        const description =
          typeof obj.description === "string" ? obj.description : "";
        const id =
          typeof obj.id === "string" && obj.id !== "" ? obj.id : `meal-${i}`;
        return { id, name, time, description };
      })
      .filter((m): m is TypicalMeal => m !== null);
  }

  // String legacy: lo mostramos como una comida inicial con el texto en
  // description, para no perder lo que el nutri ya había escrito.
  if (typeof defaultValue === "string" && defaultValue.trim() !== "") {
    return [
      {
        id: "meal-legacy",
        name: "Comida 1",
        time: "",
        description: defaultValue,
      },
    ];
  }

  return [];
}

function newId(): string {
  return `meal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function TypicalMealsField({
  defaultValue,
}: {
  defaultValue?: string | unknown[] | null;
}) {
  const [meals, setMeals] = useState<TypicalMeal[]>(() => normalize(defaultValue));

  const serialized = useMemo(() => JSON.stringify(meals), [meals]);

  function addMeal() {
    setMeals((prev) => [
      ...prev,
      { id: newId(), name: `Comida ${prev.length + 1}`, time: "", description: "" },
    ]);
  }

  function removeMeal(id: string) {
    setMeals((prev) => prev.filter((m) => m.id !== id));
  }

  function updateMeal(id: string, patch: Partial<Omit<TypicalMeal, "id">>) {
    setMeals((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    );
  }

  return (
    <div className="space-y-3">
      {/* Espejo serializado del estado para que el form lo persista como jsonb. */}
      <input type="hidden" name="typical_meals_json" value={serialized} />

      {meals.length === 0 ? (
        <p className="text-xs text-ink-faint">
          Aún no hay comidas. Agrega las que el paciente suele hacer en el día.
        </p>
      ) : null}

      {meals.map((meal) => (
        <div
          key={meal.id}
          className="rounded-xl border border-border bg-surface-soft p-3"
        >
          <div className="mb-2 flex items-center gap-2">
            <Input
              aria-label="Nombre de la comida"
              value={meal.name}
              onChange={(e) => updateMeal(meal.id, { name: e.target.value })}
              placeholder="Nombre"
              className="flex-1"
            />
            <Input
              aria-label="Hora"
              type="time"
              value={meal.time}
              onChange={(e) => updateMeal(meal.id, { time: e.target.value })}
              className="w-32"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Eliminar comida"
              onClick={() => removeMeal(meal.id)}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <Textarea
            aria-label="Qué come"
            rows={2}
            value={meal.description}
            onChange={(e) =>
              updateMeal(meal.id, { description: e.target.value })
            }
            placeholder="Qué come…"
          />
        </div>
      ))}

      <Button type="button" variant="secondary" size="sm" onClick={addMeal}>
        <Plus className="size-4" aria-hidden="true" />
        Agregar comida
      </Button>
    </div>
  );
}
