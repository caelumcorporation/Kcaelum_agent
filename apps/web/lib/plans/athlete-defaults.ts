// Defaults sensatos de los sub-protocolos deportistas (athlete-types.ts) en
// función de deporte + nivel + fase. La idea es que al crear/abrir un plan
// deportista el nutri arranque con valores referenciales razonables en vez de
// formularios en blanco; siempre puede editarlos en AthleteModulesPanel.
//
// Devuelve un Partial<AthleteModules>: solo los módulos que tienen un default
// claro para la combinación dada. Los demás quedan null (el nutri los activa a
// mano). Estos números son referenciales (guías de nutrición deportiva), no
// prescripciones; la validación clínica vive en el editor del plan.

import type {
  AthleteModules,
  HydrationProtocol,
  ProteinDetail,
  RecoveryIndicators,
} from "./athlete-types";

export type AthleteLevel =
  | "recreational"
  | "amateur"
  | "semi_pro"
  | "pro";

export type AthletePhase =
  | "off_season"
  | "pre_season"
  | "competition"
  | "recovery"
  | "peak_week";

// Deportes con fuerte componente de resistencia (mayor hidratación + g/kg CHO).
const ENDURANCE_SPORTS = new Set([
  "running",
  "natacion",
  "triatlon",
  "ciclismo",
]);

// Deportes de fuerza/potencia o estética (mayor proteína g/kg).
const STRENGTH_SPORTS = new Set([
  "levantamiento_olimpico",
  "fisicoculturismo",
  "crossfit",
  "rugby",
]);

// Proteína g/kg base según deporte; afinada luego por nivel y fase.
function proteinPerKg(sport: string | null): number {
  if (sport && STRENGTH_SPORTS.has(sport)) return 2.0;
  if (sport && ENDURANCE_SPORTS.has(sport)) return 1.6;
  return 1.8; // mixto / por defecto
}

// Hidratación base ml/kg según deporte. Endurance hidrata más.
function hydrationBaseline(sport: string | null): number {
  if (sport && ENDURANCE_SPORTS.has(sport)) return 40;
  return 35;
}

function buildHydration(sport: string | null): HydrationProtocol {
  const baseline = hydrationBaseline(sport);
  return {
    baseline_ml_per_kg: baseline,
    pre_workout_ml_2h: 500,
    pre_workout_ml_30min: 200,
    intra_ml_per_15min: 150,
    post_ml_per_kg_lost: 1500,
    sodium_mg_per_L: 500,
    potassium_mg_per_L: 200,
    urine_color_target: "1-3",
  };
}

function buildProtein(
  sport: string | null,
  level: AthleteLevel | null,
  phase: AthletePhase | null,
): ProteinDetail {
  let gPerKg = proteinPerKg(sport);
  // Niveles más altos y fases de competición/peak suelen subir un poco la proteína.
  if (level === "semi_pro") gPerKg += 0.1;
  if (level === "pro") gPerKg += 0.2;
  if (phase === "competition" || phase === "peak_week") gPerKg += 0.2;
  // Acotamos a un rango razonable.
  gPerKg = Math.min(Math.max(Number(gPerKg.toFixed(1)), 1.4), 2.6);
  return {
    g_per_kg: gPerKg,
    distribution_per_meal_g: null,
    pre_sleep_protein_g: 30,
    pre_sleep_source: "caseina",
    source_mix: { animal_pct: 70, vegetal_pct: 30 },
    leucine_per_meal_g_target: 2.5,
  };
}

function buildRecovery(level: AthleteLevel | null): RecoveryIndicators {
  const competitive = level === "semi_pro" || level === "pro";
  return {
    rpe_tracking: competitive,
    sleep_hours_target: competitive ? 9 : 8,
    hrv_tracking: level === "pro",
    wellness_questionnaire: competitive,
    weekly_check_in_day: "lun",
  };
}

// Defaults referenciales por combinación deporte/nivel/fase. Solo se prellenan
// los módulos con un default claro; el resto queda null.
export function getAthleteDefaults(
  sport: string | null,
  level: AthleteLevel | null,
  phase: AthletePhase | null,
): Partial<AthleteModules> {
  return {
    hydration_protocol: buildHydration(sport),
    protein_detail: buildProtein(sport, level, phase),
    recovery_indicators: buildRecovery(level),
  };
}
