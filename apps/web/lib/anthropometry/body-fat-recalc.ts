// Helper compartido (Lote 3.5): recalcula body_fat_percent de una fila de
// `measurements` a partir de sus pliegues y la fórmula del paciente. Lo usan el
// inline-edit de pliegues (re-derivar al vuelo) y el recálculo retroactivo al
// cambiar la fórmula del paciente. NO modifica las fórmulas validadas: solo
// invoca `calculateBodyFat` con el mapeo columna→clave de Skinfolds.

import {
  calculateBodyFat,
  type PatientBodyFatFormula,
} from "@/lib/anthropometry/body-fat";

function n(v: unknown): number | null {
  if (v == null) return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

// Columnas de pliegues de `measurements` necesarias para el recálculo (para los
// SELECT de Supabase).
export const SKINFOLD_SELECT = [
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
].join(", ");

// Recalcula el % grasa de una fila con sus pliegues y la fórmula del paciente.
// Devuelve null si faltan los pliegues que la fórmula requiere (no falla).
export function bodyFatFromSkinfolds(
  formula: PatientBodyFatFormula,
  sex: "male" | "female",
  ageYears: number | null,
  row: Record<string, unknown>,
): number | null {
  return calculateBodyFat(formula, {
    sex,
    age: ageYears,
    skinfolds: {
      triceps_mm: n(row.triceps_skinfold_mm),
      subscapular_mm: n(row.subscapular_skinfold_mm),
      biceps_mm: n(row.biceps_skinfold_mm),
      suprailiac_mm: n(row.suprailiac_skinfold_mm),
      supraspinal_mm: n(row.supraspinal_skinfold_mm),
      abdominal_mm: n(row.abdominal_skinfold_mm),
      thigh_mm: n(row.thigh_skinfold_mm),
      calf_mm: n(row.calf_skinfold_mm),
      axilar_medial_mm: n(row.axilar_medial_skinfold_mm),
      muslo_medial_mm: n(row.muslo_medial_skinfold_mm),
      torax_mm: n(row.torax_skinfold_mm),
    },
  });
}
