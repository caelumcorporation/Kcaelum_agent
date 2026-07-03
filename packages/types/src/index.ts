// Tipos compartidos entre apps/web, apps/mobile y los packages/agents.
// Aquí irán los tipos auto-generados desde Supabase (npx supabase gen types typescript)
// y los tipos de dominio que cruzan el límite agente <-> app.

export type Goal =
  | "lose_weight"
  | "gain_muscle"
  | "maintain"
  | "health"
  | "sports";

export type Gender = "female" | "male" | "other";

export type MealType =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "evening_snack";

/** Subconjunto de la fila `patients` que el Plan Generator necesita como contexto. */
export type PatientContext = {
  id: string;
  full_name: string;
  birth_date: string | null;
  gender: Gender | string | null;
  initial_weight_kg: number | null;
  height_cm: number | null;
  target_weight_kg: number | null;
  goal: Goal | string | null;
  allergies: string | null;
  medical_conditions: string | null;
  medications: string | null;
  food_preferences: string | null;
  food_dislikes: string | null;
  notes: string | null;
};

/** Alimento del catálogo (público o del profesional) tal como lo ve el agente. */
export type FoodContext = {
  id: string;
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_typical_peruvian: boolean;
};

/** Snapshot mínimo de una medición para alimentar el contexto del agente. */
export type MeasurementSnapshot = {
  measured_at: string;
  weight_kg: number | null;
  body_fat_percent: number | null;
  waist_cm: number | null;
};

/** Petición que el profesional le hace al Plan Generator. */
export type PlanRequest = {
  total_calories?: number | null;
  additional_notes?: string | null;
  format?: "flexible" | "strict";
  /** Macros objetivo calculados por el nutricionista (override de los que
   * deduzca el agente). Si se proveen, se usan al persistir el plan. */
  target_protein_g?: number | null;
  target_carbs_g?: number | null;
  target_fat_g?: number | null;
};

/** Item dentro de una comida — referencia un food del catálogo o usa custom_name. */
export type PlanItemDraft = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
};

/** Una comida del plan. */
export type PlanMealDraft = {
  meal_type: MealType;
  name: string;
  description: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  items: PlanItemDraft[];
};

/** Borrador del plan completo que devuelve el Plan Generator. */
export type PlanDraft = {
  title: string;
  description: string;
  total_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  meals: PlanMealDraft[];
};
