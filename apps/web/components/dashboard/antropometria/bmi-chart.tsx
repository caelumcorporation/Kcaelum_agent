// Gráfico de clasificación del IMC estilo Almendra: plano peso (X) × talla (Y)
// con zonas coloreadas por banda OMS y el punto del paciente marcado con cruz.
// SVG nativo (sin Recharts): las fronteras entre bandas son curvas
// peso = IMC × talla², por eso cada zona se dibuja como un polígono que recorre
// el eje de talla. Paleta v8 (cream + verde botánico) con tintes por banda.

import { bmi as bmiOf, bmiClass, BMI_CLASS_LABEL } from "@/lib/anthropometry/calculations";
import { bmiTone, TONE_COLOR } from "@/lib/health/semantic";

type Props = {
  weightKg: number | null;
  heightCm: number | null;
};

// Rango de ejes (igual que Almendra).
const W_MIN = 40;
const W_MAX = 150;
const H_MIN = 1.4; // m
const H_MAX = 2.2; // m

// Bandas OMS: [imcLo, imcHi, color]. Infinity = hasta el borde derecho.
const BANDS: Array<{ lo: number; hi: number; color: string; label: string }> = [
  { lo: 0, hi: 18.5, color: "#3B82F6", label: "Insuf." },
  { lo: 18.5, hi: 25, color: "#22A06B", label: "Normal" },
  { lo: 25, hi: 30, color: "#E8B824", label: "Sobrepeso" },
  { lo: 30, hi: 35, color: "#E8933A", label: "Obes. I" },
  { lo: 35, hi: 40, color: "#DD6A33", label: "Obes. II" },
  { lo: 40, hi: Infinity, color: "#CF3D33", label: "Obes. III" },
];

const VB_W = 480;
const VB_H = 360;
const PAD_L = 44;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 36;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

const xOf = (w: number) =>
  PAD_L + ((clamp(w, W_MIN, W_MAX) - W_MIN) / (W_MAX - W_MIN)) * PLOT_W;
const yOf = (hM: number) =>
  PAD_T + ((H_MAX - clamp(hM, H_MIN, H_MAX)) / (H_MAX - H_MIN)) * PLOT_H;

// Polígono de una banda: recorre la talla de H_MIN→H_MAX por el borde izquierdo
// (peso = lo·h²) y vuelve H_MAX→H_MIN por el borde derecho (peso = hi·h²).
function bandPolygon(lo: number, hi: number): string {
  const steps = 24;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const hM = H_MIN + ((H_MAX - H_MIN) * i) / steps;
    const wLo = lo === 0 ? W_MIN : lo * hM * hM;
    const wHi = hi === Infinity ? W_MAX : hi * hM * hM;
    left.push(`${xOf(wLo).toFixed(1)},${yOf(hM).toFixed(1)}`);
    right.push(`${xOf(wHi).toFixed(1)},${yOf(hM).toFixed(1)}`);
  }
  right.reverse();
  return [...left, ...right].join(" ");
}

export function BmiChart({ weightKg, heightCm }: Props) {
  const heightM = heightCm != null && heightCm > 0 ? heightCm / 100 : null;
  const value =
    weightKg != null && heightCm != null && heightCm > 0
      ? bmiOf(weightKg, heightCm)
      : null;
  const klass = value != null ? bmiClass(value) : null;

  const xTicks = [40, 60, 80, 100, 120, 140];
  const yTicks = [1.5, 1.7, 1.9, 2.1];

  // Grilla guía para leer las coordenadas peso/talla del punto: verticales
  // cada 10 kg y horizontales cada 0.05 m. Se dibuja sobre las bandas pero bajo
  // el marcador del paciente, sutil (dasheada, semitransparente) para no competir.
  const gridX: number[] = [];
  for (let w = W_MIN; w <= W_MAX; w += 10) gridX.push(w);
  const gridY: number[] = [];
  for (let h = H_MIN; h <= H_MAX + 1e-9; h += 0.05)
    gridY.push(Math.round(h * 100) / 100);

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="text-sm font-semibold text-ink">
        Clasificación del Índice de Masa Corporal (IMC):{" "}
        {klass && value != null ? (
          <span
            className="font-bold"
            style={{ color: TONE_COLOR[bmiTone(klass)] }}
          >
            {BMI_CLASS_LABEL[klass]} ({value.toFixed(1)})
          </span>
        ) : (
          <span className="text-ink-muted">sin datos suficientes</span>
        )}
      </h3>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        Peso (kg) × Talla (m)
      </p>

      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="mt-3 w-full"
        role="img"
        aria-label="Gráfico de clasificación del IMC"
      >
        {/* Zonas */}
        {BANDS.map((b) => (
          <polygon
            key={b.label}
            points={bandPolygon(b.lo, b.hi)}
            fill={b.color}
            fillOpacity={0.92}
          />
        ))}

        {/* Grilla guía (sobre las bandas, bajo el marcador del paciente) */}
        <g
          stroke="var(--border)"
          strokeWidth={0.5}
          strokeDasharray="2,2"
          opacity={0.5}
        >
          {gridX.map((w) => (
            <line
              key={`gx-${w}`}
              x1={xOf(w)}
              y1={PAD_T}
              x2={xOf(w)}
              y2={PAD_T + PLOT_H}
            />
          ))}
          {gridY.map((h) => (
            <line
              key={`gy-${h}`}
              x1={PAD_L}
              y1={yOf(h)}
              x2={PAD_L + PLOT_W}
              y2={yOf(h)}
            />
          ))}
        </g>

        {/* Ejes */}
        <line
          x1={PAD_L}
          y1={PAD_T}
          x2={PAD_L}
          y2={PAD_T + PLOT_H}
          stroke="#0002"
        />
        <line
          x1={PAD_L}
          y1={PAD_T + PLOT_H}
          x2={PAD_L + PLOT_W}
          y2={PAD_T + PLOT_H}
          stroke="#0002"
        />

        {/* Ticks X */}
        {xTicks.map((w) => (
          <text
            key={w}
            x={xOf(w)}
            y={PAD_T + PLOT_H + 16}
            textAnchor="middle"
            className="fill-ink-faint"
            fontSize="9"
            fontFamily="monospace"
          >
            {w}
          </text>
        ))}
        {/* Ticks Y */}
        {yTicks.map((h) => (
          <text
            key={h}
            x={PAD_L - 6}
            y={yOf(h) + 3}
            textAnchor="end"
            className="fill-ink-faint"
            fontSize="9"
            fontFamily="monospace"
          >
            {h.toFixed(1)}
          </text>
        ))}

        {/* Punto del paciente */}
        {weightKg != null && heightM != null ? (
          <g>
            <line
              x1={xOf(weightKg) - 7}
              y1={yOf(heightM)}
              x2={xOf(weightKg) + 7}
              y2={yOf(heightM)}
              stroke="#111"
              strokeWidth={2}
            />
            <line
              x1={xOf(weightKg)}
              y1={yOf(heightM) - 7}
              x2={xOf(weightKg)}
              y2={yOf(heightM) + 7}
              stroke="#111"
              strokeWidth={2}
            />
            {value != null ? (
              <text
                x={xOf(weightKg) + 10}
                y={yOf(heightM) - 8}
                className="fill-ink"
                fontSize="11"
                fontWeight="700"
              >
                IMC {value.toFixed(1)}
              </text>
            ) : null}
          </g>
        ) : null}
      </svg>

      {/* Leyenda */}
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
        {BANDS.map((b) => (
          <span
            key={b.label}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] text-ink-muted"
          >
            <span
              className="inline-block size-2.5 rounded-[3px]"
              style={{ background: b.color }}
            />
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}
