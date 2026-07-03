// Cálculo del somatotipo Heath-Carter (1990).
// Devuelve los 3 componentes: endomorfismo, mesomorfismo, ectomorfismo.
//
// Referencias:
//   Heath BH, Carter JEL. "Somatotyping: development and applications".
//   Cambridge University Press, 1990.

export type SomatotypeInput = {
  // Pliegues en mm
  triceps_mm: number;
  subscapular_mm: number;
  suprailiac_mm: number;
  calf_skinfold_mm: number; // necesario solo para ajustar mesomorfismo
  // Diámetros óseos en cm
  humerus_diameter_cm: number;
  femur_diameter_cm: number;
  // Perímetros en cm
  biceps_flexed_cm: number;
  calf_cm: number;
  // Generales
  height_cm: number;
  weight_kg: number;
};

export type SomatotypeResult = {
  endomorphy: number;
  mesomorphy: number;
  ectomorphy: number;
  type_label: string;
};

export function calculateSomatotype(
  input: SomatotypeInput,
): SomatotypeResult | null {
  const {
    triceps_mm,
    subscapular_mm,
    suprailiac_mm,
    calf_skinfold_mm,
    humerus_diameter_cm,
    femur_diameter_cm,
    biceps_flexed_cm,
    calf_cm,
    height_cm,
    weight_kg,
  } = input;

  if (
    !(triceps_mm > 0 && subscapular_mm > 0 && suprailiac_mm > 0) ||
    !(humerus_diameter_cm > 0 && femur_diameter_cm > 0) ||
    !(biceps_flexed_cm > 0 && calf_cm > 0) ||
    !(height_cm > 0 && weight_kg > 0) ||
    !(calf_skinfold_mm > 0)
  ) {
    return null;
  }

  // ─ Endomorfismo ─
  // X = (suma de 3 pliegues) corregido por talla (170.18 cm es la talla
  // estándar del estudio original).
  const sumSkinfolds = triceps_mm + subscapular_mm + suprailiac_mm;
  const X = sumSkinfolds * (170.18 / height_cm);
  const endo =
    -0.7182 +
    0.1451 * X -
    0.00068 * X * X +
    0.0000014 * X * X * X;

  // ─ Mesomorfismo ─
  // Perímetros corregidos por el pliegue correspondiente (en cm).
  const armCorrected = biceps_flexed_cm - triceps_mm / 10;
  const calfCorrected = calf_cm - calf_skinfold_mm / 10;
  const meso =
    0.858 * humerus_diameter_cm +
    0.601 * femur_diameter_cm +
    0.188 * armCorrected +
    0.161 * calfCorrected -
    0.131 * height_cm +
    4.5;

  // ─ Ectomorfismo ─
  // HWR = talla / (peso ^ 1/3).
  const hwr = height_cm / Math.cbrt(weight_kg);
  let ecto: number;
  if (hwr >= 40.75) ecto = 0.732 * hwr - 28.58;
  else if (hwr > 38.25) ecto = 0.463 * hwr - 17.63;
  else ecto = 0.1;

  return {
    endomorphy: round1(Math.max(0.1, endo)),
    mesomorphy: round1(Math.max(0.1, meso)),
    ectomorphy: round1(Math.max(0.1, ecto)),
    type_label: classifySomatotype(
      Math.max(0.1, endo),
      Math.max(0.1, meso),
      Math.max(0.1, ecto),
    ),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Clasificación cualitativa del somatotipo según qué componente domina.
 */
function classifySomatotype(
  endo: number,
  meso: number,
  ecto: number,
): string {
  const max = Math.max(endo, meso, ecto);
  const isEndo = endo === max;
  const isMeso = meso === max;
  const isEcto = ecto === max;

  const dominants: string[] = [];
  if (Math.abs(endo - max) < 0.5) dominants.push("endomorfo");
  if (Math.abs(meso - max) < 0.5) dominants.push("mesomorfo");
  if (Math.abs(ecto - max) < 0.5) dominants.push("ectomorfo");

  if (dominants.length >= 2) return `Equilibrado ${dominants.join("-")}`;
  if (isEndo) return "Endomorfo dominante";
  if (isMeso) return "Mesomorfo dominante";
  if (isEcto) return "Ectomorfo dominante";
  return "Indeterminado";
}
