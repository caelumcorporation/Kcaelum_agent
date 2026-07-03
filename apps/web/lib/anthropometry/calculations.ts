// ============================================================
// Cálculos antropométricos — fórmulas validadas.
//
// Server-callable (se usan al persistir la medición en la consulta) y
// client-side (los componentes de la tab Antropometría). Cada fórmula cita su
// fuente en comentario; no se inventan ni se redondean coeficientes a ojo.
//
// Convención de sexo: "M" = masculino, "F" = femenino. Las columnas de la BD
// guardan gender como 'male' | 'female' | 'other'; usa `sexFromGender` para
// normalizar antes de llamar a estas funciones.
// ============================================================

export type Sex = "M" | "F";

/** Normaliza patients.gender ('male'|'female'|'other') a Sex. 'other' → null. */
export function sexFromGender(gender: string | null | undefined): Sex | null {
  if (gender === "male") return "M";
  if (gender === "female") return "F";
  return null;
}

// ============================================================
// Agua Corporal Total (TBW) — Fórmula Watson (1980)
// Referencia: Watson PE, Watson ID, Batt RD. Total body water
// volumes for adult males and females estimated from simple
// anthropometric measurements. Am J Clin Nutr. 1980;33(1):27-39.
// ============================================================
export function watsonTBW(
  sex: Sex,
  ageYears: number,
  heightCm: number,
  weightKg: number,
): number {
  if (sex === "M") {
    return 2.447 - 0.09156 * ageYears + 0.1074 * heightCm + 0.3362 * weightKg;
  }
  // F
  return -2.097 + 0.1069 * heightCm + 0.2466 * weightKg;
}

// ============================================================
// Masa Grasa (FM) y Masa Libre de Grasa (FFM)
// FM = peso × %grasa/100
// FFM = peso − FM
// ============================================================
export function fatMassKg(weightKg: number, bodyFatPct: number): number {
  return weightKg * (bodyFatPct / 100);
}
export function fatFreeMassKg(weightKg: number, bodyFatPct: number): number {
  return weightKg - fatMassKg(weightKg, bodyFatPct);
}

// ============================================================
// Masa Magra (LBM) — Fórmula Boer (1984)
// Referencia: Boer P. Estimated lean body mass as an index for
// normalization of body fluid volumes in man. Am J Physiol.
// 1984;247(4 Pt 2):F632-6.
// ============================================================
export function boerLBM(sex: Sex, heightCm: number, weightKg: number): number {
  if (sex === "M") {
    return 0.407 * weightKg + 0.267 * heightCm - 19.2;
  }
  return 0.252 * weightKg + 0.473 * heightCm - 48.3;
}

// ============================================================
// Masa Residual — Würch (1974) / ISAK
// Hombres: residual = peso × 0.2412
// Mujeres: residual = peso × 0.2090
// ============================================================
export function residualMassKg(sex: Sex, weightKg: number): number {
  return weightKg * (sex === "M" ? 0.2412 : 0.209);
}

// ============================================================
// Índice cintura-talla (ICA / WHtR)
// ICA < 0.5 saludable (universal); 0.5-0.6 sobrepeso central;
// > 0.6 obesidad central. Ref: Ashwell M, Hsieh SD (2005).
// ============================================================
export function waistToHeightRatio(waistCm: number, heightCm: number): number {
  return waistCm / heightCm;
}

export type WhtrClass = "healthy" | "central_overweight" | "central_obesity";
export function whtrClass(value: number): WhtrClass {
  if (value < 0.5) return "healthy";
  if (value <= 0.6) return "central_overweight";
  return "central_obesity";
}

// ============================================================
// Índice cintura-cadera (ICC / WHR) — OMS 2008
// Hombre: <0.90 normal, 0.90-1.00 vigilancia, >1.00 riesgo alto
// Mujer:  <0.80 normal, 0.80-0.85 vigilancia, >0.85 riesgo alto
// ============================================================
export function waistToHipRatio(waistCm: number, hipCm: number): number {
  return waistCm / hipCm;
}

export type WhrRisk = "normal" | "watch" | "high";
export function whrRisk(sex: Sex, value: number): WhrRisk {
  if (sex === "M") {
    if (value < 0.9) return "normal";
    if (value <= 1.0) return "watch";
    return "high";
  }
  if (value < 0.8) return "normal";
  if (value <= 0.85) return "watch";
  return "high";
}

// ============================================================
// Peso Ideal
// - Lorentz (1929): PI = talla − 100 − (talla − 150) / k
//   Hombre k=4, Mujer k=2
// - Hamwi (1964): PI = 48 + 2.7 × (alt_pulg − 60) [hombre]
//                       45.5 + 2.2 × (alt_pulg − 60) [mujer]
//   alt_pulg = heightCm / 2.54
// - Broca: PI = talla_cm − 100
// - Devine (1974): PI = 50 + 2.3 × (alt_pulg − 60) [hombre]
//                       45.5 + 2.3 × (alt_pulg − 60) [mujer]
// ============================================================
export type IdealWeightFormula = "lorentz" | "hamwi" | "broca" | "devine";

export function idealWeightLorentz(sex: Sex, heightCm: number): number {
  const k = sex === "M" ? 4 : 2;
  return heightCm - 100 - (heightCm - 150) / k;
}
export function idealWeightHamwi(sex: Sex, heightCm: number): number {
  const inches = heightCm / 2.54;
  const over60 = Math.max(inches - 60, 0);
  return sex === "M" ? 48 + 2.7 * over60 : 45.5 + 2.2 * over60;
}
export function idealWeightBroca(heightCm: number): number {
  return heightCm - 100;
}
export function idealWeightDevine(sex: Sex, heightCm: number): number {
  const inches = heightCm / 2.54;
  const over60 = Math.max(inches - 60, 0);
  return sex === "M" ? 50 + 2.3 * over60 : 45.5 + 2.3 * over60;
}

export function idealWeight(
  formula: IdealWeightFormula,
  sex: Sex,
  heightCm: number,
): number {
  switch (formula) {
    case "hamwi":
      return idealWeightHamwi(sex, heightCm);
    case "broca":
      return idealWeightBroca(heightCm);
    case "devine":
      return idealWeightDevine(sex, heightCm);
    case "lorentz":
    default:
      return idealWeightLorentz(sex, heightCm);
  }
}

// ============================================================
// Peso Corregido (Wilkens) — solo aplica si IMC > 25
// Pcorr = (peso_actual − peso_ideal) × 0.25 + peso_ideal
// Se usa para evitar sobreestimar requerimientos en obesidad.
// ============================================================
export function correctedWeight(
  weightKg: number,
  idealWeightKg: number,
  bmiValue: number,
): number | null {
  if (bmiValue <= 25) return null;
  return (weightKg - idealWeightKg) * 0.25 + idealWeightKg;
}

// ============================================================
// IMC (OMS)
// ============================================================
export type BmiClass =
  | "underweight"
  | "normal"
  | "overweight"
  | "obesity_I"
  | "obesity_II"
  | "obesity_III";
export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}
export function bmiClass(value: number): BmiClass {
  if (value < 18.5) return "underweight";
  if (value < 25) return "normal";
  if (value < 30) return "overweight";
  if (value < 35) return "obesity_I";
  if (value < 40) return "obesity_II";
  return "obesity_III";
}

export const BMI_CLASS_LABEL: Record<BmiClass, string> = {
  underweight: "Insuficiencia ponderal",
  normal: "Peso normal",
  overweight: "Sobrepeso",
  obesity_I: "Obesidad I",
  obesity_II: "Obesidad II",
  obesity_III: "Obesidad III",
};

// ============================================================
// Derivados completos para persistir en measurements.
//
// Calcula todo lo posible con los inputs disponibles; deja en null lo que no
// se pueda derivar (sin sexo, sin %grasa, sin cintura/cadera…). Las claves
// coinciden con las columnas de la migración 0079.
// ============================================================
export type AnthroInputs = {
  sex: Sex | null;
  ageYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  bodyFatPct: number | null;
  waistCm: number | null;
  hipCm: number | null;
  idealWeightFormula?: IdealWeightFormula;
};

export type AnthroDerived = {
  body_water_total_kg: number | null;
  body_water_pct: number | null;
  fat_mass_kg: number | null;
  fat_free_mass_kg: number | null;
  lean_body_mass_kg: number | null;
  residual_mass_kg: number | null;
  residual_mass_pct: number | null;
  ica: number | null;
  icc: number | null;
  ideal_weight_kg: number | null;
  ideal_weight_formula: IdealWeightFormula;
  corrected_weight_kg: number | null;
};

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

export function computeAnthroDerived(input: AnthroInputs): AnthroDerived {
  const {
    sex,
    ageYears,
    heightCm,
    weightKg,
    bodyFatPct,
    waistCm,
    hipCm,
  } = input;
  const formula: IdealWeightFormula = input.idealWeightFormula ?? "lorentz";

  const derived: AnthroDerived = {
    body_water_total_kg: null,
    body_water_pct: null,
    fat_mass_kg: null,
    fat_free_mass_kg: null,
    lean_body_mass_kg: null,
    residual_mass_kg: null,
    residual_mass_pct: null,
    ica: null,
    icc: null,
    ideal_weight_kg: null,
    ideal_weight_formula: formula,
    corrected_weight_kg: null,
  };

  const hasWeight = weightKg != null && weightKg > 0;
  const hasHeight = heightCm != null && heightCm > 0;

  // Agua corporal (Watson): M necesita edad; F no.
  if (sex && hasHeight && hasWeight) {
    if (sex === "F" || (ageYears != null && ageYears > 0)) {
      const tbw = watsonTBW(sex, ageYears ?? 0, heightCm, weightKg);
      derived.body_water_total_kg = round2(tbw);
      derived.body_water_pct = round2((tbw / weightKg) * 100);
    }
  }

  // Masa grasa / libre de grasa (requiere %grasa).
  if (hasWeight && bodyFatPct != null && bodyFatPct > 0) {
    derived.fat_mass_kg = round2(fatMassKg(weightKg, bodyFatPct));
    derived.fat_free_mass_kg = round2(fatFreeMassKg(weightKg, bodyFatPct));
  }

  // Masa magra (Boer).
  if (sex && hasHeight && hasWeight) {
    derived.lean_body_mass_kg = round2(boerLBM(sex, heightCm, weightKg));
  }

  // Masa residual (Würch/ISAK).
  if (sex && hasWeight) {
    const residual = residualMassKg(sex, weightKg);
    derived.residual_mass_kg = round2(residual);
    derived.residual_mass_pct = round2((residual / weightKg) * 100);
  }

  // Índices.
  if (waistCm != null && waistCm > 0 && hasHeight) {
    derived.ica = round3(waistToHeightRatio(waistCm, heightCm));
  }
  if (waistCm != null && waistCm > 0 && hipCm != null && hipCm > 0) {
    derived.icc = round3(waistToHipRatio(waistCm, hipCm));
  }

  // Peso ideal + corregido.
  if (sex && hasHeight) {
    const iw = idealWeight(formula, sex, heightCm);
    derived.ideal_weight_kg = round2(iw);
    if (hasWeight) {
      const bmiValue = bmi(weightKg, heightCm);
      const corrected = correctedWeight(weightKg, iw, bmiValue);
      derived.corrected_weight_kg = corrected != null ? round2(corrected) : null;
    }
  }

  return derived;
}
