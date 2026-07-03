"use client";

// Evolución del peso en el tiempo (estilo Almendra): área con gradiente azul,
// selector de rango y tooltip al hover. Footer con máximo, mínimo, variación
// total (Δkg y Δ%) y último valor del rango. SVG nativo.

import { useMemo, useState } from "react";

export type WeightPoint = { at: string; weight: number };

type RangeKey = "1m" | "3m" | "6m" | "12m" | "all";
const RANGES: Array<{ key: RangeKey; label: string; months: number | null }> = [
  { key: "1m", label: "1M", months: 1 },
  { key: "3m", label: "3M", months: 3 },
  { key: "6m", label: "6M", months: 6 },
  { key: "12m", label: "12M", months: 12 },
  { key: "all", label: "Todo", months: null },
];

const VB_W = 560;
const VB_H = 200;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 24;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

export function WeightEvolutionChart({ data }: { data: WeightPoint[] }) {
  const [range, setRange] = useState<RangeKey>("6m");
  const [hover, setHover] = useState<number | null>(null);

  const sorted = useMemo(
    () =>
      [...data]
        .filter((d) => Number.isFinite(d.weight))
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
    [data],
  );

  const filtered = useMemo(() => {
    const months = RANGES.find((r) => r.key === range)?.months ?? null;
    if (months == null || sorted.length === 0) return sorted;
    const last = new Date(sorted[sorted.length - 1]!.at).getTime();
    const cutoff = last - months * 30 * 24 * 60 * 60 * 1000;
    const within = sorted.filter((d) => new Date(d.at).getTime() >= cutoff);
    return within.length >= 2 ? within : sorted;
  }, [sorted, range]);

  if (sorted.length < 2) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold text-ink">Evolución del peso</h3>
        <p className="mt-3 text-sm text-ink-muted">
          Se necesitan al menos dos mediciones con peso para graficar la
          evolución.
        </p>
      </div>
    );
  }

  const values = filtered.map((d) => d.weight);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range01 = max - min || 1;
  // Padding visual del eje Y (10% del rango).
  const yLo = min - range01 * 0.1;
  const yHi = max + range01 * 0.1;
  const ySpan = yHi - yLo || 1;

  const xOf = (i: number) =>
    PAD_L +
    (filtered.length === 1 ? PLOT_W / 2 : (i / (filtered.length - 1)) * PLOT_W);
  const yOf = (w: number) => PAD_T + ((yHi - w) / ySpan) * PLOT_H;

  const linePts = filtered
    .map((d, i) => `${xOf(i).toFixed(1)},${yOf(d.weight).toFixed(1)}`)
    .join(" ");
  const areaPts = `${PAD_L},${PAD_T + PLOT_H} ${linePts} ${(
    PAD_L + PLOT_W
  ).toFixed(1)},${PAD_T + PLOT_H}`;

  const first = values[0]!;
  const last = values[values.length - 1]!;
  const deltaKg = last - first;
  const deltaPct = first !== 0 ? (deltaKg / first) * 100 : 0;
  const active = hover != null ? filtered[hover] : null;

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">Evolución del peso</h3>
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={
                "rounded-md px-2 py-0.5 font-mono text-[10px] transition-colors " +
                (range === r.key
                  ? "bg-foreground text-surface"
                  : "text-ink-muted hover:text-ink")
              }
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="w-full"
          role="img"
          aria-label="Evolución del peso en el tiempo"
        >
          <defs>
            <linearGradient id="weightArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B9AE1" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#3B9AE1" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          {/* Líneas guía + ticks Y (min/max) */}
          {[max, (max + min) / 2, min].map((w, i) => (
            <g key={i}>
              <line
                x1={PAD_L}
                y1={yOf(w)}
                x2={PAD_L + PLOT_W}
                y2={yOf(w)}
                stroke="#0001"
              />
              <text
                x={PAD_L - 5}
                y={yOf(w) + 3}
                textAnchor="end"
                className="fill-ink-faint"
                fontSize="8"
                fontFamily="monospace"
              >
                {w.toFixed(1)}
              </text>
            </g>
          ))}

          <polygon points={areaPts} fill="url(#weightArea)" />
          <polyline
            points={linePts}
            fill="none"
            stroke="#2B7FC2"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {filtered.map((d, i) => (
            <g key={d.at + i}>
              {hover === i ? (
                <line
                  x1={xOf(i)}
                  y1={PAD_T}
                  x2={xOf(i)}
                  y2={PAD_T + PLOT_H}
                  stroke="#2B7FC2"
                  strokeOpacity={0.3}
                />
              ) : null}
              <circle
                cx={xOf(i)}
                cy={yOf(d.weight)}
                r={hover === i ? 4 : 2.5}
                fill={hover === i ? "#2B7FC2" : "#fff"}
                stroke="#2B7FC2"
                strokeWidth={1.5}
              />
              {/* Zona de hover ancha e invisible para facilitar el puntero */}
              <rect
                x={xOf(i) - PLOT_W / Math.max(filtered.length, 1) / 2}
                y={PAD_T}
                width={PLOT_W / Math.max(filtered.length, 1)}
                height={PLOT_H}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover((h) => (h === i ? null : h))}
              />
            </g>
          ))}
        </svg>

        {active ? (
          <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-center shadow-md">
            <p className="font-mono text-[10px] text-ink-faint">
              {fmtDate(active.at)}
            </p>
            <p className="font-display text-sm font-bold text-ink">
              {active.weight.toFixed(1)} kg
            </p>
          </div>
        ) : null}
      </div>

      {/* Footer de métricas */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric label="Máximo" value={`${max.toFixed(1)} kg`} />
        <Metric label="Mínimo" value={`${min.toFixed(1)} kg`} />
        <Metric
          label="Variación"
          value={`${deltaKg > 0 ? "+" : ""}${deltaKg.toFixed(1)} kg`}
          sub={`${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%`}
          tone={deltaKg < 0 ? "down" : deltaKg > 0 ? "up" : undefined}
        />
        <Metric label="Último" value={`${last.toFixed(1)} kg`} />
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "up" | "down";
}) {
  const color =
    tone === "down"
      ? "text-accent"
      : tone === "up"
        ? "text-destructive"
        : "text-ink";
  return (
    <div className="rounded-lg border border-border bg-surface-soft p-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
        {label}
      </p>
      <p className={"mt-1 font-mono text-sm font-medium " + color}>{value}</p>
      {sub ? (
        <p className={"font-mono text-[10px] " + color}>{sub}</p>
      ) : null}
    </div>
  );
}
