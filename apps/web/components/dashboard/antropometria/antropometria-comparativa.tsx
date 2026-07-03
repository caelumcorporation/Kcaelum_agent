// Tabla comparativa antropométrica entre fechas (estilo Almendra): filas de
// índices/masas, columnas de las últimas 5 mediciones (antigua → reciente) con
// badge ▲/▼/● vs la columna anterior. El color del badge NO depende de la
// dirección numérica sino de la DESEABILIDAD clínica del cambio
// (p. ej. una caída de masa magra se ve en rojo). La fuente de verdad de la
// deseabilidad es `INDICATOR_META`. SVG/markup nativo.

import type { AnthroPoint } from "@/lib/anthropometry/history";
import {
  INDICATOR_META,
  arrowState,
  type IndicatorKey,
} from "@/lib/anthropometry/indicator-meta";
import { IndicatorPopup } from "@/components/dashboard/antropometria/indicator-popup";

type RowDef = {
  label: string;
  // Clave en INDICATOR_META que define la deseabilidad clínica (higherIsBetter).
  indicator: IndicatorKey;
  unit?: string;
  decimals: number;
  get: (p: AnthroPoint) => number | null;
};

const pct = (part: number | null, whole: number | null): number | null =>
  part != null && whole != null && whole > 0 ? (part / whole) * 100 : null;

const ROWS: RowDef[] = [
  { label: "Agua corporal total", indicator: "body_water_total_kg", unit: "kg", decimals: 1, get: (p) => p.bodyWaterKg },
  { label: "IMC", indicator: "bmi", decimals: 1, get: (p) => p.bmi },
  { label: "ICA (cintura/talla)", indicator: "ica", decimals: 2, get: (p) => p.ica },
  { label: "ICC (cintura/cadera)", indicator: "icc", decimals: 2, get: (p) => p.icc },
  { label: "Masa grasa", indicator: "fat_mass_kg", unit: "kg", decimals: 1, get: (p) => p.fatMassKg },
  { label: "Masa residual", indicator: "residual_mass_kg", unit: "kg", decimals: 1, get: (p) => p.residualMassKg },
  { label: "Masa libre de grasa", indicator: "fat_free_mass_kg", unit: "kg", decimals: 1, get: (p) => p.fatFreeMassKg },
  { label: "Masa magra", indicator: "lean_body_mass_kg", unit: "kg", decimals: 1, get: (p) => p.leanBodyMassKg },
  { label: "% grasa", indicator: "body_fat_percent", unit: "%", decimals: 1, get: (p) => p.bodyFatPct },
  { label: "% masa residual", indicator: "residual_mass_pct", unit: "%", decimals: 1, get: (p) => p.residualMassPct },
  { label: "% masa libre de grasa", indicator: "fat_free_mass_pct", unit: "%", decimals: 1, get: (p) => pct(p.fatFreeMassKg, p.weightKg) },
  { label: "% masa magra", indicator: "lean_body_mass_pct", unit: "%", decimals: 1, get: (p) => pct(p.leanBodyMassKg, p.weightKg) },
  { label: "% agua corporal", indicator: "body_water_pct", unit: "%", decimals: 1, get: (p) => p.bodyWaterPct },
  { label: "Peso ideal", indicator: "ideal_weight_kg", unit: "kg", decimals: 1, get: (p) => p.idealWeightKg },
  { label: "Peso corregido", indicator: "corrected_weight_kg", unit: "kg", decimals: 1, get: (p) => p.correctedWeightKg },
];

function fmtCol(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

// Clase de color del badge según la DESEABILIDAD clínica del cambio.
//   good → var(--ok) (verde) · bad → var(--err) (rojo) · neutral → gris.
function arrowColor(delta: number, higherIsBetter: boolean | null): string {
  switch (arrowState(delta, higherIsBetter)) {
    case "good":
      return "text-accent";
    case "bad":
      return "text-destructive";
    default:
      return "text-ink-faint";
  }
}

// Glyph direccional: ▲ sube · ▼ baja · ● sin cambio. El color lo decide
// arrowColor (deseabilidad), no la dirección.
function arrowGlyph(delta: number): string {
  if (delta > 0) return "▲";
  if (delta < 0) return "▼";
  return "●";
}

export function AntropometriaComparativa({
  points,
  professionalName,
  sex,
}: {
  points: AnthroPoint[];
  professionalName: string;
  /** Sexo del paciente para el rango de referencia de los tooltips. */
  sex?: "M" | "F" | null;
}) {
  // Últimas 5 mediciones, antigua → reciente.
  const cols = points.slice(-5);

  // Medidas base del row más reciente, para la mini-tabla "medidas usadas" de
  // los tooltips de fórmula. Solo las que expone AnthroPoint hoy.
  const latest = cols[cols.length - 1];
  const baseValues = latest
    ? {
        weight_kg: latest.weightKg,
        height_cm: latest.heightCm,
        body_fat_percent: latest.bodyFatPct,
        ideal_weight_kg: latest.idealWeightKg,
      }
    : undefined;

  if (cols.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold text-ink">Comparativa de medidas</h3>
        <p className="mt-3 text-sm text-ink-muted">
          Aún no hay mediciones para comparar.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="text-sm font-semibold text-ink">Comparativa de medidas</h3>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        Últimas {cols.length} mediciones · flecha vs. columna anterior
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="sticky top-0 z-[5] bg-surface py-2 pr-3 text-left font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                Indicador
              </th>
              {cols.map((c, i) => (
                <th
                  key={c.id + i}
                  className="sticky top-0 z-[5] bg-surface px-2 py-2 text-right font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted"
                >
                  {fmtCol(c.measuredAt)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const { higherIsBetter } = INDICATOR_META[row.indicator];
              return (
                <tr key={row.label} className="border-b border-border/60">
                  <td className="py-2 pr-3 text-left text-ink-muted">
                    <IndicatorPopup
                      indicatorKey={row.indicator}
                      sex={sex}
                      baseValues={baseValues}
                    >
                      {row.label}
                    </IndicatorPopup>
                    {row.unit ? (
                      <span className="ml-1 font-mono text-[10px] text-ink-faint">
                        {row.unit}
                      </span>
                    ) : null}
                  </td>
                  {cols.map((c, i) => {
                    const v = row.get(c);
                    const prev = i > 0 ? row.get(cols[i - 1]!) : null;
                    const delta = v != null && prev != null ? v - prev : null;
                    return (
                      <td
                        key={c.id + i}
                        className="px-2 py-2 text-right font-mono tabular-nums text-ink"
                      >
                        {v != null ? v.toFixed(row.decimals) : "—"}
                        {delta != null ? (
                          <span
                            className={
                              "ml-1 text-[10px] " +
                              arrowColor(delta, higherIsBetter)
                            }
                          >
                            {arrowGlyph(delta)}
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-right font-mono text-[10px] text-ink-faint">
        {professionalName}
      </p>
    </div>
  );
}
