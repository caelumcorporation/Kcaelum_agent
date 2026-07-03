"use client";

import { useMemo, useState } from "react";

import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

import {
  ALL_NUMERIC_FIELDS,
  FIELD_LABELS,
  formatDate,
  formatValue,
  num,
  unitOf,
  type MeasurementNumericKey,
} from "./shared";

// Una medición tal como llega del server, con solo los campos que compara.
type CompareRow = {
  id: string;
  measured_at: string;
} & Partial<Record<MeasurementNumericKey, number | null>>;

// Campos comparados (subconjunto relevante de ALL_NUMERIC_FIELDS, en orden).
// Para deltas, "menos" suele ser mejor en grasa/perímetros y "más" en músculo.
// Marcamos si un descenso es positivo (verde) para colorear el delta.
const LOWER_IS_BETTER: ReadonlySet<MeasurementNumericKey> = new Set([
  "weight_kg",
  "body_fat_percent",
  "neck_cm",
  "chest_cm",
  "waist_cm",
  "hip_cm",
  "arm_cm",
  "forearm_cm",
  "thigh_cm",
  "calf_cm",
  "triceps_skinfold_mm",
  "subscapular_skinfold_mm",
  "biceps_skinfold_mm",
  "suprailiac_skinfold_mm",
  "supraspinal_skinfold_mm",
  "abdominal_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
  "axilar_medial_skinfold_mm",
  "muslo_medial_skinfold_mm",
  "torax_skinfold_mm",
]);
// muscle_mass_kg, biceps_flexed_cm, diámetros: subir es lo deseable o neutro.

export function MeasurementCompare({ rows }: { rows: CompareRow[] }) {
  // rows llegan ordenadas desc (más reciente primero). Por defecto comparamos
  // la más antigua (base) contra la más reciente (actual).
  const [baseId, setBaseId] = useState<string>(
    () => rows[rows.length - 1]?.id ?? "",
  );
  const [currentId, setCurrentId] = useState<string>(() => rows[0]?.id ?? "");

  const base = useMemo(
    () => rows.find((r) => r.id === baseId) ?? null,
    [rows, baseId],
  );
  const current = useMemo(
    () => rows.find((r) => r.id === currentId) ?? null,
    [rows, currentId],
  );

  const deltas = useMemo(() => {
    if (!base || !current || base.id === current.id) return [];
    return ALL_NUMERIC_FIELDS.flatMap((key) => {
      const from = num(base[key]);
      const to = num(current[key]);
      if (from == null || to == null) return [];
      const delta = Math.round((to - from) * 10) / 10;
      return [{ key, from, to, delta }];
    });
  }, [base, current]);

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
        Comparar mediciones
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Elige dos fechas para ver el cambio. En verde una mejora, en rojo un
        retroceso.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="compare-base">Medición base</Label>
          <Select
            id="compare-base"
            value={baseId}
            onChange={(e) => setBaseId(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {formatDate(r.measured_at)}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="compare-current">Medición a comparar</Label>
          <Select
            id="compare-current"
            value={currentId}
            onChange={(e) => setCurrentId(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {formatDate(r.measured_at)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {base && current && base.id === current.id && (
        <p className="mt-4 text-sm text-ink-muted">
          Selecciona dos fechas distintas para comparar.
        </p>
      )}

      {deltas.length === 0 && base && current && base.id !== current.id && (
        <p className="mt-4 text-sm text-ink-muted">
          Las dos mediciones no comparten campos con valores en común.
        </p>
      )}

      {deltas.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-soft text-left text-xs uppercase tracking-wide text-ink-faint">
                <th className="px-3 py-2 font-medium">Medida</th>
                <th className="px-3 py-2 text-right font-medium">Base</th>
                <th className="px-3 py-2 text-right font-medium">Actual</th>
                <th className="px-3 py-2 text-right font-medium">Cambio</th>
              </tr>
            </thead>
            <tbody>
              {deltas.map(({ key, from, to, delta }) => {
                const unit = unitOf(key);
                const improved = LOWER_IS_BETTER.has(key)
                  ? delta < 0
                  : delta > 0;
                const worsened = LOWER_IS_BETTER.has(key)
                  ? delta > 0
                  : delta < 0;
                const colorClass =
                  delta === 0
                    ? "text-ink-muted"
                    : improved
                      ? "text-accent"
                      : worsened
                        ? "text-destructive"
                        : "text-ink-muted";
                return (
                  <tr
                    key={key}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="px-3 py-2 text-ink">{FIELD_LABELS[key]}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-muted">
                      {formatValue(from, unit)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-ink">
                      {formatValue(to, unit)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-mono font-medium ${colorClass}`}
                    >
                      {delta > 0 ? "+" : ""}
                      {delta.toFixed(1)}
                      {unit === "%" ? "%" : ` ${unit}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
