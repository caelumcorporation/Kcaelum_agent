"use client";

import type { HydrationProtocol } from "@/lib/plans/athlete-types";
import {
  type AthleteFormProps,
  Citation,
  FieldGrid,
  NumberField,
  TextField,
} from "./_shared";

const DEFAULTS: HydrationProtocol = {
  baseline_ml_per_kg: 35,
  pre_workout_ml_2h: 500,
  pre_workout_ml_30min: 250,
  intra_ml_per_15min: 200,
  post_ml_per_kg_lost: 1500,
  sodium_mg_per_L: 600,
  potassium_mg_per_L: 100,
  urine_color_target: "1-3",
};

export function HydrationProtocolForm({ value, onChange }: AthleteFormProps) {
  const v = value.hydration_protocol ?? DEFAULTS;
  const set = (patch: Partial<HydrationProtocol>) =>
    onChange({ ...value, hydration_protocol: { ...v, ...patch } });

  return (
    <div className="space-y-3">
      <FieldGrid>
        <NumberField
          label="Baseline"
          suffix="ml/kg/día"
          value={v.baseline_ml_per_kg}
          onChange={(x) => set({ baseline_ml_per_kg: x })}
        />
        <NumberField
          label="Pre-entreno 2h"
          suffix="ml"
          value={v.pre_workout_ml_2h}
          onChange={(x) => set({ pre_workout_ml_2h: x })}
        />
        <NumberField
          label="Pre-inmediato 30min"
          suffix="ml"
          value={v.pre_workout_ml_30min}
          onChange={(x) => set({ pre_workout_ml_30min: x })}
        />
        <NumberField
          label="Intra cada 15min"
          suffix="ml"
          value={v.intra_ml_per_15min}
          onChange={(x) => set({ intra_ml_per_15min: x })}
        />
        <NumberField
          label="Post por kg perdido"
          suffix="ml"
          value={v.post_ml_per_kg_lost}
          onChange={(x) => set({ post_ml_per_kg_lost: x })}
        />
        <NumberField
          label="Sodio"
          suffix="mg/L"
          value={v.sodium_mg_per_L}
          onChange={(x) => set({ sodium_mg_per_L: x })}
        />
        <NumberField
          label="Potasio"
          suffix="mg/L"
          value={v.potassium_mg_per_L}
          onChange={(x) => set({ potassium_mg_per_L: x })}
        />
        <TextField
          label="Color orina objetivo (1-8)"
          value={v.urine_color_target}
          onChange={(x) => set({ urine_color_target: x })}
        />
      </FieldGrid>
      <Citation>Basado en estándares ACSM e ISSN.</Citation>
    </div>
  );
}
