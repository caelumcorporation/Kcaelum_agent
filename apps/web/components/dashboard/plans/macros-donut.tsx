"use client";

import { useState } from "react";

// Donut de macros en SVG nativo (sin librerías). Tres segmentos —
// Proteína / Carbohidratos / Grasa— dimensionados por su aporte calórico
// (P/C = 4 kcal/g, G = 9 kcal/g). El centro muestra el VCT en kcal.
//
// Paleta v8: verde botánico (P), cream-warm (C), ámbar (G).
const COLORS = {
  protein: "#1F4E3D", // verde botánico
  carbs: "#D9C8A3", // cream-warm
  fat: "var(--warn)", // ámbar
} as const;

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

export type MacrosDonutProps = {
  /** Calorías totales del plan (VCT) que se muestran en el centro. */
  totalCalories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
};

type Segment = {
  key: "protein" | "carbs" | "fat";
  label: string;
  grams: number;
  kcal: number;
  pct: number; // % del aporte calórico de los macros
  color: string;
};

const RADIUS = 52;
const STROKE = 18;
const SIZE = 140;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function MacrosDonut({
  totalCalories,
  proteinG,
  carbsG,
  fatG,
}: MacrosDonutProps) {
  const [hovered, setHovered] = useState<Segment["key"] | null>(null);

  const protein = Math.max(0, proteinG ?? 0);
  const carbs = Math.max(0, carbsG ?? 0);
  const fat = Math.max(0, fatG ?? 0);

  const kcalP = protein * KCAL_PER_G.protein;
  const kcalC = carbs * KCAL_PER_G.carbs;
  const kcalG = fat * KCAL_PER_G.fat;
  const macroKcal = kcalP + kcalC + kcalG;

  const segments: Segment[] = [
    {
      key: "protein",
      label: "Proteína",
      grams: protein,
      kcal: kcalP,
      pct: macroKcal > 0 ? (kcalP / macroKcal) * 100 : 0,
      color: COLORS.protein,
    },
    {
      key: "carbs",
      label: "Carbohidratos",
      grams: carbs,
      kcal: kcalC,
      pct: macroKcal > 0 ? (kcalC / macroKcal) * 100 : 0,
      color: COLORS.carbs,
    },
    {
      key: "fat",
      label: "Grasa",
      grams: fat,
      kcal: kcalG,
      pct: macroKcal > 0 ? (kcalG / macroKcal) * 100 : 0,
      color: COLORS.fat,
    },
  ];

  const centerKcal =
    totalCalories != null && totalCalories > 0
      ? totalCalories
      : Math.round(macroKcal);

  const active = hovered
    ? segments.find((s) => s.key === hovered) ?? null
    : null;

  // Cálculo de offsets para encadenar los arcos del donut.
  let accumulated = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative shrink-0">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label="Distribución de macronutrientes"
        >
          <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
            {/* pista de fondo */}
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth={STROKE}
              opacity={0.5}
            />
            {macroKcal > 0 &&
              segments.map((seg) => {
                const dash = (seg.pct / 100) * CIRCUMFERENCE;
                const offset = -((accumulated / 100) * CIRCUMFERENCE);
                accumulated += seg.pct;
                const dim = hovered != null && hovered !== seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={STROKE}
                    strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                    strokeDashoffset={offset}
                    opacity={dim ? 0.35 : 1}
                    className="cursor-pointer transition-opacity duration-150"
                    onMouseEnter={() => setHovered(seg.key)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}
          </g>
          {/* centro */}
          <text
            x={SIZE / 2}
            y={SIZE / 2 - 4}
            textAnchor="middle"
            className="fill-ink font-display text-2xl font-extrabold"
          >
            {centerKcal.toLocaleString("es-PE")}
          </text>
          <text
            x={SIZE / 2}
            y={SIZE / 2 + 14}
            textAnchor="middle"
            className="fill-ink-faint font-mono text-[10px] uppercase tracking-[0.12em]"
          >
            kcal
          </text>
        </svg>
        {active ? (
          <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-surface px-2.5 py-1.5 text-[11px] text-ink shadow-sm">
            <span className="font-medium">{active.label}</span> ·{" "}
            {Math.round(active.grams)} g · {Math.round(active.pct)}% ·{" "}
            {Math.round(active.kcal)} kcal
          </div>
        ) : null}
      </div>

      <ul className="space-y-2">
        {segments.map((seg) => (
          <li
            key={seg.key}
            className="flex items-center gap-2.5 text-sm"
            onMouseEnter={() => setHovered(seg.key)}
            onMouseLeave={() => setHovered(null)}
          >
            <span
              className="size-3 shrink-0 rounded-[3px]"
              style={{ backgroundColor: seg.color }}
              aria-hidden="true"
            />
            <span className="min-w-[7.5rem] text-ink">{seg.label}</span>
            <span className="font-mono text-xs text-ink-muted">
              {Math.round(seg.grams)} g · {Math.round(seg.pct)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
