"use client";

import type { BodyCompositionTargets } from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type AthleteFormProps, FieldGrid, NumberField } from "./_shared";

const EMPTY: BodyCompositionTargets = {
  body_fat_pct_target: null,
  lean_mass_kg_target: null,
  waist_cm_target: null,
  sport_specific_notes: null,
};

// Presets de % grasa objetivo por deporte (referenciales).
const PRESETS: { value: string; label: string; bf: number; note: string }[] = [
  { value: "", label: "Sin preset", bf: 0, note: "" },
  { value: "futbol_h", label: "Fútbol (H)", bf: 10, note: "Rango 7–12%." },
  { value: "futbol_m", label: "Fútbol (M)", bf: 17, note: "Rango 14–20%." },
  {
    value: "fisico_h",
    label: "Fisicoculturismo on-season (H)",
    bf: 6,
    note: "Rango 5–8%.",
  },
  {
    value: "fisico_m",
    label: "Fisicoculturismo on-season (M)",
    bf: 14,
    note: "Rango 12–16%.",
  },
  { value: "endurance_h", label: "Endurance (H)", bf: 9, note: "Rango 6–12%." },
  { value: "endurance_m", label: "Endurance (M)", bf: 15, note: "Rango 12–18%." },
];

export function BodyCompositionTargetsForm({ value, onChange }: AthleteFormProps) {
  const v = value.body_composition_targets ?? EMPTY;
  const set = (patch: Partial<BodyCompositionTargets>) =>
    onChange({ ...value, body_composition_targets: { ...v, ...patch } });

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Preset por deporte</Label>
        <Select
          defaultValue=""
          onChange={(e) => {
            const p = PRESETS.find((x) => x.value === e.target.value);
            if (p && p.value) {
              set({
                body_fat_pct_target: p.bf,
                sport_specific_notes: p.note,
              });
            }
          }}
          className="h-9 text-sm"
        >
          {PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>
      <FieldGrid>
        <NumberField
          label="% grasa objetivo"
          suffix="%"
          step="0.1"
          max="60"
          value={v.body_fat_pct_target}
          onChange={(x) => set({ body_fat_pct_target: x })}
        />
        <NumberField
          label="Masa magra objetivo"
          suffix="kg"
          step="0.1"
          value={v.lean_mass_kg_target}
          onChange={(x) => set({ lean_mass_kg_target: x })}
        />
        <NumberField
          label="Cintura objetivo"
          suffix="cm"
          step="0.1"
          value={v.waist_cm_target}
          onChange={(x) => set({ waist_cm_target: x })}
        />
      </FieldGrid>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          Notas específicas del deporte
        </Label>
        <Textarea
          rows={2}
          value={v.sport_specific_notes ?? ""}
          onChange={(e) => set({ sport_specific_notes: e.target.value || null })}
          className="text-sm"
        />
      </div>
    </div>
  );
}
