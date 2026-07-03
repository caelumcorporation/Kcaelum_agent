// ============================================================
// Somatotipo Heath-Carter — componentes, coordenadas de la somatocarta y
// clasificación en las 13 categorías del manual.
//
// Referencia obligatoria: Carter JEL. The Heath-Carter Anthropometric
// Somatotype — Instruction Manual. San Diego State University, 2002.
// https://www.somatotype.org/Heath-CarterManual.pdf
//
// Nota: el cálculo de los 3 componentes ya existía en @/lib/somatotype
// (usado por el flujo de consulta). Este módulo añade lo que faltaba para la
// tab Antropometría: funciones por componente, coordenadas X/Y de la
// somatocarta y el clasificador de 13 categorías.
// ============================================================

// Endomorfia — relativa adiposidad
// X = (tricipital + subescapular + supraespinal) × (170.18 / estatura_cm)
// Endo = −0.7182 + 0.1451·X − 0.00068·X² + 0.0000014·X³
export function endomorphy(
  tricepsMm: number,
  subscapularMm: number,
  supraspinalMm: number,
  heightCm: number,
): number {
  const sum3 = tricepsMm + subscapularMm + supraspinalMm;
  const x = sum3 * (170.18 / heightCm);
  return Math.max(
    0.1,
    -0.7182 + 0.1451 * x - 0.00068 * x ** 2 + 0.0000014 * x ** 3,
  );
}

// Mesomorfia — robustez musculoesquelética
// Meso = 0.858·DH + 0.601·DF + 0.188·PBc + 0.161·PPc − 0.131·estatura + 4.5
// DH  = diámetro biepicondilar húmero (cm)
// DF  = diámetro biepicondilar fémur (cm)
// PBc = perímetro brazo contraído − (tricipital_mm / 10)
// PPc = perímetro pantorrilla − (pantorrilla_mm / 10)
export function mesomorphy(
  humerusBiepicondylarCm: number,
  femurBiepicondylarCm: number,
  armContractedCm: number,
  tricepsMm: number,
  calfCm: number,
  calfSkinfoldMm: number,
  heightCm: number,
): number {
  const armCorrected = armContractedCm - tricepsMm / 10;
  const calfCorrected = calfCm - calfSkinfoldMm / 10;
  return Math.max(
    0.1,
    0.858 * humerusBiepicondylarCm +
      0.601 * femurBiepicondylarCm +
      0.188 * armCorrected +
      0.161 * calfCorrected -
      0.131 * heightCm +
      4.5,
  );
}

// Ectomorfia — relativa linealidad
// IP (índice ponderal) = estatura / ∛peso
// Si IP ≥ 40.75: Ecto = 0.732·IP − 28.58
// Si 38.25 ≤ IP < 40.75: Ecto = 0.463·IP − 17.63
// Si IP < 38.25: Ecto = 0.1
export function ectomorphy(heightCm: number, weightKg: number): number {
  const ip = heightCm / Math.cbrt(weightKg);
  if (ip >= 40.75) return Math.max(0.1, 0.732 * ip - 28.58);
  if (ip >= 38.25) return Math.max(0.1, 0.463 * ip - 17.63);
  return 0.1;
}

// Coordenadas para la somatocarta (gráfico XY)
// X = Ecto − Endo
// Y = 2·Meso − (Endo + Ecto)
export function somatochartCoords(
  endo: number,
  meso: number,
  ecto: number,
): { x: number; y: number } {
  return { x: ecto - endo, y: 2 * meso - (endo + ecto) };
}

// Las 13 categorías del manual Heath-Carter.
export type SomatotypeCategory =
  | "central"
  | "balanced_endomorph"
  | "meso_endomorph"
  | "mesomorph_endomorph"
  | "endo_mesomorph"
  | "balanced_mesomorph"
  | "ecto_mesomorph"
  | "mesomorph_ectomorph"
  | "meso_ectomorph"
  | "balanced_ectomorph"
  | "endo_ectomorph"
  | "ectomorph_endomorph"
  | "endomorph_ectomorph";

export const SOMATOTYPE_CATEGORY_LABEL: Record<SomatotypeCategory, string> = {
  central: "Central",
  balanced_endomorph: "Endomorfo balanceado",
  meso_endomorph: "Endomorfo mesomórfico",
  mesomorph_endomorph: "Mesomorfo-endomorfo",
  endo_mesomorph: "Mesomorfo endomórfico",
  balanced_mesomorph: "Mesomorfo balanceado",
  ecto_mesomorph: "Mesomorfo ectomórfico",
  mesomorph_ectomorph: "Mesomorfo-ectomorfo",
  meso_ectomorph: "Ectomorfo mesomórfico",
  balanced_ectomorph: "Ectomorfo balanceado",
  endo_ectomorph: "Ectomorfo endomórfico",
  ectomorph_endomorph: "Endomorfo ectomórfico",
  endomorph_ectomorph: "Endomorfo-ectomorfo",
};

// Clasificación según las 13 zonas del manual (basada en la dominancia de cada
// componente y la proximidad al punto central). Dos componentes se consideran
// iguales si difieren en menos de 0.5 unidades.
export function classifySomatotype(
  endo: number,
  meso: number,
  ecto: number,
): SomatotypeCategory {
  const eq = (a: number, b: number) => Math.abs(a - b) < 0.5;
  const max = Math.max(endo, meso, ecto);
  const min = Math.min(endo, meso, ecto);

  // Central: ningún componente difiere de los otros en más de una unidad.
  if (max - min <= 1) return "central";

  // Empates entre los dos componentes más altos (categorías "X-Y").
  if (eq(endo, meso) && endo >= ecto && meso >= ecto)
    return "mesomorph_endomorph";
  if (eq(meso, ecto) && meso >= endo && ecto >= endo)
    return "mesomorph_ectomorph";
  if (eq(endo, ecto) && endo >= meso && ecto >= meso)
    return "endomorph_ectomorph";

  // Endomorfia dominante.
  if (endo > meso && endo > ecto) {
    if (eq(meso, ecto)) return "balanced_endomorph";
    return meso > ecto ? "meso_endomorph" : "ectomorph_endomorph";
  }
  // Mesomorfia dominante.
  if (meso > endo && meso > ecto) {
    if (eq(endo, ecto)) return "balanced_mesomorph";
    return endo > ecto ? "endo_mesomorph" : "ecto_mesomorph";
  }
  // Ectomorfia dominante.
  if (eq(endo, meso)) return "balanced_ectomorph";
  return meso > endo ? "meso_ectomorph" : "endo_ectomorph";
}

export type SomatotypeFull = {
  endomorphy: number;
  mesomorphy: number;
  ectomorphy: number;
  coords: { x: number; y: number };
  category: SomatotypeCategory;
};

export type SomatotypeInputs = {
  tricepsMm: number | null;
  subscapularMm: number | null;
  supraspinalMm: number | null;
  humerusBiepicondylarCm: number | null;
  femurBiepicondylarCm: number | null;
  armContractedCm: number | null;
  calfCm: number | null;
  calfSkinfoldMm: number | null;
  heightCm: number | null;
  weightKg: number | null;
};

// Calcula los 3 componentes + coords + categoría. Devuelve null si falta algún
// dato obligatorio (no se puede estimar parcialmente el somatotipo completo).
export function computeSomatotype(
  input: SomatotypeInputs,
): SomatotypeFull | null {
  const {
    tricepsMm,
    subscapularMm,
    supraspinalMm,
    humerusBiepicondylarCm,
    femurBiepicondylarCm,
    armContractedCm,
    calfCm,
    calfSkinfoldMm,
    heightCm,
    weightKg,
  } = input;

  if (
    tricepsMm == null ||
    subscapularMm == null ||
    supraspinalMm == null ||
    humerusBiepicondylarCm == null ||
    femurBiepicondylarCm == null ||
    armContractedCm == null ||
    calfCm == null ||
    calfSkinfoldMm == null ||
    heightCm == null ||
    weightKg == null ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    return null;
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  const endo = round1(
    endomorphy(tricepsMm, subscapularMm, supraspinalMm, heightCm),
  );
  const meso = round1(
    mesomorphy(
      humerusBiepicondylarCm,
      femurBiepicondylarCm,
      armContractedCm,
      tricepsMm,
      calfCm,
      calfSkinfoldMm,
      heightCm,
    ),
  );
  const ecto = round1(ectomorphy(heightCm, weightKg));

  return {
    endomorphy: endo,
    mesomorphy: meso,
    ectomorphy: ecto,
    coords: somatochartCoords(endo, meso, ecto),
    category: classifySomatotype(endo, meso, ecto),
  };
}
