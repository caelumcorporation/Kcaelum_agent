import { describe, expect, it } from "vitest";

import {
  asPatientBodyFatFormula,
  calculateBodyFat,
  calculateCarter,
  calculateFaulkner,
  calculateYuhasz,
  PATIENT_BODY_FAT_FORMULAS,
  type Skinfolds,
} from "@/lib/anthropometry/body-fat";

// Conjunto de pliegues con los 6 del Σ6 (Yuhasz/Carter) + los de Faulkner y
// Durnin-Womersley, para ejercitar todas las fórmulas con un único objeto.
const SK: Skinfolds = {
  triceps_mm: 10,
  subscapular_mm: 12,
  supraspinal_mm: 8,
  abdominal_mm: 15,
  thigh_mm: 14,
  calf_mm: 9,
  biceps_mm: 6,
  suprailiac_mm: 11,
  // Para Jackson-Pollock 3/7 (pectoral y axilar medio).
  torax_mm: 7,
  axilar_medial_mm: 6,
};

describe("calculateYuhasz", () => {
  it("hombres: 0.097·Σ6 + 3.64", () => {
    // Σ6 = 10+12+8+15+14+9 = 68 → 0.097·68 + 3.64 = 10.236 → 10.2
    expect(calculateYuhasz(SK, "male")).toBeCloseTo(10.2, 1);
  });
  it("mujeres: 0.143·Σ6 + 4.56", () => {
    // 0.143·68 + 4.56 = 14.284 → 14.3
    expect(calculateYuhasz(SK, "female")).toBeCloseTo(14.3, 1);
  });
  it("devuelve null si falta un pliegue del Σ6", () => {
    expect(calculateYuhasz({ ...SK, calf_mm: null }, "male")).toBeNull();
  });
});

describe("calculateCarter", () => {
  it("hombres: 0.1051·Σ6 + 2.585", () => {
    // 0.1051·68 + 2.585 = 9.7318 → 9.7
    expect(calculateCarter(SK, "male")).toBeCloseTo(9.7, 1);
  });
  it("mujeres: 0.1548·Σ6 + 3.580", () => {
    // 0.1548·68 + 3.58 = 14.1064 → 14.1
    expect(calculateCarter(SK, "female")).toBeCloseTo(14.1, 1);
  });
});

describe("calculateFaulkner", () => {
  it("Σ4·0.153 + 5.783 (igual por sexo)", () => {
    // Σ4 = triceps+subescapular+suprailiaco+abdominal = 10+12+11+15 = 48
    // 0.153·48 + 5.783 = 13.127 → 13.1
    expect(calculateFaulkner(SK)).toBeCloseTo(13.1, 1);
    expect(calculateFaulkner(SK, "female")).toBeCloseTo(13.1, 1);
  });
});

describe("calculateBodyFat (dispatcher)", () => {
  it("delega en Yuhasz por defecto", () => {
    expect(calculateBodyFat("yuhasz", { skinfolds: SK, sex: "male" })).toBeCloseTo(
      10.2,
      1,
    );
  });
  it("Durnin-Womersley requiere edad", () => {
    expect(
      calculateBodyFat("durnin_womersley", { skinfolds: SK, sex: "male" }),
    ).toBeNull();
    const withAge = calculateBodyFat("durnin_womersley", {
      skinfolds: SK,
      sex: "male",
      age: 30,
    });
    expect(withAge).not.toBeNull();
    expect(withAge!).toBeGreaterThan(0);
  });
  it("cada fórmula de paciente produce un valor con datos completos", () => {
    for (const formula of PATIENT_BODY_FAT_FORMULAS) {
      const value = calculateBodyFat(formula, {
        skinfolds: SK,
        sex: "male",
        age: 30,
      });
      expect(value, formula).not.toBeNull();
      expect(value!, formula).toBeGreaterThan(0);
    }
  });
});

describe("asPatientBodyFatFormula", () => {
  it("acepta valores válidos y cae a yuhasz si no", () => {
    expect(asPatientBodyFatFormula("faulkner")).toBe("faulkner");
    expect(asPatientBodyFatFormula("inexistente")).toBe("yuhasz");
    expect(asPatientBodyFatFormula(null)).toBe("yuhasz");
  });
});
