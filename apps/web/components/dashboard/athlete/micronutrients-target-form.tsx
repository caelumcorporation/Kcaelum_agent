"use client";

import type { MicronutrientsTarget } from "@/lib/plans/athlete-types";
import {
  type AthleteFormProps,
  FieldGrid,
  NumberField,
} from "./_shared";

const EMPTY: MicronutrientsTarget = {
  iron_mg: null,
  vitamin_d_iu: null,
  vitamin_b12_ug: null,
  calcium_mg: null,
  magnesium_mg: null,
  zinc_mg: null,
  vitamin_c_mg: null,
  vitamin_a_ug: null,
  folate_ug: null,
  iodine_ug: null,
  selenium_ug: null,
};

// Rangos de referencia (adulto) mostrados como hint.
const FIELDS: {
  key: keyof MicronutrientsTarget;
  label: string;
  suffix: string;
  hint: string;
}[] = [
  { key: "iron_mg", label: "Hierro", suffix: "mg", hint: "8–18 mg" },
  { key: "vitamin_d_iu", label: "Vitamina D", suffix: "UI", hint: "600–2000 UI" },
  { key: "vitamin_b12_ug", label: "Vitamina B12", suffix: "µg", hint: "2.4 µg" },
  { key: "calcium_mg", label: "Calcio", suffix: "mg", hint: "1000–1300 mg" },
  { key: "magnesium_mg", label: "Magnesio", suffix: "mg", hint: "310–420 mg" },
  { key: "zinc_mg", label: "Zinc", suffix: "mg", hint: "8–11 mg" },
  { key: "vitamin_c_mg", label: "Vitamina C", suffix: "mg", hint: "75–90 mg" },
  { key: "vitamin_a_ug", label: "Vitamina A", suffix: "µg", hint: "700–900 µg" },
  { key: "folate_ug", label: "Folato", suffix: "µg", hint: "400 µg" },
  { key: "iodine_ug", label: "Yodo", suffix: "µg", hint: "150 µg" },
  { key: "selenium_ug", label: "Selenio", suffix: "µg", hint: "55 µg" },
];

export function MicronutrientsTargetForm({ value, onChange }: AthleteFormProps) {
  const v = value.micronutrients_target ?? EMPTY;
  const set = (patch: Partial<MicronutrientsTarget>) =>
    onChange({ ...value, micronutrients_target: { ...v, ...patch } });

  return (
    <FieldGrid>
      {FIELDS.map((f) => (
        <NumberField
          key={f.key}
          label={f.label}
          suffix={f.suffix}
          step="0.1"
          value={v[f.key]}
          onChange={(x) => set({ [f.key]: x } as Partial<MicronutrientsTarget>)}
          hint={f.hint}
        />
      ))}
    </FieldGrid>
  );
}
