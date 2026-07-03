"use client";

import type { RecoveryIndicators } from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { type AthleteFormProps, NumberField } from "./_shared";

const DEFAULTS: RecoveryIndicators = {
  rpe_tracking: false,
  sleep_hours_target: 8,
  hrv_tracking: false,
  wellness_questionnaire: false,
  weekly_check_in_day: "lunes",
};

const DAYS = [
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
  "domingo",
];

export function RecoveryIndicatorsForm({ value, onChange }: AthleteFormProps) {
  const v = value.recovery_indicators ?? DEFAULTS;
  const set = (patch: Partial<RecoveryIndicators>) =>
    onChange({ ...value, recovery_indicators: { ...v, ...patch } });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Toggle
          label="Seguimiento de RPE"
          checked={v.rpe_tracking}
          onChange={(c) => set({ rpe_tracking: c })}
        />
        <Toggle
          label="Seguimiento de HRV"
          checked={v.hrv_tracking}
          onChange={(c) => set({ hrv_tracking: c })}
        />
        <Toggle
          label="Cuestionario de bienestar"
          checked={v.wellness_questionnaire}
          onChange={(c) => set({ wellness_questionnaire: c })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="Sueño objetivo"
          suffix="h"
          step="0.5"
          value={v.sleep_hours_target}
          onChange={(x) => set({ sleep_hours_target: x })}
        />
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Día de check-in</Label>
          <Select
            value={v.weekly_check_in_day ?? "lunes"}
            onChange={(e) => set({ weekly_check_in_day: e.target.value })}
            className="h-9 text-sm capitalize"
          >
            {DAYS.map((d) => (
              <option key={d} value={d} className="capitalize">
                {d}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (c: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-foreground">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-border text-primary"
      />
      {label}
    </label>
  );
}
