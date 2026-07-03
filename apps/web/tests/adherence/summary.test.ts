import { describe, expect, it } from "vitest";

import { calculateAdherence } from "@/lib/adherence/summary";

const NOW = Date.now();
function daysAgo(d: number): string {
  return new Date(NOW - d * 24 * 60 * 60 * 1000).toISOString();
}

describe("calculateAdherence", () => {
  it("devuelve ceros y nulls si no hay logs", () => {
    const r = calculateAdherence([], 5);
    expect(r.total_logs).toBe(0);
    expect(r.logs_last_7_days).toBe(0);
    expect(r.adherence_pct_7d).toBeNull();
    expect(r.streak_days).toBe(0);
    expect(r.last_log_at).toBeNull();
    expect(r.followed_plan_rate).toBeNull();
  });

  it("cuenta logs dentro de los últimos 7 días", () => {
    const logs = [
      { logged_at: daysAgo(0), meal_type: "lunch", followed_plan: null },
      { logged_at: daysAgo(3), meal_type: "lunch", followed_plan: null },
      { logged_at: daysAgo(8), meal_type: "lunch", followed_plan: null }, // fuera
    ];
    const r = calculateAdherence(logs, 5);
    expect(r.total_logs).toBe(3);
    expect(r.logs_last_7_days).toBe(2);
    expect(r.expected_last_7_days).toBe(35);
    expect(r.adherence_pct_7d).toBe(Math.round((2 / 35) * 100));
  });

  it("racha cuenta días consecutivos desde hoy hacia atrás", () => {
    const logs = [
      { logged_at: daysAgo(0), meal_type: "lunch", followed_plan: null },
      { logged_at: daysAgo(1), meal_type: "lunch", followed_plan: null },
      { logged_at: daysAgo(2), meal_type: "lunch", followed_plan: null },
      // gap en día 3
      { logged_at: daysAgo(4), meal_type: "lunch", followed_plan: null },
    ];
    const r = calculateAdherence(logs, 5);
    expect(r.streak_days).toBe(3);
  });

  it("followed_plan_rate solo cuenta logs con flag definido", () => {
    const logs = [
      { logged_at: daysAgo(0), meal_type: "lunch", followed_plan: true },
      { logged_at: daysAgo(1), meal_type: "lunch", followed_plan: true },
      { logged_at: daysAgo(2), meal_type: "lunch", followed_plan: false },
      { logged_at: daysAgo(3), meal_type: "lunch", followed_plan: null },
    ];
    const r = calculateAdherence(logs, 5);
    expect(r.followed_plan_rate).toBe(Math.round((2 / 3) * 100));
  });

  it("adherencia cae al 100% si registró todas las comidas esperadas", () => {
    const logs = Array.from({ length: 35 }).map((_, i) => ({
      logged_at: daysAgo(Math.floor(i / 5)),
      meal_type: "lunch",
      followed_plan: null,
    }));
    const r = calculateAdherence(logs, 5);
    expect(r.adherence_pct_7d).toBe(100);
  });
});
