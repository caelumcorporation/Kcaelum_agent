// Adaptador que unifica los catálogos de fórmulas de % grasa y masa magra en
// una forma común (`FormulaCard`) para el selector visual de la tab
// Antropometría. NO duplica metadatos: los toma de `body-fat.ts`
// (BODY_FAT_METHOD_META, requiredSkinfolds) y `muscle-mass.ts`
// (LEAN_MASS_FORMULAS). Solo añade la copia "mejor para" de % grasa y traduce
// los pliegues a nombres de columna de `measurements` para el chequeo de
// disponibilidad.

import {
  BODY_FAT_METHOD_META,
  PATIENT_BODY_FAT_FORMULAS,
  requiredSkinfolds,
  type PatientBodyFatFormula,
  type Sex,
  type SkinfoldKey,
} from "@/lib/anthropometry/body-fat";
import { LEAN_MASS_FORMULAS } from "@/lib/anthropometry/muscle-mass";

export type FormulaCard = {
  key: string;
  label: string;
  description: string;
  /** Columnas de `measurements` requeridas (para el chequeo de disponibilidad). */
  requiredMeasures: string[];
  bestFor: string;
  reference: string;
};

// Las claves de pliegue de body-fat.ts (`triceps_mm`) son abstractas; las
// columnas reales de `measurements` son `triceps_skinfold_mm`. La conversión es
// uniforme: <sitio>_mm → <sitio>_skinfold_mm.
export function skinfoldKeyToColumn(key: SkinfoldKey): string {
  return key.replace(/_mm$/, "_skinfold_mm");
}

// "Mejor para" por fórmula de % grasa (la única copia que no vive ya en
// body-fat.ts, que solo guarda la descripción técnica).
const BODY_FAT_BEST_FOR: Record<PatientBodyFatFormula, string> = {
  yuhasz: "Deportistas y población general.",
  durnin_womersley: "Adultos sedentarios y gerontología.",
  jackson_pollock_3: "Evaluación rápida en campo.",
  jackson_pollock_7: "Clínica estricta, máxima precisión.",
  faulkner: "Compatibilidad histórica con bases de datos antiguas.",
  carter: "Compatibilidad con el somatotipo Heath-Carter.",
};

const BODY_FAT_REFERENCE: Record<PatientBodyFatFormula, string> = {
  yuhasz: "Yuhasz MS 1974",
  durnin_womersley: "Durnin & Womersley 1974",
  jackson_pollock_3: "Jackson & Pollock 1978/1980",
  jackson_pollock_7: "Jackson & Pollock 1978/1980",
  faulkner: "Faulkner 1968",
  carter: "Carter (mod. Yuhasz)",
};

/** Cards de % grasa para un sexo dado (los pliegues de JP3 dependen del sexo). */
export function buildBodyFatCards(sex: Sex): FormulaCard[] {
  return PATIENT_BODY_FAT_FORMULAS.map((formula) => {
    const meta = BODY_FAT_METHOD_META[formula];
    return {
      key: formula,
      label: meta.label,
      description: meta.short,
      requiredMeasures: requiredSkinfolds(formula, sex).map(skinfoldKeyToColumn),
      bestFor: BODY_FAT_BEST_FOR[formula],
      reference: BODY_FAT_REFERENCE[formula],
    };
  });
}

/** Cards de masa magra/muscular (independientes del sexo). */
export function buildLeanMassCards(): FormulaCard[] {
  return LEAN_MASS_FORMULAS.map((f) => ({
    key: f.key,
    label: f.label,
    description: f.description,
    requiredMeasures: f.requiredMeasures,
    bestFor: f.bestFor,
    reference: f.reference,
  }));
}
