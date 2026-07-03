"use client";

import type { SodiumProtocol } from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  type AthleteFormProps,
  FieldGrid,
  NumberField,
} from "./_shared";

const DEFAULTS: SodiumProtocol = {
  baseline_mg_per_day: 3000,
  loading_g_per_day: null,
  loading_days_pre_comp: null,
  depleting_g_per_day: null,
  depleting_days_pre_cut: null,
  monitoring_notes: null,
};

// Umbrales de alerta clínica (orientativos).
const LOADING_WARN_G = 10;
const DEPLETING_WARN_DAYS = 7;

export function SodiumProtocolForm({ value, onChange }: AthleteFormProps) {
  const v = value.sodium_protocol ?? DEFAULTS;
  const set = (patch: Partial<SodiumProtocol>) =>
    onChange({ ...value, sodium_protocol: { ...v, ...patch } });

  const loadingHigh = (v.loading_g_per_day ?? 0) > LOADING_WARN_G;
  const depletingLong = (v.depleting_days_pre_cut ?? 0) > DEPLETING_WARN_DAYS;

  return (
    <div className="space-y-3">
      <FieldGrid>
        <NumberField
          label="Baseline"
          suffix="mg/día"
          value={v.baseline_mg_per_day}
          onChange={(x) => set({ baseline_mg_per_day: x })}
        />
        <NumberField
          label="Carga"
          suffix="g/día"
          step="0.5"
          value={v.loading_g_per_day}
          onChange={(x) => set({ loading_g_per_day: x })}
        />
        <NumberField
          label="Días carga pre-comp"
          value={v.loading_days_pre_comp}
          onChange={(x) => set({ loading_days_pre_comp: x })}
        />
        <NumberField
          label="Depleción"
          suffix="g/día"
          step="0.5"
          value={v.depleting_g_per_day}
          onChange={(x) => set({ depleting_g_per_day: x })}
        />
        <NumberField
          label="Días depleción pre-cut"
          value={v.depleting_days_pre_cut}
          onChange={(x) => set({ depleting_days_pre_cut: x })}
        />
      </FieldGrid>

      {(loadingHigh || depletingLong) && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          ⚠ Valores fuera del rango habitual. La manipulación agresiva de sodio
          peri-competencia requiere monitoreo clínico.
        </p>
      )}

      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          Notas de monitoreo
        </Label>
        <Textarea
          rows={2}
          value={v.monitoring_notes ?? ""}
          onChange={(e) => set({ monitoring_notes: e.target.value || null })}
          placeholder="Frecuencia de control, signos a vigilar…"
          className="text-sm"
        />
      </div>
    </div>
  );
}
