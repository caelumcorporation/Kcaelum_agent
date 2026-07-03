// Metadatos clínicos por indicador derivado: fórmula, medidas base, referencia
// académica, significado clínico y rangos por sexo. Es la fuente de verdad de
// los tooltips educativos de la tab Antropometría (<IndicatorPopup>).
//
// NO recalcula nada ni duplica fórmulas: solo describe las que ya viven en
// `calculations.ts` / `body-fat.ts` / `muscle-mass.ts` / `somatotype.ts`. Las
// claves coinciden con `IndicatorKey` de `indicator-meta.ts` para integrarse sin
// capa de mapeo con la tabla comparativa.

import type { IndicatorKey } from "@/lib/anthropometry/indicator-meta";

export type FormulaInfo = {
  /** Nombre legible del indicador. */
  label: string;
  /** Expresión matemática, en una línea. */
  formula: string;
  /** Columnas/medidas base que componen el indicador (para listar valores). */
  requires: string[];
  /** Referencia académica de la fórmula. */
  reference: string;
  /** 2-3 frases: qué mide, qué significan los rangos, advertencias clínicas. */
  clinicalMeaning: string;
  /** Clasificación binaria por sexo, cuando aplica. */
  referenceRanges?: {
    male: string;
    female: string;
  };
};

// Etiquetas legibles de las medidas base (para la mini-tabla "medidas usadas").
export const BASE_VALUE_LABELS: Record<string, string> = {
  weight_kg: "Peso",
  height_cm: "Talla",
  body_fat_percent: "% grasa",
  waist_cm: "Cintura",
  hip_cm: "Cadera",
  ideal_weight_kg: "Peso ideal",
  sex: "Sexo",
  age: "Edad",
};

// Metadatos por indicador derivado. Keyeado por IndicatorKey.
export const FORMULA_INFO: Partial<Record<IndicatorKey, FormulaInfo>> = {
  bmi: {
    label: "Índice de Masa Corporal (IMC)",
    formula: "IMC = peso(kg) / talla(m)²",
    requires: ["weight_kg", "height_cm"],
    reference: "OMS — clasificación universal",
    clinicalMeaning:
      "Indicador de relación peso-talla. No diferencia masa grasa de magra, así que en deportistas musculados puede sobrestimar adiposidad. Útil como screening general.",
    referenceRanges: {
      male: "<18.5 bajo · 18.5–24.9 normal · 25–29.9 sobrepeso · ≥30 obesidad",
      female: "<18.5 bajo · 18.5–24.9 normal · 25–29.9 sobrepeso · ≥30 obesidad",
    },
  },
  ica: {
    label: "Índice cintura-talla (ICA / WHtR)",
    formula: "ICA = cintura(cm) / talla(cm)",
    requires: ["waist_cm", "height_cm"],
    reference: "Ashwell & Hsieh 2005",
    clinicalMeaning:
      "Mejor predictor de riesgo cardiometabólico que el IMC. Umbral universal saludable: <0.5. Aplica igual para ambos sexos.",
  },
  icc: {
    label: "Índice cintura-cadera (ICC / WHR)",
    formula: "ICC = cintura(cm) / cadera(cm)",
    requires: ["waist_cm", "hip_cm"],
    reference: "OMS 2008",
    clinicalMeaning:
      "Indicador de distribución de grasa central. El riesgo cardiometabólico aumenta con valores altos.",
    referenceRanges: {
      male: "<0.90 normal · 0.90–1.00 vigilancia · >1.00 riesgo alto",
      female: "<0.80 normal · 0.80–0.85 vigilancia · >0.85 riesgo alto",
    },
  },
  body_water_total_kg: {
    label: "Agua corporal total",
    formula:
      "Watson · H: 2.447 − 0.09156·edad + 0.1074·talla + 0.3362·peso · M: −2.097 + 0.1069·talla + 0.2466·peso",
    requires: ["sex", "age", "height_cm", "weight_kg"],
    reference: "Watson PE et al. 1980 — Am J Clin Nutr",
    clinicalMeaning:
      "Estimación del volumen de agua corporal total. Útil para evaluar hidratación y composición. Representa ~60% del peso en hombres y ~50% en mujeres adultos.",
  },
  fat_mass_kg: {
    label: "Masa grasa (kg)",
    formula: "FM = peso(kg) × %grasa / 100",
    requires: ["weight_kg", "body_fat_percent"],
    reference: "Derivada de la fórmula de % grasa del paciente",
    clinicalMeaning:
      "Cantidad absoluta de tejido adiposo. Permite seguir la pérdida o ganancia de grasa con más precisión que el peso solo.",
  },
  fat_free_mass_kg: {
    label: "Masa libre de grasa (FFM)",
    formula: "FFM = peso(kg) − masa_grasa(kg)",
    requires: ["weight_kg", "body_fat_percent"],
    reference: "Derivada",
    clinicalMeaning:
      "Suma de músculo + hueso + agua + órganos. Indicador clave de masa funcional en pacientes deportistas o en recomposición. Una caída es señal de alerta.",
  },
  lean_body_mass_kg: {
    label: "Masa magra (LBM)",
    formula:
      "Boer · H: 0.407·peso + 0.267·talla − 19.2 · M: 0.252·peso + 0.473·talla − 48.3",
    requires: ["sex", "weight_kg", "height_cm"],
    reference: "Boer P. 1984 — Am J Physiol",
    clinicalMeaning:
      "Estimación de masa magra basada solo en peso y talla. Útil cuando no hay pliegues ni BIA. La fórmula activa puede cambiarse en la card de masa magra del paciente.",
  },
  residual_mass_kg: {
    label: "Masa residual (kg)",
    formula: "ISAK · H: peso × 0.2412 · M: peso × 0.2090",
    requires: ["sex", "weight_kg"],
    reference: "Würch 1974 / ISAK",
    clinicalMeaning:
      "Masa de órganos internos y tejidos no clasificados como grasa, músculo ni hueso. Estimación poblacional con coeficiente fijo por sexo.",
  },
  ideal_weight_kg: {
    label: "Peso ideal",
    formula: "Lorentz · talla − 100 − (talla − 150) / k (H: k=4, M: k=2)",
    requires: ["sex", "height_cm"],
    reference: "Lorentz 1929",
    clinicalMeaning:
      "Peso teórico de referencia. Hay otras fórmulas (Hamwi, Broca, Devine). No es necesariamente un objetivo terapéutico.",
  },
  corrected_weight_kg: {
    label: "Peso corregido",
    formula: "Wilkens · (peso − peso_ideal) × 0.25 + peso_ideal",
    requires: ["weight_kg", "ideal_weight_kg"],
    reference: "Wilkens",
    clinicalMeaning:
      "Solo aplica si el IMC > 25. Se usa para calcular requerimientos energéticos sin sobrestimar en obesidad (evita las kcal excesivas que daría el peso real).",
  },
  somatotype: {
    label: "Somatotipo (Endo · Meso · Ecto)",
    formula: "Heath-Carter · 3 componentes de pliegues + diámetros + IP",
    requires: ["weight_kg", "height_cm"],
    reference: "Carter JEL 2002 — Manual oficial",
    clinicalMeaning:
      "Clasificación morfológica tridimensional: endomorfia (adiposidad relativa), mesomorfia (robustez musculoesquelética), ectomorfia (linealidad). Usada en deporte y antropología.",
  },
};

// Variantes porcentuales heredan la ficha de su masa de origen.
const PCT_ALIASES: Partial<Record<IndicatorKey, IndicatorKey>> = {
  fat_free_mass_pct: "fat_free_mass_kg",
  lean_body_mass_pct: "lean_body_mass_kg",
  residual_mass_pct: "residual_mass_kg",
  body_water_pct: "body_water_total_kg",
};

/** Devuelve la ficha del indicador, resolviendo variantes porcentuales. */
export function getFormulaInfo(key: IndicatorKey): FormulaInfo | undefined {
  return FORMULA_INFO[key] ?? FORMULA_INFO[PCT_ALIASES[key] ?? key];
}
