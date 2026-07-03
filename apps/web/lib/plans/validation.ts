// Validaciones clínicas suaves de un plan. NO bloquean: devuelven alertas que
// la UI muestra con badge "Revisar" y el nutri puede ignorar.

export type PlanWarning = {
  field: "protein" | "fat" | "carbs" | "energy" | "fiber";
  message: string;
};

export type PlanValidationInput = {
  weightKg: number | null;
  totalCalories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG?: number | null;
  // Gasto energético total estimado (para evaluar déficit/superávit).
  get?: number | null;
};

export function validatePlanClinical(input: PlanValidationInput): PlanWarning[] {
  const warnings: PlanWarning[] = [];
  const { weightKg, totalCalories, proteinG, fatG, fiberG, get } = input;

  // Proteína: 0.8–2.4 g/kg.
  if (weightKg && weightKg > 0 && proteinG != null) {
    const perKg = proteinG / weightKg;
    if (perKg < 0.8) {
      warnings.push({
        field: "protein",
        message: `Proteína baja: ${perKg.toFixed(1)} g/kg (rango sano 0.8–2.4).`,
      });
    } else if (perKg > 2.4) {
      warnings.push({
        field: "protein",
        message: `Proteína alta: ${perKg.toFixed(1)} g/kg (rango sano 0.8–2.4).`,
      });
    }
  }

  // Grasas: 20–35% del total.
  if (totalCalories && totalCalories > 0 && fatG != null) {
    const fatPct = ((fatG * 9) / totalCalories) * 100;
    if (fatPct < 20) {
      warnings.push({
        field: "fat",
        message: `Grasas bajas: ${Math.round(fatPct)}% del total (rango 20–35%).`,
      });
    } else if (fatPct > 35) {
      warnings.push({
        field: "fat",
        message: `Grasas altas: ${Math.round(fatPct)}% del total (rango 20–35%).`,
      });
    }
  }

  // Déficit/superávit calórico: no más de 25% del GET.
  if (get && get > 0 && totalCalories && totalCalories > 0) {
    const diffPct = ((totalCalories - get) / get) * 100;
    if (Math.abs(diffPct) > 25) {
      warnings.push({
        field: "energy",
        message:
          diffPct < 0
            ? `Déficit fuerte: ${Math.round(Math.abs(diffPct))}% bajo el GET (máx. recomendado 25%).`
            : `Superávit fuerte: ${Math.round(diffPct)}% sobre el GET (máx. recomendado 25%).`,
      });
    }
  }

  // Fibra: ≥25 g (solo si se conoce).
  if (fiberG != null && fiberG < 25) {
    warnings.push({
      field: "fiber",
      message: `Fibra baja: ${Math.round(fiberG)} g (objetivo ≥25 g).`,
    });
  }

  return warnings;
}

// Estima el GET con Mifflin-St Jeor + factor de actividad por defecto (1.55).
export function estimateGet(args: {
  weightKg: number | null;
  heightCm: number | null;
  birthDate: string | null;
  gender: string | null;
  activityFactor?: number;
}): number | null {
  const { weightKg, heightCm, birthDate, gender } = args;
  if (!weightKg || !heightCm || !birthDate) return null;
  const age =
    new Date().getFullYear() - new Date(birthDate).getFullYear();
  if (!Number.isFinite(age) || age <= 0) return null;
  const geb =
    gender === "male"
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  return Math.round(geb * (args.activityFactor ?? 1.55));
}

// ===========================================================================
// B21 · Análisis clínico detallado del plan
//
// Estructuras tolerantes para el panel "Mostrar análisis detallado": macros
// con g, % del VCT y g/kg; y micronutrientes agregados desde el catálogo.
// Todo nullable → la UI muestra "—" cuando falta el dato.
// ===========================================================================

// Objetivos del paciente. Se persiste opcionalmente en patients.nutrition_targets
// (migración 0070, jsonb tolerante). Cualquier campo puede faltar.
export type NutritionTargets = {
  calories?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
};

export type MacroDetailRow = {
  key: "protein" | "carbs" | "fat";
  label: string;
  grams: number | null;
  pctOfVct: number | null; // % del valor calórico total
  gPerKg: number | null; // gramos por kg de peso
};

// Rangos genéricos AMDR (% del VCT) para orientar el detalle de macros.
const AMDR_PCT: Record<MacroDetailRow["key"], [number, number]> = {
  protein: [10, 35],
  carbs: [45, 65],
  fat: [20, 35],
};

export function macroAmdrRange(key: MacroDetailRow["key"]): [number, number] {
  return AMDR_PCT[key];
}

export function buildMacroDetail(args: {
  weightKg: number | null;
  totalCalories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}): MacroDetailRow[] {
  const { weightKg, totalCalories, proteinG, carbsG, fatG } = args;
  const kcal = totalCalories && totalCalories > 0 ? totalCalories : null;
  const wk = weightKg && weightKg > 0 ? weightKg : null;

  const pctOf = (grams: number | null, kcalPerG: number): number | null =>
    grams != null && kcal != null ? ((grams * kcalPerG) / kcal) * 100 : null;
  const perKg = (grams: number | null): number | null =>
    grams != null && wk != null ? grams / wk : null;

  return [
    {
      key: "protein",
      label: "Proteína",
      grams: proteinG,
      pctOfVct: pctOf(proteinG, 4),
      gPerKg: perKg(proteinG),
    },
    {
      key: "carbs",
      label: "Carbohidratos",
      grams: carbsG,
      pctOfVct: pctOf(carbsG, 4),
      gPerKg: perKg(carbsG),
    },
    {
      key: "fat",
      label: "Grasa",
      grams: fatG,
      pctOfVct: pctOf(fatG, 9),
      gPerKg: perKg(fatG),
    },
  ];
}

// Micronutrientes agregados del plan (suma de meal_items → foods, escalados por
// la cantidad en gramos). Todos los valores son por-100g en el catálogo, así
// que el agregador multiplica por quantity_g/100. Cualquier alimento sin el
// dato se omite de esa suma → si ninguno lo trae, el total queda null.
export type PlanMicros = {
  saturatedFatG: number | null;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  calciumMg: number | null;
  ironMg: number | null;
  zincMg: number | null;
  magnesiumMg: number | null;
  vitaminDIu: number | null;
  vitaminB12Ug: number | null;
  omega3G: number | null;
};

// Fila por nutriente del catálogo, ya escalada (por 100 g).
export type FoodNutrientRow = {
  quantity_g: number | null;
  saturated_fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  calcium_mg: number | null;
  iron_mg: number | null;
  zinc_mg: number | null;
  magnesium_mg: number | null;
  vitamin_d_iu: number | null;
  vitamin_b12_ug: number | null;
  omega3_g: number | null;
};

export function aggregatePlanMicros(rows: FoodNutrientRow[]): PlanMicros {
  // Acumula por nutriente; null mientras ningún alimento aporte el dato.
  const acc: Record<keyof PlanMicros, number | null> = {
    saturatedFatG: null,
    fiberG: null,
    sugarG: null,
    sodiumMg: null,
    calciumMg: null,
    ironMg: null,
    zincMg: null,
    magnesiumMg: null,
    vitaminDIu: null,
    vitaminB12Ug: null,
    omega3G: null,
  };

  const add = (key: keyof PlanMicros, per100: number | null, factor: number) => {
    if (per100 == null) return;
    acc[key] = (acc[key] ?? 0) + per100 * factor;
  };

  for (const row of rows) {
    const q = row.quantity_g;
    if (q == null || q <= 0) continue;
    const factor = q / 100;
    add("saturatedFatG", row.saturated_fat_g, factor);
    add("fiberG", row.fiber_g, factor);
    add("sugarG", row.sugar_g, factor);
    add("sodiumMg", row.sodium_mg, factor);
    add("calciumMg", row.calcium_mg, factor);
    add("ironMg", row.iron_mg, factor);
    add("zincMg", row.zinc_mg, factor);
    add("magnesiumMg", row.magnesium_mg, factor);
    add("vitaminDIu", row.vitamin_d_iu, factor);
    add("vitaminB12Ug", row.vitamin_b12_ug, factor);
    add("omega3G", row.omega3_g, factor);
  }

  return acc;
}
