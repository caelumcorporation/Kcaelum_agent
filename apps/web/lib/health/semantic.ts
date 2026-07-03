// Escala semántica de color para métricas de salud (KCAELUM v8).
// Un solo lugar que traduce "¿esto está bien o mal clínicamente?" a un tono, y
// el tono a los tokens de color del sistema. Úsalo para que IMC, adherencia,
// tendencia, etc. hablen el mismo idioma cromático en toda la app.
//
//   good    → dentro de rango / mejora (verde botánico)
//   warn    → atención / límite (ámbar)
//   bad     → fuera de rango / deterioro (rojo)
//   neutral → sin connotación clínica

import type { BmiClass } from "@/lib/anthropometry/calculations";

export type HealthTone = "good" | "warn" | "bad" | "neutral";

// Tono → valor CSS (para style inline / SVG).
export const TONE_COLOR: Record<HealthTone, string> = {
  good: "var(--accent)",
  warn: "var(--warn)",
  bad: "var(--destructive)",
  neutral: "var(--fg)",
};

// Tono → clase de texto Tailwind (para className).
export const TONE_TEXT: Record<HealthTone, string> = {
  good: "text-accent",
  warn: "text-[color:var(--warn)]",
  bad: "text-destructive",
  neutral: "text-ink",
};

// IMC: normal = bien; insuficiencia y sobrepeso = atención; obesidad = mal.
export function bmiTone(c: BmiClass): HealthTone {
  switch (c) {
    case "normal":
      return "good";
    case "underweight":
    case "overweight":
      return "warn";
    default:
      return "bad"; // obesity_I / II / III
  }
}

// Adherencia (%): ≥80 bien, 60–79 atención, <60 mal.
export function adherenceTone(pct: number): HealthTone {
  if (pct >= 80) return "good";
  if (pct >= 60) return "warn";
  return "bad";
}
