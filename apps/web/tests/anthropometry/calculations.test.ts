import { describe, expect, it } from "vitest";

import {
  bmi,
  bmiClass,
  boerLBM,
  computeAnthroDerived,
  correctedWeight,
  fatFreeMassKg,
  fatMassKg,
  idealWeightLorentz,
  residualMassKg,
  sexFromGender,
  waistToHeightRatio,
  waistToHipRatio,
  watsonTBW,
  whrRisk,
  whtrClass,
} from "@/lib/anthropometry/calculations";

// Nota: los tests se ubican en tests/ (no junto al módulo) porque vitest.config
// solo incluye `tests/**/*.test.ts`.

const approx = (n: number, expected: number, eps = 0.05) =>
  expect(Math.abs(n - expected)).toBeLessThanOrEqual(eps);

describe("watsonTBW", () => {
  // Hombre 30 años, 180 cm, 80 kg:
  // 2.447 − 0.09156·30 + 0.1074·180 + 0.3362·80
  // = 2.447 − 2.7468 + 19.332 + 26.896 = 45.928 L
  it("hombre", () => {
    approx(watsonTBW("M", 30, 180, 80), 45.928, 0.01);
  });
  // Mujer 170 cm, 65 kg: −2.097 + 0.1069·170 + 0.2466·65
  // = −2.097 + 18.173 + 16.029 = 32.105 L
  it("mujer (no depende de la edad)", () => {
    approx(watsonTBW("F", 40, 170, 65), 32.105, 0.01);
    approx(watsonTBW("F", 20, 170, 65), 32.105, 0.01);
  });
});

describe("boerLBM", () => {
  // Hombre 180 cm, 80 kg: 0.407·80 + 0.267·180 − 19.2
  // = 32.56 + 48.06 − 19.2 = 61.42 kg
  it("hombre", () => approx(boerLBM("M", 180, 80), 61.42, 0.01));
  // Mujer 165 cm, 60 kg: 0.252·60 + 0.473·165 − 48.3
  // = 15.12 + 78.045 − 48.3 = 44.865 kg
  it("mujer", () => approx(boerLBM("F", 165, 60), 44.865, 0.01));
});

describe("masa grasa / libre de grasa", () => {
  it("20% de 80 kg = 16 kg grasa, 64 kg FFM", () => {
    expect(fatMassKg(80, 20)).toBe(16);
    expect(fatFreeMassKg(80, 20)).toBe(64);
  });
});

describe("residualMassKg", () => {
  it("hombre 0.2412", () => approx(residualMassKg("M", 80), 19.296, 0.001));
  it("mujer 0.2090", () => approx(residualMassKg("F", 60), 12.54, 0.001));
});

describe("índices cintura", () => {
  it("ICA = cintura/talla", () => approx(waistToHeightRatio(85, 170), 0.5, 0.0001));
  it("ICC = cintura/cadera", () => approx(waistToHipRatio(90, 100), 0.9, 0.0001));
  it("whtrClass", () => {
    expect(whtrClass(0.45)).toBe("healthy");
    expect(whtrClass(0.55)).toBe("central_overweight");
    expect(whtrClass(0.65)).toBe("central_obesity");
  });
  it("whrRisk por sexo (OMS 2008)", () => {
    expect(whrRisk("M", 0.85)).toBe("normal");
    expect(whrRisk("M", 0.95)).toBe("watch");
    expect(whrRisk("M", 1.05)).toBe("high");
    expect(whrRisk("F", 0.75)).toBe("normal");
    expect(whrRisk("F", 0.83)).toBe("watch");
    expect(whrRisk("F", 0.9)).toBe("high");
  });
});

describe("peso ideal Lorentz", () => {
  // Hombre 180 cm: 180 − 100 − (180−150)/4 = 80 − 7.5 = 72.5
  it("hombre k=4", () => approx(idealWeightLorentz("M", 180), 72.5, 0.001));
  // Mujer 165 cm: 165 − 100 − (165−150)/2 = 65 − 7.5 = 57.5
  it("mujer k=2", () => approx(idealWeightLorentz("F", 165), 57.5, 0.001));
});

describe("bmi / bmiClass", () => {
  it("80 kg, 180 cm ≈ 24.69 (normal)", () => {
    approx(bmi(80, 180), 24.69, 0.01);
    expect(bmiClass(bmi(80, 180))).toBe("normal");
  });
  it("clasificación OMS", () => {
    expect(bmiClass(17)).toBe("underweight");
    expect(bmiClass(22)).toBe("normal");
    expect(bmiClass(27)).toBe("overweight");
    expect(bmiClass(32)).toBe("obesity_I");
    expect(bmiClass(37)).toBe("obesity_II");
    expect(bmiClass(42)).toBe("obesity_III");
  });
});

describe("correctedWeight (Wilkens)", () => {
  it("null si IMC ≤ 25", () => {
    expect(correctedWeight(80, 72.5, 24)).toBeNull();
  });
  it("aplica si IMC > 25", () => {
    // (100 − 72.5)·0.25 + 72.5 = 6.875 + 72.5 = 79.375
    approx(correctedWeight(100, 72.5, 31)!, 79.375, 0.001);
  });
});

describe("sexFromGender", () => {
  it("mapea valores de la BD", () => {
    expect(sexFromGender("male")).toBe("M");
    expect(sexFromGender("female")).toBe("F");
    expect(sexFromGender("other")).toBeNull();
    expect(sexFromGender(null)).toBeNull();
  });
});

describe("computeAnthroDerived", () => {
  it("calcula todo con inputs completos", () => {
    const d = computeAnthroDerived({
      sex: "M",
      ageYears: 30,
      heightCm: 180,
      weightKg: 80,
      bodyFatPct: 20,
      waistCm: 85,
      hipCm: 100,
    });
    expect(d.fat_mass_kg).toBe(16);
    expect(d.fat_free_mass_kg).toBe(64);
    approx(d.ica!, 0.472, 0.001);
    approx(d.icc!, 0.85, 0.001);
    approx(d.ideal_weight_kg!, 72.5, 0.01);
    approx(d.body_water_total_kg!, 45.93, 0.05);
    expect(d.corrected_weight_kg).toBeNull(); // IMC < 25
  });

  it("deja en null lo que falte (sin sexo ni %grasa)", () => {
    const d = computeAnthroDerived({
      sex: null,
      ageYears: null,
      heightCm: 170,
      weightKg: 70,
      bodyFatPct: null,
      waistCm: null,
      hipCm: null,
    });
    expect(d.fat_mass_kg).toBeNull();
    expect(d.lean_body_mass_kg).toBeNull();
    expect(d.ideal_weight_kg).toBeNull();
    expect(d.ica).toBeNull();
  });
});
