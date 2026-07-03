// Calcula métricas de adherencia a partir de meal_logs.
//
// Convención: cada registro de meal_log cuenta como 1 ingesta del paciente.
// "Plan ideal" = N comidas por día (típicamente 5 — desayuno + 2 snacks +
// almuerzo + cena). El % de adherencia es comparación contra ese ideal en
// los últimos K días.

export type MealLogRow = {
  logged_at: string; // ISO timestamp
  meal_type: string;
  followed_plan: boolean | null;
};

export type AdherenceSummary = {
  total_logs: number;
  logs_last_7_days: number;
  expected_last_7_days: number; // 7 * mealsPerDay
  adherence_pct_7d: number | null; // 0-100 o null si no hay plan
  streak_days: number; // días consecutivos con al menos 1 log
  last_log_at: string | null;
  followed_plan_rate: number | null; // 0-100 sobre logs con followed_plan != null
};

export function calculateAdherence(
  logs: MealLogRow[],
  mealsPerDay: number,
): AdherenceSummary {
  if (logs.length === 0) {
    return {
      total_logs: 0,
      logs_last_7_days: 0,
      expected_last_7_days: 7 * mealsPerDay,
      adherence_pct_7d: null,
      streak_days: 0,
      last_log_at: null,
      followed_plan_rate: null,
    };
  }

  const sorted = [...logs].sort(
    (a, b) =>
      new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime(),
  );
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  const logsLast7 = sorted.filter(
    (l) => new Date(l.logged_at).getTime() >= sevenDaysAgo,
  );
  const expectedLast7 = 7 * mealsPerDay;
  const adherencePct =
    expectedLast7 > 0
      ? Math.min(
          100,
          Math.round((logsLast7.length / expectedLast7) * 100),
        )
      : null;

  // Streak: días consecutivos hasta hoy con al menos 1 log.
  const daysWithLog = new Set<string>();
  sorted.forEach((l) => {
    daysWithLog.add(new Date(l.logged_at).toISOString().slice(0, 10));
  });
  let streak = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    if (daysWithLog.has(d)) streak++;
    else break;
  }

  // followed_plan rate sobre logs con followed_plan != null.
  const withFlag = sorted.filter((l) => l.followed_plan != null);
  const followed = withFlag.filter((l) => l.followed_plan === true).length;
  const followedRate =
    withFlag.length > 0 ? Math.round((followed / withFlag.length) * 100) : null;

  return {
    total_logs: sorted.length,
    logs_last_7_days: logsLast7.length,
    expected_last_7_days: expectedLast7,
    adherence_pct_7d: adherencePct,
    streak_days: streak,
    last_log_at: sorted[0]?.logged_at ?? null,
    followed_plan_rate: followedRate,
  };
}
