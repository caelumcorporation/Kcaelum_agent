// Cálculo del porcentaje de grasa corporal a partir de pliegues cutáneos.
//
// El profesional elige el método en Ajustes → Herramientas científicas
// (columna professionals.body_fat_method, migración 0056). Cada método
// declara qué pliegues necesita, de modo que la UI puede indicar al nutri
// qué medidas tomar.
//
// Métodos:
//   - Yuhasz: estima % grasa directamente de la sumatoria de 6 pliegues,
//     con coeficientes por sexo (orientativo, muy usado en deporte).
//   - Siri: convierte densidad corporal (BD) a % grasa (Siri, 1961).
//   - Brozek: convierte densidad corporal (BD) a % grasa (Brozek, 1963).
//   - Jackson-Pollock 3 (JP3): densidad corporal con 3 pliegues + Siri.
//   - Jackson-Pollock 7 (JP7): densidad corporal con 7 pliegues + Siri.
//
// Referencias:
//   Siri WE (1961). "Body composition from fluid spaces and density".
//   Brozek J et al. (1963). "Densitometric analysis of body composition".
//   Jackson AS, Pollock ML (1978, hombres) / Jackson, Pollock & Ward
//     (1980, mujeres). Ecuaciones de densidad corporal por pliegues.
//   Yuhasz MS (1974). Coeficientes para población deportiva.

// ───────────── tipos ─────────────

export type Sex = "male" | "female";

/**
 * Conjunto de pliegues cutáneos en milímetros. Todos opcionales: cada método
 * usa solo los que necesita. Los nombres siguen las columnas de measurements.
 */
export type Skinfolds = {
  /** Tríceps */
  triceps_mm?: number | null;
  /** Subescapular */
  subscapular_mm?: number | null;
  /** Bíceps */
  biceps_mm?: number | null;
  /** Suprailíaco / cresta ilíaca */
  suprailiac_mm?: number | null;
  /** Supraespinal */
  supraspinal_mm?: number | null;
  /** Abdominal */
  abdominal_mm?: number | null;
  /** Muslo frontal */
  thigh_mm?: number | null;
  /** Pantorrilla medial */
  calf_mm?: number | null;
  /** Axilar medio (ISAK 3 / JP7) */
  axilar_medial_mm?: number | null;
  /** Muslo medial (ISAK 3) */
  muslo_medial_mm?: number | null;
  /** Tórax / pectoral (ISAK 3 / JP7) */
  torax_mm?: number | null;
};

export const BODY_FAT_METHODS = [
  "yuhasz",
  "siri",
  "brozek",
  "jackson_pollock_3",
  "jackson_pollock_7",
  // Fórmulas adicionales seleccionables por paciente (migración 0072).
  "durnin_womersley",
  "faulkner",
  "carter",
] as const;

export type BodyFatMethod = (typeof BODY_FAT_METHODS)[number];

export const DEFAULT_BODY_FAT_METHOD: BodyFatMethod = "yuhasz";

// Métodos ofrecidos al PROFESIONAL en Ajustes → Herramientas científicas. Se
// mantiene acotado a los valores del CHECK de professionals.body_fat_method
// (migración 0056). Las fórmulas extra (Durnin-Womersley, Faulkner, Carter) se
// eligen por paciente (patients.body_fat_formula, migración 0072), no aquí.
export const PROFESSIONAL_BODY_FAT_METHODS = [
  "yuhasz",
  "siri",
  "brozek",
  "jackson_pollock_3",
  "jackson_pollock_7",
] as const;

// Fórmulas seleccionables por paciente (migración 0072). Todas parten de
// pliegues (ninguna requiere densidad corporal pre-estimada).
export const PATIENT_BODY_FAT_FORMULAS = [
  "yuhasz",
  "durnin_womersley",
  "jackson_pollock_3",
  "jackson_pollock_7",
  "faulkner",
  "carter",
] as const;

export type PatientBodyFatFormula = (typeof PATIENT_BODY_FAT_FORMULAS)[number];

export const DEFAULT_PATIENT_BODY_FAT_FORMULA: PatientBodyFatFormula = "yuhasz";

/** Convierte un valor desconocido en una fórmula de paciente válida. */
export function asPatientBodyFatFormula(value: unknown): PatientBodyFatFormula {
  return typeof value === "string" &&
    (PATIENT_BODY_FAT_FORMULAS as readonly string[]).includes(value)
    ? (value as PatientBodyFatFormula)
    : DEFAULT_PATIENT_BODY_FAT_FORMULA;
}

/** Convierte un valor desconocido en un método válido (default 'yuhasz'). */
export function asBodyFatMethod(value: unknown): BodyFatMethod {
  return typeof value === "string" &&
    (BODY_FAT_METHODS as readonly string[]).includes(value)
    ? (value as BodyFatMethod)
    : DEFAULT_BODY_FAT_METHOD;
}

/** Claves de pliegue que cada método puede requerir. */
export type SkinfoldKey = keyof Skinfolds;

/**
 * Metadatos de cada método: etiqueta, descripción corta y qué pliegues
 * requiere (por sexo cuando difiere). La UI los usa para mostrar al nutri
 * qué medidas tomar.
 */
export type BodyFatMethodMeta = {
  method: BodyFatMethod;
  label: string;
  short: string;
  /**
   * Pliegues requeridos. Si depende del sexo se declaran ambos juegos; si no,
   * `both` aplica a los dos. Vacío = el método no parte de pliegues (Siri /
   * Brozek toman densidad corporal directamente).
   */
  required: {
    both?: SkinfoldKey[];
    male?: SkinfoldKey[];
    female?: SkinfoldKey[];
  };
  /** true si el cálculo necesita la edad del paciente. */
  needsAge: boolean;
  /** true si parte de una densidad corporal ya conocida (Siri / Brozek). */
  needsBodyDensity: boolean;
};

/** Etiquetas legibles por pliegue (para listar qué medir). */
export const SKINFOLD_LABELS: Record<SkinfoldKey, string> = {
  triceps_mm: "Tríceps",
  subscapular_mm: "Subescapular",
  biceps_mm: "Bíceps",
  suprailiac_mm: "Suprailíaco",
  supraspinal_mm: "Supraespinal",
  abdominal_mm: "Abdominal",
  thigh_mm: "Muslo frontal",
  calf_mm: "Pantorrilla medial",
  axilar_medial_mm: "Axilar medio",
  muslo_medial_mm: "Muslo medial",
  torax_mm: "Tórax / pectoral",
};

// Pliegues del Yuhasz clásico (los 6 de la Σ6 Holway).
const YUHASZ_FIELDS: SkinfoldKey[] = [
  "triceps_mm",
  "subscapular_mm",
  "supraspinal_mm",
  "abdominal_mm",
  "thigh_mm",
  "calf_mm",
];

// Jackson-Pollock 3 pliegues.
const JP3_MALE: SkinfoldKey[] = ["torax_mm", "abdominal_mm", "thigh_mm"];
const JP3_FEMALE: SkinfoldKey[] = ["triceps_mm", "suprailiac_mm", "thigh_mm"];

// Jackson-Pollock 7 pliegues (mismos para ambos sexos).
const JP7_FIELDS: SkinfoldKey[] = [
  "torax_mm",
  "axilar_medial_mm",
  "triceps_mm",
  "subscapular_mm",
  "abdominal_mm",
  "suprailiac_mm",
  "thigh_mm",
];

// Durnin-Womersley (1974): Σ4 = bíceps + tríceps + subescapular + suprailíaco.
const DW_FIELDS: SkinfoldKey[] = [
  "biceps_mm",
  "triceps_mm",
  "subscapular_mm",
  "suprailiac_mm",
];

// Faulkner (1968): Σ4 = tríceps + subescapular + suprailíaco + abdominal.
const FAULKNER_FIELDS: SkinfoldKey[] = [
  "triceps_mm",
  "subscapular_mm",
  "suprailiac_mm",
  "abdominal_mm",
];

// Carter (modificación de Yuhasz): mismos 6 pliegues que Yuhasz (Σ6).
const CARTER_FIELDS: SkinfoldKey[] = YUHASZ_FIELDS;

export const BODY_FAT_METHOD_META: Record<BodyFatMethod, BodyFatMethodMeta> = {
  yuhasz: {
    method: "yuhasz",
    label: "Yuhasz",
    short: "Σ6 pliegues, coeficientes por sexo. Orientativo, muy usado en deporte.",
    required: { both: YUHASZ_FIELDS },
    needsAge: false,
    needsBodyDensity: false,
  },
  siri: {
    method: "siri",
    label: "Siri",
    short:
      "Convierte densidad corporal a % grasa (Siri, 1961). Requiere una densidad ya estimada.",
    required: {},
    needsAge: false,
    needsBodyDensity: true,
  },
  brozek: {
    method: "brozek",
    label: "Brozek",
    short:
      "Convierte densidad corporal a % grasa (Brozek, 1963). Requiere una densidad ya estimada.",
    required: {},
    needsAge: false,
    needsBodyDensity: true,
  },
  jackson_pollock_3: {
    method: "jackson_pollock_3",
    label: "Jackson-Pollock 3",
    short:
      "Densidad por 3 pliegues + Siri. Hombres: pectoral, abdominal y muslo. Mujeres: tríceps, suprailíaco y muslo.",
    required: { male: JP3_MALE, female: JP3_FEMALE },
    needsAge: true,
    needsBodyDensity: false,
  },
  jackson_pollock_7: {
    method: "jackson_pollock_7",
    label: "Jackson-Pollock 7",
    short:
      "Densidad por 7 pliegues + Siri: pectoral, axilar medio, tríceps, subescapular, abdominal, suprailíaco y muslo.",
    required: { both: JP7_FIELDS },
    needsAge: true,
    needsBodyDensity: false,
  },
  durnin_womersley: {
    method: "durnin_womersley",
    label: "Durnin-Womersley",
    short:
      "Densidad por 4 pliegues (bíceps, tríceps, subescapular, suprailíaco) con coeficientes por sexo y edad + Siri.",
    required: { both: DW_FIELDS },
    needsAge: true,
    needsBodyDensity: false,
  },
  faulkner: {
    method: "faulkner",
    label: "Faulkner",
    short:
      "Σ4 (tríceps, subescapular, suprailíaco, abdominal) × 0.153 + 5.783. Muy usada en deporte.",
    required: { both: FAULKNER_FIELDS },
    needsAge: false,
    needsBodyDensity: false,
  },
  carter: {
    method: "carter",
    label: "Carter",
    short:
      "Σ6 con coeficientes de Carter por sexo (modificación de Yuhasz). Mismos 6 pliegues que Yuhasz.",
    required: { both: CARTER_FIELDS },
    needsAge: false,
    needsBodyDensity: false,
  },
};

/** Devuelve la lista de pliegues que un método requiere para un sexo dado. */
export function requiredSkinfolds(
  method: BodyFatMethod,
  sex: Sex,
): SkinfoldKey[] {
  const req = BODY_FAT_METHOD_META[method].required;
  return [...(req.both ?? []), ...(sex === "male" ? (req.male ?? []) : (req.female ?? []))];
}

// ───────────── entrada del dispatcher ─────────────

export type BodyFatInput = {
  skinfolds?: Skinfolds;
  sex?: Sex | null;
  /** Edad en años (necesaria para Jackson-Pollock). */
  age?: number | null;
  /** Densidad corporal ya estimada (g/cm³), para Siri / Brozek. */
  bodyDensity?: number | null;
};

// ───────────── helpers ─────────────

function num(v: number | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Suma los pliegues pedidos; devuelve null si falta alguno. */
function sumOf(skinfolds: Skinfolds, keys: SkinfoldKey[]): number | null {
  let total = 0;
  for (const k of keys) {
    const v = num(skinfolds[k]);
    if (v == null) return null;
    total += v;
  }
  return total;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ───────────── conversores densidad → % grasa ─────────────

/** Siri (1961): %grasa = (4.95 / BD - 4.50) × 100. */
export function calculateSiri(bodyDensity: number | null | undefined): number | null {
  const bd = num(bodyDensity);
  if (bd == null) return null;
  return round1((4.95 / bd - 4.5) * 100);
}

/** Brozek (1963): %grasa = (4.57 / BD - 4.142) × 100. */
export function calculateBrozek(bodyDensity: number | null | undefined): number | null {
  const bd = num(bodyDensity);
  if (bd == null) return null;
  return round1((4.57 / bd - 4.142) * 100);
}

// ───────────── Yuhasz ─────────────

// Yuhasz: %grasa = Σ6 × factor + constante, distinto por sexo.
//   Hombres: %grasa = 0.097 × Σ6 + 3.64
//   Mujeres: %grasa = 0.143 × Σ6 + 4.56
// Σ6 = tríceps + subescapular + supraespinal + abdominal + muslo + pantorrilla.
export function calculateYuhasz(
  skinfolds: Skinfolds,
  sex: Sex,
  // Yuhasz no usa edad; el parámetro mantiene la firma homogénea con JP.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _age?: number | null,
): number | null {
  const sum = sumOf(skinfolds, YUHASZ_FIELDS);
  if (sum == null) return null;
  const fat = sex === "male" ? 0.097 * sum + 3.64 : 0.143 * sum + 4.56;
  return round1(fat);
}

// ───────────── Jackson-Pollock 3 ─────────────

// Densidad corporal con 3 pliegues (Jackson-Pollock).
//   Hombres (JP 1978): BD = 1.10938 − 0.0008267·Σ + 0.0000016·Σ²
//                            − 0.0002574·edad
//     donde Σ = pectoral + abdominal + muslo.
//   Mujeres (JPW 1980): BD = 1.0994921 − 0.0009929·Σ + 0.0000023·Σ²
//                            − 0.0001392·edad
//     donde Σ = tríceps + suprailíaco + muslo.
// Luego se convierte a % grasa con Siri.
export function calculateJacksonPollock3(
  skinfolds: Skinfolds,
  sex: Sex,
  age: number | null | undefined,
): number | null {
  const a = num(age);
  if (a == null) return null;
  const keys = sex === "male" ? JP3_MALE : JP3_FEMALE;
  const sum = sumOf(skinfolds, keys);
  if (sum == null) return null;

  const bd =
    sex === "male"
      ? 1.10938 - 0.0008267 * sum + 0.0000016 * sum * sum - 0.0002574 * a
      : 1.0994921 - 0.0009929 * sum + 0.0000023 * sum * sum - 0.0001392 * a;

  return calculateSiri(bd);
}

// ───────────── Jackson-Pollock 7 ─────────────

// Densidad corporal con 7 pliegues (Jackson-Pollock).
//   Σ = pectoral + axilar medio + tríceps + subescapular + abdominal
//       + suprailíaco + muslo.
//   Hombres: BD = 1.112 − 0.00043499·Σ + 0.00000055·Σ² − 0.00028826·edad
//   Mujeres: BD = 1.097 − 0.00046971·Σ + 0.00000056·Σ² − 0.00012828·edad
// Luego se convierte a % grasa con Siri.
export function calculateJacksonPollock7(
  skinfolds: Skinfolds,
  sex: Sex,
  age: number | null | undefined,
): number | null {
  const a = num(age);
  if (a == null) return null;
  const sum = sumOf(skinfolds, JP7_FIELDS);
  if (sum == null) return null;

  const bd =
    sex === "male"
      ? 1.112 - 0.00043499 * sum + 0.00000055 * sum * sum - 0.00028826 * a
      : 1.097 - 0.00046971 * sum + 0.00000056 * sum * sum - 0.00012828 * a;

  return calculateSiri(bd);
}

// ───────────── Durnin-Womersley ─────────────

// Durnin & Womersley (1974): densidad corporal a partir de log10(Σ4) con
// coeficientes (C, M) por sexo y banda de edad. Σ4 = bíceps + tríceps +
// subescapular + suprailíaco. Luego se convierte a % grasa con Siri.
//   BD = C − M × log10(Σ4)
type DwCoeff = { c: number; m: number };
function durninWomersleyCoeff(sex: Sex, age: number): DwCoeff {
  if (sex === "male") {
    if (age < 17) return { c: 1.1533, m: 0.0643 };
    if (age < 20) return { c: 1.162, m: 0.063 };
    if (age < 30) return { c: 1.1631, m: 0.0632 };
    if (age < 40) return { c: 1.1422, m: 0.0544 };
    if (age < 50) return { c: 1.162, m: 0.07 };
    return { c: 1.1715, m: 0.0779 };
  }
  if (age < 17) return { c: 1.1369, m: 0.0598 };
  if (age < 20) return { c: 1.1549, m: 0.0678 };
  if (age < 30) return { c: 1.1599, m: 0.0717 };
  if (age < 40) return { c: 1.1423, m: 0.0632 };
  if (age < 50) return { c: 1.1333, m: 0.0612 };
  return { c: 1.1339, m: 0.0645 };
}

export function calculateDurninWomersley(
  skinfolds: Skinfolds,
  sex: Sex,
  age: number | null | undefined,
): number | null {
  const a = num(age);
  if (a == null) return null;
  const sum = sumOf(skinfolds, DW_FIELDS);
  if (sum == null) return null;
  const { c, m } = durninWomersleyCoeff(sex, a);
  const bd = c - m * Math.log10(sum);
  return calculateSiri(bd);
}

// ───────────── Faulkner ─────────────

// Faulkner (1968): %grasa = Σ4 × 0.153 + 5.783, igual para ambos sexos.
// Σ4 = tríceps + subescapular + suprailíaco + abdominal.
export function calculateFaulkner(
  skinfolds: Skinfolds,
  // Faulkner no distingue por sexo ni edad; firma homogénea con el resto.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _sex?: Sex,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _age?: number | null,
): number | null {
  const sum = sumOf(skinfolds, FAULKNER_FIELDS);
  if (sum == null) return null;
  return round1(sum * 0.153 + 5.783);
}

// ───────────── Carter ─────────────

// Carter (modificación de Yuhasz): %grasa = Σ6 × factor + constante por sexo.
//   Hombres: %grasa = 0.1051 × Σ6 + 2.585
//   Mujeres: %grasa = 0.1548 × Σ6 + 3.580
// Σ6 = tríceps + subescapular + supraespinal + abdominal + muslo + pantorrilla.
export function calculateCarter(
  skinfolds: Skinfolds,
  sex: Sex,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _age?: number | null,
): number | null {
  const sum = sumOf(skinfolds, CARTER_FIELDS);
  if (sum == null) return null;
  const fat = sex === "male" ? 0.1051 * sum + 2.585 : 0.1548 * sum + 3.58;
  return round1(fat);
}

// ───────────── dispatcher ─────────────

/**
 * Calcula el % de grasa con el método indicado. Devuelve null si faltan los
 * datos requeridos (pliegues, edad o densidad según el método). Para Siri y
 * Brozek se espera `bodyDensity` en `input`.
 */
export function calculateBodyFat(
  method: BodyFatMethod,
  input: BodyFatInput,
): number | null {
  const skinfolds = input.skinfolds ?? {};
  const sex: Sex = input.sex === "female" ? "female" : "male";

  switch (method) {
    case "yuhasz":
      return calculateYuhasz(skinfolds, sex, input.age);
    case "siri":
      return calculateSiri(input.bodyDensity);
    case "brozek":
      return calculateBrozek(input.bodyDensity);
    case "jackson_pollock_3":
      return calculateJacksonPollock3(skinfolds, sex, input.age);
    case "jackson_pollock_7":
      return calculateJacksonPollock7(skinfolds, sex, input.age);
    case "durnin_womersley":
      return calculateDurninWomersley(skinfolds, sex, input.age);
    case "faulkner":
      return calculateFaulkner(skinfolds, sex, input.age);
    case "carter":
      return calculateCarter(skinfolds, sex, input.age);
    default: {
      // Exhaustividad: si se añade un método nuevo, TS marca este punto.
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}
