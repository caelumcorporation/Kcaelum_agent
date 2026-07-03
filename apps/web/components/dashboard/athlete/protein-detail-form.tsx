"use client";

import type { ProteinDetail } from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  type AthleteFormProps,
  FieldGrid,
  NumberField,
} from "./_shared";

const DEFAULTS: ProteinDetail = {
  g_per_kg: 2.0,
  distribution_per_meal_g: 30,
  pre_sleep_protein_g: 30,
  pre_sleep_source: "caseina",
  source_mix: { animal_pct: 70, vegetal_pct: 30 },
  leucine_per_meal_g_target: 2.5,
};

export function ProteinDetailForm({ value, onChange }: AthleteFormProps) {
  const v = value.protein_detail ?? DEFAULTS;
  const set = (patch: Partial<ProteinDetail>) =>
    onChange({ ...value, protein_detail: { ...v, ...patch } });

  return (
    <div className="space-y-3">
      <FieldGrid>
        <NumberField
          label="Proteína"
          suffix="g/kg"
          step="0.1"
          min="1.2"
          max="3"
          value={v.g_per_kg}
          onChange={(x) => set({ g_per_kg: x })}
        />
        <NumberField
          label="Por comida"
          suffix="g"
          value={v.distribution_per_meal_g}
          onChange={(x) => set({ distribution_per_meal_g: x })}
        />
        <NumberField
          label="Pre-sueño"
          suffix="g"
          value={v.pre_sleep_protein_g}
          onChange={(x) => set({ pre_sleep_protein_g: x })}
        />
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Fuente pre-sueño</Label>
          <Select
            value={v.pre_sleep_source ?? "caseina"}
            onChange={(e) =>
              set({
                pre_sleep_source: e.target
                  .value as ProteinDetail["pre_sleep_source"],
              })
            }
            className="h-9 text-sm"
          >
            <option value="caseina">Caseína</option>
            <option value="cottage">Cottage</option>
            <option value="mix">Mix</option>
          </Select>
        </div>
        <NumberField
          label="Animal"
          suffix="%"
          max="100"
          value={v.source_mix.animal_pct}
          onChange={(x) =>
            set({
              source_mix: {
                animal_pct: x,
                vegetal_pct: x == null ? v.source_mix.vegetal_pct : 100 - x,
              },
            })
          }
        />
        <NumberField
          label="Vegetal"
          suffix="%"
          max="100"
          value={v.source_mix.vegetal_pct}
          onChange={(x) =>
            set({
              source_mix: {
                vegetal_pct: x,
                animal_pct: x == null ? v.source_mix.animal_pct : 100 - x,
              },
            })
          }
        />
        <NumberField
          label="Leucina/comida"
          suffix="g"
          step="0.1"
          value={v.leucine_per_meal_g_target}
          onChange={(x) => set({ leucine_per_meal_g_target: x })}
          hint="Objetivo 2.5–3 g"
        />
      </FieldGrid>
    </div>
  );
}
