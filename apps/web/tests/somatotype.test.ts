import { describe, expect, it } from "vitest";

import { calculateSomatotype } from "@/lib/somatotype";

describe("calculateSomatotype", () => {
  it("devuelve null si falta algún dato obligatorio", () => {
    const base = {
      triceps_mm: 10,
      subscapular_mm: 12,
      suprailiac_mm: 15,
      calf_skinfold_mm: 8,
      humerus_diameter_cm: 7,
      femur_diameter_cm: 9.5,
      biceps_flexed_cm: 32,
      calf_cm: 36,
      height_cm: 170,
      weight_kg: 70,
    };
    expect(calculateSomatotype({ ...base, height_cm: 0 })).toBeNull();
    expect(calculateSomatotype({ ...base, weight_kg: 0 })).toBeNull();
    expect(calculateSomatotype({ ...base, triceps_mm: 0 })).toBeNull();
  });

  it("ectomorfismo baja cuando el peso es alto respecto a la talla", () => {
    const tall = calculateSomatotype({
      triceps_mm: 8,
      subscapular_mm: 10,
      suprailiac_mm: 9,
      calf_skinfold_mm: 7,
      humerus_diameter_cm: 6.8,
      femur_diameter_cm: 9,
      biceps_flexed_cm: 28,
      calf_cm: 33,
      height_cm: 180,
      weight_kg: 60,
    });
    const short = calculateSomatotype({
      triceps_mm: 8,
      subscapular_mm: 10,
      suprailiac_mm: 9,
      calf_skinfold_mm: 7,
      humerus_diameter_cm: 6.8,
      femur_diameter_cm: 9,
      biceps_flexed_cm: 28,
      calf_cm: 33,
      height_cm: 160,
      weight_kg: 80,
    });
    expect(tall).not.toBeNull();
    expect(short).not.toBeNull();
    expect(tall!.ectomorphy).toBeGreaterThan(short!.ectomorphy);
  });

  it("endomorfismo crece con más grasa subcutánea", () => {
    const lean = calculateSomatotype({
      triceps_mm: 5,
      subscapular_mm: 6,
      suprailiac_mm: 5,
      calf_skinfold_mm: 5,
      humerus_diameter_cm: 7,
      femur_diameter_cm: 9.5,
      biceps_flexed_cm: 32,
      calf_cm: 36,
      height_cm: 170,
      weight_kg: 70,
    });
    const fat = calculateSomatotype({
      triceps_mm: 25,
      subscapular_mm: 30,
      suprailiac_mm: 35,
      calf_skinfold_mm: 18,
      humerus_diameter_cm: 7,
      femur_diameter_cm: 9.5,
      biceps_flexed_cm: 32,
      calf_cm: 36,
      height_cm: 170,
      weight_kg: 70,
    });
    expect(lean).not.toBeNull();
    expect(fat).not.toBeNull();
    expect(fat!.endomorphy).toBeGreaterThan(lean!.endomorphy);
  });

  it("clasifica somatotipo dominante correctamente", () => {
    const result = calculateSomatotype({
      // muy graso → endo alto
      triceps_mm: 30,
      subscapular_mm: 35,
      suprailiac_mm: 40,
      calf_skinfold_mm: 20,
      humerus_diameter_cm: 7,
      femur_diameter_cm: 9.5,
      biceps_flexed_cm: 32,
      calf_cm: 36,
      height_cm: 170,
      weight_kg: 90,
    });
    expect(result).not.toBeNull();
    expect(result!.type_label.toLowerCase()).toContain("endomorfo");
  });
});
