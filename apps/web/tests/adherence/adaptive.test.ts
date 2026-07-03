import { describe, expect, it } from "vitest";

import { suggestCalorieAdjustment } from "@/lib/adherence/adaptive";

const NOW = Date.now();
function daysAgo(d: number): string {
  return new Date(NOW - d * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

describe("suggestCalorieAdjustment", () => {
  it("devuelve null si hay menos de 2 mediciones", () => {
    const r = suggestCalorieAdjustment(
      [{ measured_at: daysAgo(0), weight_kg: 80 }],
      { currentVct: 2000, goal: "lose_weight" },
    );
    expect(r).toBeNull();
  });

  it("devuelve null si el span es menor a 7 días", () => {
    const r = suggestCalorieAdjustment(
      [
        { measured_at: daysAgo(0), weight_kg: 80 },
        { measured_at: daysAgo(3), weight_kg: 79.5 },
      ],
      { currentVct: 2000, goal: "lose_weight" },
    );
    expect(r).toBeNull();
  });

  it("devuelve null sin VCT o sin goal", () => {
    const pts = [
      { measured_at: daysAgo(0), weight_kg: 80 },
      { measured_at: daysAgo(14), weight_kg: 79 },
    ];
    expect(
      suggestCalorieAdjustment(pts, { currentVct: null, goal: "lose_weight" }),
    ).toBeNull();
    expect(
      suggestCalorieAdjustment(pts, { currentVct: 2000, goal: null }),
    ).toBeNull();
  });

  it("dentro de la banda: ajuste 0", () => {
    // 2 semanas, meta -0.75 kg/sem para lose_weight, real -0.75 kg/sem.
    const r = suggestCalorieAdjustment(
      [
        { measured_at: daysAgo(14), weight_kg: 80 },
        { measured_at: daysAgo(0), weight_kg: 78.5 },
      ],
      { currentVct: 2000, goal: "lose_weight" },
    );
    expect(r).not.toBeNull();
    expect(r!.suggested_adjustment_kcal_per_day).toBe(0);
    expect(r!.gap_kg_per_week).toBeCloseTo(0, 1);
  });

  it("baja demasiado lento: sugiere bajar kcal (negativo)", () => {
    // 2 semanas, meta -0.75 kg/sem, real -0.25 kg/sem → gap +0.5 → -0.5*1100 = -550 → cap -300.
    const r = suggestCalorieAdjustment(
      [
        { measured_at: daysAgo(14), weight_kg: 80 },
        { measured_at: daysAgo(0), weight_kg: 79.5 },
      ],
      { currentVct: 2000, goal: "lose_weight" },
    );
    expect(r).not.toBeNull();
    expect(r!.suggested_adjustment_kcal_per_day).toBeLessThan(0);
    expect(r!.suggested_adjustment_kcal_per_day).toBeGreaterThanOrEqual(-300);
    expect(r!.reason).toContain("menos rápido");
  });

  it("sube demasiado para mantener: sugiere bajar kcal", () => {
    // Meta 0, real +0.5 kg/sem en 2 semanas → gap +0.5 → -550 cap -300.
    const r = suggestCalorieAdjustment(
      [
        { measured_at: daysAgo(14), weight_kg: 80 },
        { measured_at: daysAgo(0), weight_kg: 81 },
      ],
      { currentVct: 2000, goal: "maintain" },
    );
    expect(r).not.toBeNull();
    expect(r!.suggested_adjustment_kcal_per_day).toBe(-300);
  });

  it("baja muy rápido en lose_weight: sugiere subir kcal", () => {
    // Meta -0.75 kg/sem, real -2 kg/sem → gap -1.25 → +1375 cap +300.
    const r = suggestCalorieAdjustment(
      [
        { measured_at: daysAgo(14), weight_kg: 80 },
        { measured_at: daysAgo(0), weight_kg: 76 },
      ],
      { currentVct: 2000, goal: "lose_weight" },
    );
    expect(r).not.toBeNull();
    expect(r!.suggested_adjustment_kcal_per_day).toBe(300);
    expect(r!.reason).toContain("rápido");
  });
});
