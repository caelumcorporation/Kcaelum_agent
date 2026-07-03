// Validador clínico del Armador v2 — función pura, sin React.
//
// Toma los targets del plan + el contexto del paciente y devuelve una lista de
// reglas evaluadas (ok / warn / danger) que el sidebar pinta como badges.
// Las reglas base viven acá; el Lote F las expande (embarazo, gastritis,
// diabetes, micros). Referencias: OMS/FAO 2007, AMDR (IOM), MINSA Perú.

import type { PlanTargetsV2, PatientClinicalContext } from "./types";

export type ValidatorStatus = "ok" | "warn" | "danger";

export type ValidatorRule = {
  id: string;
  label: string;
  status: ValidatorStatus;
  detail: string;
  source: string;
};

// Rango de proteína (g/kg) recomendado según objetivo del paciente.
function proteinRangeForGoal(goal: string | null): { min: number; max: number } {
  switch (goal) {
    case "gain_muscle":
    case "sports":
      return { min: 1.6, max: 2.2 };
    case "lose_weight":
      return { min: 1.2, max: 2.0 };
    default:
      return { min: 0.8, max: 1.6 };
  }
}

export function validatePlan(
  targets: PlanTargetsV2,
  patient: PatientClinicalContext,
): ValidatorRule[] {
  const rules: ValidatorRule[] = [];
  const { kcal, protein_g, carbs_g, fat_g } = targets;
  const weight = patient.weight_kg;

  // 1. Proteína por kg de peso corporal.
  if (protein_g != null && weight != null && weight > 0) {
    const perKg = protein_g / weight;
    const range = proteinRangeForGoal(patient.goal);
    let status: ValidatorStatus = "ok";
    if (perKg < 0.8) status = "danger";
    else if (perKg < range.min || perKg > range.max) status = "warn";
    rules.push({
      id: "protein_per_kg",
      label: "Proteína por kg",
      status,
      detail: `${perKg.toFixed(1)} g/kg · rango sugerido ${range.min}–${range.max} g/kg para el objetivo`,
      source: "AMDR / ISSN",
    });
  } else {
    rules.push({
      id: "protein_per_kg",
      label: "Proteína por kg",
      status: "warn",
      detail: "Falta peso o proteína target para evaluar g/kg",
      source: "AMDR / ISSN",
    });
  }

  // 2. Reparto de macros (% del total calórico).
  if (kcal != null && kcal > 0) {
    if (carbs_g != null) {
      const pct = ((carbs_g * 4) / kcal) * 100;
      let status: ValidatorStatus = "ok";
      if (pct < 45 || pct > 65) status = "warn";
      rules.push({
        id: "carbs_pct",
        label: "Carbohidratos",
        status,
        detail: `${pct.toFixed(0)}% de las calorías · rango 45–65%`,
        source: "AMDR (IOM)",
      });
    }
    if (fat_g != null) {
      const pct = ((fat_g * 9) / kcal) * 100;
      let status: ValidatorStatus = "ok";
      if (pct < 20 || pct > 35) status = "warn";
      rules.push({
        id: "fat_pct",
        label: "Grasas",
        status,
        detail: `${pct.toFixed(0)}% de las calorías · rango 20–35%`,
        source: "AMDR (IOM)",
      });
    }
  }

  // 3. Coherencia kcal vs macros (la suma de macros debe acercarse al target).
  if (
    kcal != null &&
    kcal > 0 &&
    protein_g != null &&
    carbs_g != null &&
    fat_g != null
  ) {
    const fromMacros = protein_g * 4 + carbs_g * 4 + fat_g * 9;
    const delta = fromMacros - kcal;
    let status: ValidatorStatus = "ok";
    if (Math.abs(delta) > 100) status = "warn";
    if (Math.abs(delta) > 250) status = "danger";
    rules.push({
      id: "kcal_macro_match",
      label: "Coherencia kcal/macros",
      status,
      detail:
        delta === 0
          ? "Las macros cuadran con el target calórico"
          : `Las macros suman ${Math.round(fromMacros)} kcal (${delta > 0 ? "+" : ""}${Math.round(delta)} vs target)`,
      source: "Atwater",
    });
  }

  // 4. Avisos por condición clínica del paciente (orientativos, no bloquean).
  rules.push(...conditionAdvisories(patient));

  return rules;
}

// Reglas advertencia derivadas de las condiciones / alergias del paciente.
function conditionAdvisories(patient: PatientClinicalContext): ValidatorRule[] {
  const out: ValidatorRule[] = [];
  const text = `${patient.medical_conditions ?? ""} ${patient.allergies ?? ""}`.toLowerCase();

  const has = (...needles: string[]) => needles.some((n) => text.includes(n));

  if (has("diabet")) {
    out.push({
      id: "cond_diabetes",
      label: "Diabetes",
      status: "warn",
      detail:
        "Limita azúcares simples y prioriza carbohidratos de bajo índice glucémico, fibra y comidas distribuidas.",
      source: "ADA / MINSA",
    });
  }
  if (has("gastr", "reflujo", "ulcera", "úlcera")) {
    out.push({
      id: "cond_gastritis",
      label: "Gastritis / reflujo",
      status: "warn",
      detail:
        "Evita irritantes (ají, café, frituras, cítricos en ayunas) y fracciona las comidas.",
      source: "MINSA Perú",
    });
  }
  if (has("hiperten", "presión", "presion")) {
    out.push({
      id: "cond_hta",
      label: "Hipertensión",
      status: "warn",
      detail:
        "Reduce sodio (< 2 g/día), enfatiza patrón DASH: frutas, verduras, potasio, calcio y magnesio.",
      source: "OMS / DASH",
    });
  }
  if (has("embaraz", "gestac", "lactanc")) {
    out.push({
      id: "cond_embarazo",
      label: "Embarazo / lactancia",
      status: "warn",
      detail:
        "Asegura hierro, ácido fólico, calcio y yodo; ajusta requerimientos energéticos al trimestre.",
      source: "OMS / FAO",
    });
  }
  if (has("anemi", "hierro")) {
    out.push({
      id: "cond_anemia",
      label: "Anemia / hierro bajo",
      status: "warn",
      detail:
        "Prioriza hierro hemínico (sangrecita, bazo, hígado) + vitamina C; separa lácteos y café de las comidas con hierro.",
      source: "MINSA Perú",
    });
  }
  if (has("celiac", "celiaqu", "gluten")) {
    out.push({
      id: "cond_celiaco",
      label: "Sin gluten",
      status: "warn",
      detail:
        "Excluye trigo, cebada y centeno; revisa trazas. Usa quinua, kiwicha, arroz y papa como base.",
      source: "OMS",
    });
  }

  return out;
}

// Resumen de un solo vistazo (cuántas reglas en cada estado) para el header.
export function validatorSummary(rules: ValidatorRule[]): {
  ok: number;
  warn: number;
  danger: number;
} {
  return rules.reduce(
    (acc, r) => {
      acc[r.status] += 1;
      return acc;
    },
    { ok: 0, warn: 0, danger: 0 },
  );
}
