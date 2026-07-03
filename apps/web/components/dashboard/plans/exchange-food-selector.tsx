"use client";

// B19 — Selector de alimento dentro de un grupo de intercambio, con
// sugerencias contextuales por tiempo de comida.
//
// Al tope, los alimentos cuyo typical_meal_times incluye el meal_type de la
// comida actual ("Sugeridos para este tiempo de comida"); abajo, el resto del
// grupo. Siempre conserva la opción "— Cualquiera del grupo —".

import { useMemo } from "react";

import { Select } from "@/components/ui/select";
import type { FoodOption } from "@/components/dashboard/plan-builder";

type Props = {
  value: string; // food_id o "" para "cualquiera del grupo"
  onChange: (foodId: string | null) => void;
  options: FoodOption[]; // alimentos del grupo elegido
  mealType: string;
  className?: string;
};

export function ExchangeFoodSelector({
  value,
  onChange,
  options,
  mealType,
  className,
}: Props) {
  const { suggested, rest } = useMemo(() => {
    const sugg: FoodOption[] = [];
    const others: FoodOption[] = [];
    options.forEach((f) => {
      if (f.typical_meal_times.includes(mealType)) sugg.push(f);
      else others.push(f);
    });
    return { suggested: sugg, rest: others };
  }, [options, mealType]);

  return (
    <Select
      aria-label="Alimento (opcional)"
      value={value}
      onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
      className={className}
    >
      <option value="">— Cualquiera del grupo —</option>
      {suggested.length > 0 ? (
        <optgroup label="Sugeridos para este tiempo de comida">
          {suggested.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </optgroup>
      ) : null}
      {rest.length > 0 ? (
        <optgroup label={suggested.length > 0 ? "Resto del grupo" : "Grupo"}>
          {rest.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </optgroup>
      ) : null}
    </Select>
  );
}
