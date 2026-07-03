"use client";

import { useState } from "react";

import type { WaterCut, WaterCutPhase } from "@/lib/plans/athlete-types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type AthleteFormProps, NumberField } from "./_shared";

const EMPTY: WaterCut = {
  target_pct_body_mass: 3,
  protocol_days: 5,
  phases: [],
  rehydration_protocol: {
    ors_sodium_mmol_per_L: 60,
    carbs_g_per_kg_in_first_4h: 1.5,
    target_l_per_h: 1,
  },
  disclaimer_accepted: false,
  supervision_md_id: null,
};

// Genera fases linealmente decrecientes según target y días.
function autoPhases(days: number): WaterCutPhase[] {
  const n = Math.max(1, Math.min(days, 10));
  const phases: WaterCutPhase[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1); // 0 → 1 hacia el weigh-in
    phases.push({
      day: i + 1,
      water_ml: Math.round((4000 - t * 3500) / 100) * 100,
      sodium_mg: Math.round((3000 - t * 2800) / 100) * 100,
      carbs_g: Math.round(200 - t * 120),
    });
  }
  return phases;
}

export function WaterCutForm({ value, onChange }: AthleteFormProps) {
  const v = value.water_cut ?? EMPTY;
  const [allowExtreme, setAllowExtreme] = useState(
    (v.target_pct_body_mass ?? 0) > 5,
  );
  const set = (patch: Partial<WaterCut>) =>
    onChange({ ...value, water_cut: { ...v, ...patch } });

  const accepted = v.disclaimer_accepted === true;
  const target = v.target_pct_body_mass ?? 0;
  const extreme = target > 5;

  return (
    <div className="space-y-4">
      {/* Disclaimer obligatorio */}
      <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900">
        <p>
          El corte de agua &gt;3–5% de la masa corporal requiere{" "}
          <strong>supervisión médica activa</strong>. Los riesgos incluyen
          alteración renal, cardíaca y cognitiva. Esta herramienta es un
          asistente de planificación, no reemplaza el criterio clínico. ISSN
          Position Stand 2025 (
          <a
            href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11894756/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            referencia
          </a>
          ).
        </p>
        <label className="flex items-start gap-2 font-medium">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => set({ disclaimer_accepted: e.target.checked })}
            className="mt-0.5 size-4 rounded border-amber-400"
          />
          Acepto los riesgos y declaro supervisión médica activa.
        </label>
      </div>

      <fieldset
        disabled={!accepted}
        className={accepted ? "space-y-4" : "space-y-4 opacity-50"}
      >
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Target a cortar: {target}% de masa corporal
          </Label>
          <input
            type="range"
            min="1"
            max={allowExtreme ? "8" : "5"}
            step="0.5"
            value={target}
            onChange={(e) =>
              set({ target_pct_body_mass: Number(e.target.value) })
            }
            className="w-full"
          />
          {extreme && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1 text-[11px] text-destructive">
              ⚠ Corte &gt;5% de alto riesgo. Solo bajo supervisión médica
              estricta.
            </p>
          )}
          <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <input
              type="checkbox"
              checked={allowExtreme}
              onChange={(e) => {
                setAllowExtreme(e.target.checked);
                if (!e.target.checked && target > 5)
                  set({ target_pct_body_mass: 5 });
              }}
              className="size-3.5 rounded border-border"
            />
            Permitir cortes &gt;5% (requiere confirmación)
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Días de protocolo"
            value={v.protocol_days}
            onChange={(x) => set({ protocol_days: x })}
          />
          <div className="flex items-end">
            <button
              type="button"
              onClick={() =>
                set({ phases: autoPhases(v.protocol_days ?? 5) })
              }
              className="rounded-md bg-secondary px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary/80"
            >
              Generar fases
            </button>
          </div>
        </div>

        {v.phases.length > 0 && (
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Fases (editable)</Label>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="px-1 py-1 text-left font-medium">Día</th>
                    <th className="px-1 py-1 text-left font-medium">Agua ml</th>
                    <th className="px-1 py-1 text-left font-medium">Sodio mg</th>
                    <th className="px-1 py-1 text-left font-medium">CHO g</th>
                  </tr>
                </thead>
                <tbody>
                  {v.phases.map((p, idx) => (
                    <tr key={idx}>
                      <td className="px-1 py-0.5">{p.day}</td>
                      {(["water_ml", "sodium_mg", "carbs_g"] as const).map(
                        (field) => (
                          <td key={field} className="px-1 py-0.5">
                            <Input
                              type="number"
                              value={p[field]}
                              onChange={(e) => {
                                const next = [...v.phases];
                                next[idx] = {
                                  ...p,
                                  [field]: Number(e.target.value) || 0,
                                };
                                set({ phases: next });
                              }}
                              className="h-8 text-xs"
                            />
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="space-y-2 rounded-md border border-border p-3">
          <p className="text-xs font-semibold text-foreground">
            Rehidratación post weigh-in
          </p>
          <div className="grid grid-cols-3 gap-3">
            <NumberField
              label="ORS sodio"
              suffix="mmol/L"
              value={v.rehydration_protocol.ors_sodium_mmol_per_L}
              onChange={(x) =>
                set({
                  rehydration_protocol: {
                    ...v.rehydration_protocol,
                    ors_sodium_mmol_per_L: x,
                  },
                })
              }
            />
            <NumberField
              label="CHO primeras 4h"
              suffix="g/kg"
              step="0.1"
              value={v.rehydration_protocol.carbs_g_per_kg_in_first_4h}
              onChange={(x) =>
                set({
                  rehydration_protocol: {
                    ...v.rehydration_protocol,
                    carbs_g_per_kg_in_first_4h: x,
                  },
                })
              }
            />
            <NumberField
              label="Objetivo"
              suffix="L/h"
              step="0.1"
              value={v.rehydration_protocol.target_l_per_h}
              onChange={(x) =>
                set({
                  rehydration_protocol: {
                    ...v.rehydration_protocol,
                    target_l_per_h: x,
                  },
                })
              }
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Identificador del médico supervisor
          </Label>
          <Input
            value={v.supervision_md_id ?? ""}
            onChange={(e) => set({ supervision_md_id: e.target.value || null })}
            placeholder="Nombre / CMP del médico"
            className="h-9 text-sm"
          />
        </div>
      </fieldset>
    </div>
  );
}
