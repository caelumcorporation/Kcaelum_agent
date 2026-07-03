// Motor adaptativo v1. Calcula sugerencia de ajuste calórico para el nutri
// comparando velocidad real de cambio de peso contra meta semanal por
// objetivo del paciente. Método documentado en docs/adaptive-engine.md.

export type WeightPoint = {
  measured_at: string; // ISO date
  weight_kg: number;
};

export type AdaptiveSuggestion = {
  weeks_observed: number;
  delta_kg: number;
  velocity_kg_per_week: number;
  target_velocity_kg_per_week: number;
  gap_kg_per_week: number; // velocity - target
  suggested_adjustment_kcal_per_day: number; // puede ser negativo
  reason: string;
};

const TARGET_BY_GOAL: Record<string, number> = {
  lose_weight: -0.75,
  gain_muscle: 0.3,
  sports: 0.1,
  maintain: 0,
  health: 0,
};

const TOLERANCE_KG_PER_WEEK = 0.2;
const KCAL_PER_KG_PER_DAY = 1100; // ≈ 7700 kcal/kg ÷ 7 días
const MAX_ADJUSTMENT_KCAL = 300;

export function suggestCalorieAdjustment(
  measurements: WeightPoint[],
  args: {
    currentVct: number | null;
    goal: string | null;
  },
): AdaptiveSuggestion | null {
  if (measurements.length < 2) return null;
  if (!args.currentVct || args.currentVct <= 0) return null;
  if (!args.goal) return null;
  const target = TARGET_BY_GOAL[args.goal];
  if (target == null) return null;

  const sorted = [...measurements].sort(
    (a, b) =>
      new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime(),
  );
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;

  const days =
    (new Date(last.measured_at).getTime() -
      new Date(first.measured_at).getTime()) /
    (24 * 60 * 60 * 1000);
  if (days < 7) return null; // ruido domina por debajo de 1 semana

  const deltaKg = last.weight_kg - first.weight_kg;
  const velocity = (deltaKg / days) * 7;
  const gap = velocity - target;

  // Dentro de banda → no sugerimos.
  if (Math.abs(gap) <= TOLERANCE_KG_PER_WEEK) {
    return {
      weeks_observed: days / 7,
      delta_kg: deltaKg,
      velocity_kg_per_week: velocity,
      target_velocity_kg_per_week: target,
      gap_kg_per_week: gap,
      suggested_adjustment_kcal_per_day: 0,
      reason: "El paciente está dentro de la banda esperada — sin ajuste.",
    };
  }

  // gap positivo = subiendo más / bajando menos de lo esperado → restar kcal
  // gap negativo = bajando más / subiendo menos de lo esperado → sumar kcal
  let adjustment = Math.round(-gap * KCAL_PER_KG_PER_DAY);
  if (adjustment > MAX_ADJUSTMENT_KCAL) adjustment = MAX_ADJUSTMENT_KCAL;
  if (adjustment < -MAX_ADJUSTMENT_KCAL) adjustment = -MAX_ADJUSTMENT_KCAL;

  const direction =
    gap > 0
      ? args.goal === "lose_weight"
        ? "El paciente baja menos rápido que la meta."
        : args.goal === "gain_muscle" || args.goal === "sports"
          ? "El paciente sube más rápido que la meta — riesgo de ganar grasa."
          : "El paciente sube cuando la meta es mantener."
      : args.goal === "lose_weight"
        ? "El paciente baja más rápido que la meta — riesgo de pérdida muscular."
        : args.goal === "gain_muscle" || args.goal === "sports"
          ? "El paciente no sube tan rápido como la meta."
          : "El paciente baja cuando la meta es mantener.";

  return {
    weeks_observed: +(days / 7).toFixed(1),
    delta_kg: +deltaKg.toFixed(2),
    velocity_kg_per_week: +velocity.toFixed(2),
    target_velocity_kg_per_week: target,
    gap_kg_per_week: +gap.toFixed(2),
    suggested_adjustment_kcal_per_day: adjustment,
    reason: direction,
  };
}
