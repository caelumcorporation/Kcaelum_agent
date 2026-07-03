import { describe, expect, it } from "vitest";

import {
  classifySomatotype,
  computeSomatotype,
  ectomorphy,
  endomorphy,
  mesomorphy,
  somatochartCoords,
} from "@/lib/anthropometry/somatotype";

const approx = (n: number, expected: number, eps = 0.05) =>
  expect(Math.abs(n - expected)).toBeLessThanOrEqual(eps);

describe("endomorphy", () => {
  // Σ3 = 10+12+8 = 30; X = 30·(170.18/170) = 30.0318
  // Endo = −0.7182 + 0.1451·30.0318 − 0.00068·30.0318² + 0.0000014·30.0318³
  //      ≈ −0.7182 + 4.3576 − 0.6133 + 0.0379 = 3.064
  it("calcula con corrección por talla", () => {
    approx(endomorphy(10, 12, 8, 170), 3.064, 0.02);
  });
});

describe("ectomorphy", () => {
  // IP = 180/∛70 = 180/4.1213 = 43.675 ≥ 40.75 → 0.732·43.675 − 28.58 = 3.39
  it("rama alta del índice ponderal", () => {
    approx(ectomorphy(180, 70), 3.39, 0.02);
  });
  it("baja cuando el peso es alto vs la talla", () => {
    expect(ectomorphy(160, 90)).toBeLessThan(ectomorphy(180, 60));
  });
  it("piso 0.1", () => {
    expect(ectomorphy(150, 90)).toBe(0.1);
  });
});

describe("mesomorphy", () => {
  it("sube con diámetros óseos y perímetros mayores", () => {
    const small = mesomorphy(6, 8, 28, 10, 33, 8, 175);
    const big = mesomorphy(8, 10, 36, 10, 39, 8, 175);
    expect(big).toBeGreaterThan(small);
  });
});

describe("somatochartCoords", () => {
  it("X = ecto − endo, Y = 2·meso − (endo+ecto)", () => {
    expect(somatochartCoords(3, 5, 2)).toEqual({ x: -1, y: 5 });
  });
});

describe("classifySomatotype", () => {
  it("central cuando los 3 están dentro de 1 unidad", () => {
    expect(classifySomatotype(3, 3.5, 3)).toBe("central");
  });
  it("mesomorfo balanceado", () => {
    expect(classifySomatotype(2, 6, 2)).toBe("balanced_mesomorph");
  });
  it("endomorfo dominante con meso segundo", () => {
    expect(classifySomatotype(6, 4, 1.5)).toBe("meso_endomorph");
  });
  it("ectomorfo dominante con endo segundo", () => {
    expect(classifySomatotype(4, 1.5, 6)).toBe("endo_ectomorph");
  });
  it("empate endo-meso por encima de ecto", () => {
    expect(classifySomatotype(5, 5, 2)).toBe("mesomorph_endomorph");
  });
});

describe("computeSomatotype", () => {
  it("null si falta un dato obligatorio", () => {
    const base = {
      tricepsMm: 10,
      subscapularMm: 12,
      supraspinalMm: 8,
      humerusBiepicondylarCm: 7,
      femurBiepicondylarCm: 9.5,
      armContractedCm: 32,
      calfCm: 36,
      calfSkinfoldMm: 8,
      heightCm: 170,
      weightKg: 70,
    };
    expect(computeSomatotype({ ...base, heightCm: null })).toBeNull();
    expect(computeSomatotype({ ...base, supraspinalMm: null })).toBeNull();
  });
  it("devuelve componentes + coords + categoría con datos completos", () => {
    const r = computeSomatotype({
      tricepsMm: 10,
      subscapularMm: 12,
      supraspinalMm: 8,
      humerusBiepicondylarCm: 7,
      femurBiepicondylarCm: 9.5,
      armContractedCm: 32,
      calfCm: 36,
      calfSkinfoldMm: 8,
      heightCm: 170,
      weightKg: 70,
    });
    expect(r).not.toBeNull();
    expect(r!.endomorphy).toBeGreaterThan(0);
    expect(r!.mesomorphy).toBeGreaterThan(0);
    expect(r!.ectomorphy).toBeGreaterThan(0);
    expect(r!.coords.x).toBeCloseTo(r!.ectomorphy - r!.endomorphy, 5);
  });
});
