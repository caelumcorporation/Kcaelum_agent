"use client";

import type {
  CarbCycling,
  CarbCyclingStrategy,
} from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type AthleteFormProps, NumberField } from "./_shared";

const DAYS: { key: string; label: string }[] = [
  { key: "lun", label: "L" },
  { key: "mar", label: "M" },
  { key: "mie", label: "M" },
  { key: "jue", label: "J" },
  { key: "vie", label: "V" },
  { key: "sab", label: "S" },
  { key: "dom", label: "D" },
];

const STRATEGIES: { value: CarbCyclingStrategy; label: string }[] = [
  { value: "linear", label: "Lineal" },
  { value: "targeted", label: "Targeted" },
  { value: "undulating", label: "Ondulante" },
  { value: "block", label: "Por bloques" },
];

const DEFAULTS: CarbCycling = {
  strategy: "targeted",
  cho_high_g: null,
  cho_medium_g: null,
  cho_low_g: null,
  days_per_strategy: {
    lun: "high",
    mar: "low",
    mie: "medium",
    jue: "high",
    vie: "low",
    sab: "medium",
    dom: "low",
  },
  cho_speed_distribution: {
    fast_g_per_day: null,
    medium_g_per_day: null,
    slow_g_per_day: null,
    by_timing: {
      pre_workout: "fast",
      post_workout: "fast",
      main_meals: "medium",
      pre_sleep: "slow",
    },
  },
  individual_tolerance_notes: null,
};

export function CarbCyclingForm({ value, onChange }: AthleteFormProps) {
  const v = value.carb_cycling ?? DEFAULTS;
  const set = (patch: Partial<CarbCycling>) =>
    onChange({ ...value, carb_cycling: { ...v, ...patch } });

  function setDay(day: string, level: string) {
    set({ days_per_strategy: { ...v.days_per_strategy, [day]: level } });
  }
  function setSpeed(patch: Partial<CarbCycling["cho_speed_distribution"]>) {
    set({
      cho_speed_distribution: { ...v.cho_speed_distribution, ...patch },
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Estrategia</Label>
        <div className="flex flex-wrap gap-2">
          {STRATEGIES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => set({ strategy: s.value })}
              className={
                "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
                (v.strategy === s.value
                  ? "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground")
              }
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <NumberField
          label="CHO alto"
          suffix="g"
          value={v.cho_high_g}
          onChange={(x) => set({ cho_high_g: x })}
        />
        <NumberField
          label="CHO medio"
          suffix="g"
          value={v.cho_medium_g}
          onChange={(x) => set({ cho_medium_g: x })}
        />
        <NumberField
          label="CHO bajo"
          suffix="g"
          value={v.cho_low_g}
          onChange={(x) => set({ cho_low_g: x })}
        />
      </div>

      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Asignación por día</Label>
        <div className="flex gap-1">
          {DAYS.map((d) => (
            <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-muted-foreground">{d.label}</span>
              <Select
                value={v.days_per_strategy[d.key] ?? "medium"}
                onChange={(e) => setDay(d.key, e.target.value)}
                className="h-8 px-1 text-[11px]"
              >
                <option value="high">Alto</option>
                <option value="medium">Medio</option>
                <option value="low">Bajo</option>
              </Select>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 rounded-md border border-border p-3">
        <p className="text-xs font-semibold text-foreground">
          Velocidad de absorción
        </p>
        <div className="grid grid-cols-3 gap-3">
          <NumberField
            label="Rápidos"
            suffix="g/día"
            value={v.cho_speed_distribution.fast_g_per_day}
            onChange={(x) => setSpeed({ fast_g_per_day: x })}
            hint="Frutas maduras, glucosa, dextrosa, maltodextrina — pre/intra/post."
          />
          <NumberField
            label="Medios"
            suffix="g/día"
            value={v.cho_speed_distribution.medium_g_per_day}
            onChange={(x) => setSpeed({ medium_g_per_day: x })}
            hint="Avena, papa, arroz blanco — comidas principales."
          />
          <NumberField
            label="Lentos"
            suffix="g/día"
            value={v.cho_speed_distribution.slow_g_per_day}
            onChange={(x) => setSpeed({ slow_g_per_day: x })}
            hint="Lentejas, quinua, batata, oats steel-cut — pre-sueño."
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          Tolerancia individual
        </Label>
        <Textarea
          rows={2}
          value={v.individual_tolerance_notes ?? ""}
          onChange={(e) =>
            set({ individual_tolerance_notes: e.target.value || null })
          }
          placeholder="Ej. tolera mal lácteos en pre-entreno, buena respuesta a dextrosa intra…"
          className="text-sm"
        />
      </div>
    </div>
  );
}
