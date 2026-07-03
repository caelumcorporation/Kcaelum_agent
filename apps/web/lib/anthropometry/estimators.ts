// Estimadores de % grasa corporal que NO requieren pliegues cutáneos.
//
// Pensados para consultas virtuales, donde el paciente solo puede medirse en
// casa con cinta y balanza (peso, talla, perímetros). Ambas fórmulas parten de
// IMC + edad + sexo, así que se pueden calcular sin que un profesional tome
// pliegues ni bioimpedancia.
//
// Referencias:
//   Deurenberg P, Weststrate JA, Seidell JC (1991). "Body mass index as a
//     measure of body fatness: age- and sex-specific prediction formulas".
//     Br J Nutr 65(2):105-114.
//   Gómez-Ambrosi J et al. (2012). "Clinical usefulness of a new equation for
//     estimating body fat" (CUN-BAE). Diabetes Care 35(2):383-388.

export type EstimatorSex = "male" | "female";

/** 1 para hombre, 0 para mujer — convención de las fórmulas Deurenberg/CUN-BAE. */
function sexToBinary(sex: EstimatorSex): 0 | 1 {
  return sex === "male" ? 1 : 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function positive(n: number | null | undefined): number | null {
  if (n == null) return null;
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Índice de Masa Corporal = peso(kg) / talla(m)². Devuelve null si faltan o
 * son no positivos. La talla entra en cm (como se guarda en patients.height_cm).
 */
export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  const w = positive(weightKg);
  const h = positive(heightCm);
  if (w == null || h == null) return null;
  const m = h / 100;
  return round1(w / (m * m));
}

/**
 * % grasa por Deurenberg (1991):
 *   %grasa = 1.20·IMC + 0.23·edad − 10.8·sexo − 5.4   (sexo: 1 hombre / 0 mujer)
 *
 * Ejemplo mental: hombre IMC 25, 30 años →
 *   1.20·25 + 0.23·30 − 10.8·1 − 5.4 = 30 + 6.9 − 10.8 − 5.4 = 20.7 %.
 * Mujer IMC 25, 30 años →
 *   30 + 6.9 − 0 − 5.4 = 31.5 %.
 */
export function calculateDeurenberg(input: {
  bmi: number | null | undefined;
  ageYears: number | null | undefined;
  sex: EstimatorSex | null | undefined;
}): number | null {
  const bmi = positive(input.bmi);
  const age = positive(input.ageYears);
  if (bmi == null || age == null || input.sex == null) return null;
  const s = sexToBinary(input.sex);
  const fat = 1.2 * bmi + 0.23 * age - 10.8 * s - 5.4;
  if (!Number.isFinite(fat)) return null;
  return round1(Math.max(0, fat));
}

/**
 * % grasa por CUN-BAE (Gómez-Ambrosi 2012). Más precisa que Deurenberg en
 * rangos amplios de IMC. sexo: 1 hombre / 0 mujer.
 *
 *   %grasa = −44.988 + 0.503·edad + 10.689·sexoMujer + 3.172·IMC
 *            − 0.026·IMC² + 0.181·IMC·sexoMujer − 0.02·IMC·edad
 *            − 0.005·IMC²·sexoMujer + 0.00021·IMC²·edad
 *
 * Nota: en CUN-BAE el término de sexo usa la convención inversa (mujer = 1).
 *
 * Ejemplo mental: hombre (sexoMujer 0) IMC 25, 30 años →
 *   −44.988 + 0.503·30 + 0 + 3.172·25 − 0.026·625 + 0 − 0.02·25·30 + 0 + 0.00021·625·30
 *   = −44.988 + 15.09 + 79.3 − 16.25 − 15 + 3.9375 ≈ 22.1 %.
 */
export function calculateCunBae(input: {
  bmi: number | null | undefined;
  ageYears: number | null | undefined;
  sex: EstimatorSex | null | undefined;
}): number | null {
  const bmi = positive(input.bmi);
  const age = positive(input.ageYears);
  if (bmi == null || age == null || input.sex == null) return null;
  // En CUN-BAE el indicador de sexo es 1 para mujer, 0 para hombre.
  const female = input.sex === "female" ? 1 : 0;
  const bmi2 = bmi * bmi;
  const fat =
    -44.988 +
    0.503 * age +
    10.689 * female +
    3.172 * bmi -
    0.026 * bmi2 +
    0.181 * bmi * female -
    0.02 * bmi * age -
    0.005 * bmi2 * female +
    0.00021 * bmi2 * age;
  if (!Number.isFinite(fat)) return null;
  return round1(Math.max(0, fat));
}

// ───────────── métodos sin pliegues para la UI ─────────────

export const BMI_BASED_METHODS = ["deurenberg", "cun_bae"] as const;
export type BmiBasedMethod = (typeof BMI_BASED_METHODS)[number];

export const BMI_BASED_METHOD_LABEL: Record<BmiBasedMethod, string> = {
  deurenberg: "Deurenberg",
  cun_bae: "CUN-BAE",
};

/**
 * Calcula el % grasa por un método basado en IMC (sin pliegues). Devuelve null
 * si faltan datos. `heightCm` viene de la ficha; `weightKg` de la medición.
 */
export function calculateBmiBasedBodyFat(
  method: BmiBasedMethod,
  input: {
    weightKg: number | null | undefined;
    heightCm: number | null | undefined;
    ageYears: number | null | undefined;
    sex: EstimatorSex | null | undefined;
  },
): number | null {
  const bmi = calculateBmi(input.weightKg, input.heightCm);
  if (bmi == null) return null;
  const base = { bmi, ageYears: input.ageYears, sex: input.sex };
  switch (method) {
    case "deurenberg":
      return calculateDeurenberg(base);
    case "cun_bae":
      return calculateCunBae(base);
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}
