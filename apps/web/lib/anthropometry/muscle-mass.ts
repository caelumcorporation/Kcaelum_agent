// ============================================================
// Fórmulas alternativas de masa muscular / masa magra.
//
// El profesional elige por paciente con qué fórmula se estima
// (patients.lean_mass_formula, migración 0080). Cada función cita su fuente.
//
// Decisión de alcance (documentada en docs/handoff-context.md): se implementan
// las fórmulas reproducibles con la antropometría que captura la consulta y con
// coeficientes publicados verificables:
//   - boer     → masa magra (LBM) [reusa @/lib/anthropometry/calculations]
//   - james    → masa magra (LBM)
//   - hume     → masa magra (LBM)
//   - lee      → masa muscular esquelética (SM) antropométrica
//   - matiegka → masa muscular (perímetros corregidos)
// 'doupe' y 'kim' NO se implementan: Kim (2002) es un método DXA (no
// antropométrico) y Doupe (1997) requiere variables que no se recogen hoy.
// Por eso no se ofrecen en el selector ni en el check de la migración 0080.
// ============================================================

import { boerLBM, type Sex } from "@/lib/anthropometry/calculations";

export type LeanMassFormula = "boer" | "james" | "hume" | "lee" | "matiegka";

export type LeanMassFormulaMeta = {
  key: LeanMassFormula;
  label: string;
  /** "LBM" = masa magra; "SM" = masa muscular esquelética. */
  kind: "LBM" | "SM";
  /** Descripción breve (1-2 frases) para la card del selector. */
  description: string;
  /** Para qué tipo de paciente conviene. */
  bestFor: string;
  /** Referencia académica. */
  reference: string;
  /**
   * Columnas de `measurements` que la fórmula necesita además de peso/talla
   * (siempre asumidos). Vacío = solo peso + talla + sexo.
   */
  requiredMeasures: string[];
};

const LEE_MATIEGKA_MEASURES = [
  "arm_cm",
  "thigh_cm",
  "calf_cm",
  "triceps_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
];

export const LEAN_MASS_FORMULAS: LeanMassFormulaMeta[] = [
  {
    key: "boer",
    label: "Boer (1984) — masa magra",
    kind: "LBM",
    description: "Masa magra a partir de peso y talla, con coeficientes por sexo.",
    bestFor: "Población general; cuando solo hay peso y talla.",
    reference: "Boer P. 1984 — Am J Physiol",
    requiredMeasures: [],
  },
  {
    key: "james",
    label: "James (1976) — masa magra",
    kind: "LBM",
    description: "Masa magra por peso/talla con un término cuadrático. Usada en BIA.",
    bestFor: "Estimación rápida sin antropometría detallada.",
    reference: "James WPT 1976 — HMSO",
    requiredMeasures: [],
  },
  {
    key: "hume",
    label: "Hume (1966) — masa magra",
    kind: "LBM",
    description: "Masa magra lineal por peso y talla; alternativa clásica a James.",
    bestFor: "Alternativa a James/Boer cuando solo hay peso y talla.",
    reference: "Hume R. 1966 — J Clin Pathol",
    requiredMeasures: [],
  },
  {
    key: "lee",
    label: "Lee (2000) — masa muscular",
    kind: "SM",
    description:
      "Masa muscular esquelética por perímetros corregidos con pliegues. Validada vs DXA.",
    bestFor: "Deportistas; cuando hay perímetros y pliegues de miembros.",
    reference: "Lee RC et al. 2000 — Am J Clin Nutr",
    requiredMeasures: LEE_MATIEGKA_MEASURES,
  },
  {
    key: "matiegka",
    label: "Matiegka (1921) — masa muscular",
    kind: "SM",
    description:
      "Masa muscular por radios musculares medios (perímetro − π·pliegue). Orientativa.",
    bestFor: "Antropometría clásica con perímetros y pliegues de miembros.",
    reference: "Matiegka J. 1921 — Am J Phys Anthropol",
    requiredMeasures: LEE_MATIEGKA_MEASURES,
  },
];

export type MuscleMassInput = {
  sex: Sex | null;
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  // Perímetros (cm) y pliegues (mm) para Lee / Matiegka.
  armCm: number | null; // brazo relajado
  forearmCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  tricepsMm: number | null;
  thighSkinfoldMm: number | null;
  calfSkinfoldMm: number | null;
};

// ============================================================
// James (1976) — masa magra (LBM), W en kg, H en cm.
// Hombre: LBM = 1.10·W − 128·(W/H)²
// Mujer:  LBM = 1.07·W − 148·(W/H)²
// Ref: James WPT. Research on obesity. London: HMSO; 1976.
// ============================================================
export function jamesLBM(sex: Sex, heightCm: number, weightKg: number): number {
  const ratio = weightKg / heightCm;
  return sex === "M"
    ? 1.1 * weightKg - 128 * ratio * ratio
    : 1.07 * weightKg - 148 * ratio * ratio;
}

// ============================================================
// Hume (1966) — masa magra (LBM), W en kg, H en cm.
// Hombre: LBM = 0.32810·W + 0.33929·H − 29.5336
// Mujer:  LBM = 0.29569·W + 0.41813·H − 43.2933
// Ref: Hume R. Prediction of lean body mass from height and weight.
//      J Clin Pathol. 1966;19(4):389-91.
// ============================================================
export function humeLBM(sex: Sex, heightCm: number, weightKg: number): number {
  return sex === "M"
    ? 0.3281 * weightKg + 0.33929 * heightCm - 29.5336
    : 0.29569 * weightKg + 0.41813 * heightCm - 43.2933;
}

// ============================================================
// Lee et al. (2000) — masa muscular esquelética total (SM), anthropométrica.
// SM(kg) = Ht·(0.00744·CAG² + 0.00088·CTG² + 0.00441·CCG²)
//          + 2.4·sexo − 0.048·edad + raza + 7.8
//   Ht en metros; sexo: hombre=1, mujer=0; raza=0 (referencia
//   caucásica/hispana); CAG/CTG/CCG = perímetros corregidos (cm):
//   CAG = brazo  − π·(tricipital_mm/10)
//   CTG = muslo  − π·(muslo_mm/10)
//   CCG = pantor.− π·(pantor_mm/10)
// Ref: Lee RC et al. Total-body skeletal muscle mass: development and
//      cross-validation of anthropometric prediction models.
//      Am J Clin Nutr. 2000;72(3):796-803.
// ============================================================
export function leeSM(input: {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  armCm: number;
  thighCm: number;
  calfCm: number;
  tricepsMm: number;
  thighSkinfoldMm: number;
  calfSkinfoldMm: number;
}): number {
  const htM = input.heightCm / 100;
  const cag = input.armCm - Math.PI * (input.tricepsMm / 10);
  const ctg = input.thighCm - Math.PI * (input.thighSkinfoldMm / 10);
  const ccg = input.calfCm - Math.PI * (input.calfSkinfoldMm / 10);
  const sexTerm = input.sex === "M" ? 1 : 0;
  return (
    htM * (0.00744 * cag * cag + 0.00088 * ctg * ctg + 0.00441 * ccg * ccg) +
    2.4 * sexTerm -
    0.048 * input.ageYears +
    7.8 // raza = 0 (referencia)
  );
}

// ============================================================
// Matiegka (1921) — masa muscular por perímetros corregidos.
// M(kg) = L · r² · 6.5 / 1000
//   L = talla (cm); r = radio muscular medio (cm) =
//       media de (perímetro − π·pliegue) / (2π) sobre los sitios disponibles.
// Aproximación documentada: el antebrazo se omite porque no se captura su
// pliegue; se promedian brazo, muslo y pantorrilla. Por eso el resultado es
// orientativo (validar con el método ISAK completo de 4 sitios).
// Ref: Matiegka J. The testing of physical efficiency.
//      Am J Phys Anthropol. 1921;4(3):223-30.
// ============================================================
export function matiegkaMuscleMass(input: {
  heightCm: number;
  armCm: number;
  thighCm: number;
  calfCm: number;
  tricepsMm: number;
  thighSkinfoldMm: number;
  calfSkinfoldMm: number;
}): number {
  const radius = (girthCm: number, skinfoldMm: number) =>
    (girthCm - Math.PI * (skinfoldMm / 10)) / (2 * Math.PI);
  const rArm = radius(input.armCm, input.tricepsMm);
  const rThigh = radius(input.thighCm, input.thighSkinfoldMm);
  const rCalf = radius(input.calfCm, input.calfSkinfoldMm);
  const r = (rArm + rThigh + rCalf) / 3;
  return (input.heightCm * r * r * 6.5) / 1000;
}

// Dispatcher: devuelve el valor (kg) según la fórmula elegida, o null si
// faltan inputs. Incluye el tipo (LBM/SM) para que la UI lo aclare.
export function computeLeanMass(
  formula: LeanMassFormula,
  input: MuscleMassInput,
): { value: number; kind: "LBM" | "SM" } | null {
  const { sex, ageYears, heightCm, weightKg } = input;
  const round1 = (n: number) => Math.round(n * 10) / 10;

  switch (formula) {
    case "boer":
      if (!sex || !heightCm || !weightKg) return null;
      return { value: round1(boerLBM(sex, heightCm, weightKg)), kind: "LBM" };
    case "james":
      if (!sex || !heightCm || !weightKg) return null;
      return { value: round1(jamesLBM(sex, heightCm, weightKg)), kind: "LBM" };
    case "hume":
      if (!sex || !heightCm || !weightKg) return null;
      return { value: round1(humeLBM(sex, heightCm, weightKg)), kind: "LBM" };
    case "lee": {
      if (
        !sex ||
        ageYears == null ||
        !heightCm ||
        input.armCm == null ||
        input.thighCm == null ||
        input.calfCm == null ||
        input.tricepsMm == null ||
        input.thighSkinfoldMm == null ||
        input.calfSkinfoldMm == null
      )
        return null;
      return {
        value: round1(
          leeSM({
            sex,
            ageYears,
            heightCm,
            armCm: input.armCm,
            thighCm: input.thighCm,
            calfCm: input.calfCm,
            tricepsMm: input.tricepsMm,
            thighSkinfoldMm: input.thighSkinfoldMm,
            calfSkinfoldMm: input.calfSkinfoldMm,
          }),
        ),
        kind: "SM",
      };
    }
    case "matiegka": {
      if (
        !heightCm ||
        input.armCm == null ||
        input.thighCm == null ||
        input.calfCm == null ||
        input.tricepsMm == null ||
        input.thighSkinfoldMm == null ||
        input.calfSkinfoldMm == null
      )
        return null;
      return {
        value: round1(
          matiegkaMuscleMass({
            heightCm,
            armCm: input.armCm,
            thighCm: input.thighCm,
            calfCm: input.calfCm,
            tricepsMm: input.tricepsMm,
            thighSkinfoldMm: input.thighSkinfoldMm,
            calfSkinfoldMm: input.calfSkinfoldMm,
          }),
        ),
        kind: "SM",
      };
    }
    default:
      return null;
  }
}
