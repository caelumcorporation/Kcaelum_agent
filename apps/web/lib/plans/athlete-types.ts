// Tipos de los 10 sub-protocolos deportistas que se guardan como columnas
// jsonb en public.meal_plans (migración 0025). Cada uno es nullable: el nutri
// configura solo los que necesita. Estos tipos son la fuente de verdad
// compartida entre los forms (components/dashboard/athlete/*) y la
// persistencia (updatePlanContents).

export type HydrationProtocol = {
  baseline_ml_per_kg: number | null;
  pre_workout_ml_2h: number | null;
  pre_workout_ml_30min: number | null;
  intra_ml_per_15min: number | null;
  post_ml_per_kg_lost: number | null;
  sodium_mg_per_L: number | null;
  potassium_mg_per_L: number | null;
  urine_color_target: string | null; // ej. "1-3"
};

export type SodiumProtocol = {
  baseline_mg_per_day: number | null;
  loading_g_per_day: number | null;
  loading_days_pre_comp: number | null;
  depleting_g_per_day: number | null;
  depleting_days_pre_cut: number | null;
  monitoring_notes: string | null;
};

export type WaterCutPhase = {
  day: number;
  water_ml: number;
  sodium_mg: number;
  carbs_g: number;
};

export type WaterCut = {
  target_pct_body_mass: number | null;
  protocol_days: number | null;
  phases: WaterCutPhase[];
  rehydration_protocol: {
    ors_sodium_mmol_per_L: number | null;
    carbs_g_per_kg_in_first_4h: number | null;
    target_l_per_h: number | null;
  };
  disclaimer_accepted: boolean;
  supervision_md_id: string | null;
};

export type CarbCyclingStrategy =
  | "linear"
  | "targeted"
  | "undulating"
  | "block";

export type CarbCycling = {
  strategy: CarbCyclingStrategy;
  cho_high_g: number | null;
  cho_medium_g: number | null;
  cho_low_g: number | null;
  // lun..dom -> 'high'|'medium'|'low'
  days_per_strategy: Record<string, string>;
  cho_speed_distribution: {
    fast_g_per_day: number | null;
    medium_g_per_day: number | null;
    slow_g_per_day: number | null;
    by_timing: {
      pre_workout: string;
      post_workout: string;
      main_meals: string;
      pre_sleep: string;
    };
  };
  individual_tolerance_notes: string | null;
};

export type ProteinDetail = {
  g_per_kg: number | null;
  distribution_per_meal_g: number | null;
  pre_sleep_protein_g: number | null;
  pre_sleep_source: "caseina" | "cottage" | "mix" | null;
  source_mix: { animal_pct: number | null; vegetal_pct: number | null };
  leucine_per_meal_g_target: number | null;
};

export type SupplementEvidence = "strong" | "moderate" | "mixed" | "weak";

export type SupplementEntry = {
  active: string;
  dosage: string;
  timing: string;
  evidence_strength: SupplementEvidence;
  notes: string;
};

export type MicronutrientsTarget = {
  iron_mg: number | null;
  vitamin_d_iu: number | null;
  vitamin_b12_ug: number | null;
  calcium_mg: number | null;
  magnesium_mg: number | null;
  zinc_mg: number | null;
  vitamin_c_mg: number | null;
  vitamin_a_ug: number | null;
  folate_ug: number | null;
  iodine_ug: number | null;
  selenium_ug: number | null;
};

export type TrainingTimingBlock = {
  cho_g: number | null;
  protein_g: number | null;
  fat_g: number | null;
  notes: string | null;
};

export type TrainingTiming = {
  pre_2_3h: TrainingTimingBlock;
  pre_30_60min: TrainingTimingBlock;
  intra: {
    cho_g_per_hour: number | null;
    electrolytes_ml: number | null;
    only_if_duration_min: number | null;
  };
  post_0_30min: {
    cho_g_per_kg: number | null;
    protein_g: number | null;
    notes: string | null;
  };
  post_1_2h: { full_meal: boolean; notes: string | null };
};

export type RecoveryIndicators = {
  rpe_tracking: boolean;
  sleep_hours_target: number | null;
  hrv_tracking: boolean;
  wellness_questionnaire: boolean;
  weekly_check_in_day: string | null;
};

export type BodyCompositionTargets = {
  body_fat_pct_target: number | null;
  lean_mass_kg_target: number | null;
  waist_cm_target: number | null;
  sport_specific_notes: string | null;
};

// Contenedor de los 10 protocolos. Cada uno null si no se configuró.
export type AthleteModules = {
  hydration_protocol: HydrationProtocol | null;
  sodium_protocol: SodiumProtocol | null;
  water_cut: WaterCut | null;
  carb_cycling: CarbCycling | null;
  protein_detail: ProteinDetail | null;
  supplements: SupplementEntry[] | null;
  micronutrients_target: MicronutrientsTarget | null;
  training_timing: TrainingTiming | null;
  recovery_indicators: RecoveryIndicators | null;
  body_composition_targets: BodyCompositionTargets | null;
};

export const ATHLETE_MODULE_KEYS: (keyof AthleteModules)[] = [
  "hydration_protocol",
  "sodium_protocol",
  "water_cut",
  "carb_cycling",
  "protein_detail",
  "supplements",
  "micronutrients_target",
  "training_timing",
  "recovery_indicators",
  "body_composition_targets",
];

export const EMPTY_ATHLETE_MODULES: AthleteModules = {
  hydration_protocol: null,
  sodium_protocol: null,
  water_cut: null,
  carb_cycling: null,
  protein_detail: null,
  supplements: null,
  micronutrients_target: null,
  training_timing: null,
  recovery_indicators: null,
  body_composition_targets: null,
};
