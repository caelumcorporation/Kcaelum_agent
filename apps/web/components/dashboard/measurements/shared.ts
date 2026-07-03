// Metadatos y helpers compartidos entre la lista de mediciones, la vista
// individual y la comparativa (BLOQUE B14). Centraliza qué columnas existen,
// cómo se agrupan y cómo se formatean para no repetir la lista en tres sitios.

// Columnas numéricas de la tabla `measurements` que cuentan como "una medida".
// El orden importa: define cómo se listan en la vista individual.
export const BASIC_FIELDS = [
  "weight_kg",
  "body_fat_percent",
  "muscle_mass_kg",
] as const;

export const PERIMETER_FIELDS = [
  "neck_cm",
  "chest_cm",
  "waist_cm",
  "hip_cm",
  "arm_cm",
  "forearm_cm",
  "thigh_cm",
  "calf_cm",
  "biceps_flexed_cm",
] as const;

export const SKINFOLD_FIELDS = [
  "triceps_skinfold_mm",
  "subscapular_skinfold_mm",
  "biceps_skinfold_mm",
  "suprailiac_skinfold_mm",
  "supraspinal_skinfold_mm",
  "abdominal_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
  "axilar_medial_skinfold_mm",
  "muslo_medial_skinfold_mm",
  "torax_skinfold_mm",
] as const;

export const DIAMETER_FIELDS = [
  "humerus_diameter_cm",
  "femur_diameter_cm",
] as const;

// Todas las columnas numéricas que cuentan para "N medidas".
export const ALL_NUMERIC_FIELDS = [
  ...BASIC_FIELDS,
  ...PERIMETER_FIELDS,
  ...SKINFOLD_FIELDS,
  ...DIAMETER_FIELDS,
] as const;

export type MeasurementNumericKey = (typeof ALL_NUMERIC_FIELDS)[number];

// Etiquetas legibles por columna.
export const FIELD_LABELS: Record<MeasurementNumericKey, string> = {
  weight_kg: "Peso",
  body_fat_percent: "% Grasa corporal",
  muscle_mass_kg: "Masa muscular",
  neck_cm: "Cuello",
  chest_cm: "Pecho",
  waist_cm: "Cintura",
  hip_cm: "Cadera",
  arm_cm: "Brazo",
  forearm_cm: "Antebrazo",
  thigh_cm: "Muslo",
  calf_cm: "Pantorrilla",
  biceps_flexed_cm: "Bíceps contraído",
  triceps_skinfold_mm: "Tríceps",
  subscapular_skinfold_mm: "Subescapular",
  biceps_skinfold_mm: "Bíceps",
  suprailiac_skinfold_mm: "Suprailíaco",
  supraspinal_skinfold_mm: "Supraespinal",
  abdominal_skinfold_mm: "Abdominal",
  thigh_skinfold_mm: "Muslo frontal",
  calf_skinfold_mm: "Pantorrilla medial",
  axilar_medial_skinfold_mm: "Axilar medio",
  muslo_medial_skinfold_mm: "Muslo medial",
  torax_skinfold_mm: "Tórax / pectoral",
  humerus_diameter_cm: "Húmero",
  femur_diameter_cm: "Fémur",
};

// Unidad de cada columna, derivada del sufijo del nombre.
export type FieldUnit = "kg" | "cm" | "mm" | "%";

export function unitOf(key: MeasurementNumericKey): FieldUnit {
  if (key === "body_fat_percent") return "%";
  if (key.endsWith("_kg")) return "kg";
  if (key.endsWith("_mm")) return "mm";
  return "cm";
}

// Una medición tal como la consume la UI: todas las columnas numéricas como
// `number | null`, más los campos de identificación.
export type MeasurementRow = {
  id: string;
  measured_at: string;
  notes: string | null;
  source: string | null;
} & Record<MeasurementNumericKey, number | null>;

// Cuenta cuántas columnas numéricas tienen valor (para "N medidas").
export function countFilledFields(m: Partial<Record<MeasurementNumericKey, number | null>>): number {
  return ALL_NUMERIC_FIELDS.reduce(
    (acc, key) => acc + (m[key] != null ? 1 : 0),
    0,
  );
}

// ───────────── formatters ─────────────

export function num(v: number | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function formatValue(
  value: number | null | undefined,
  unit: FieldUnit,
): string {
  const n = num(value);
  if (n == null) return "—";
  switch (unit) {
    case "kg":
      return `${n.toFixed(1)} kg`;
    case "cm":
      return `${n.toFixed(1)} cm`;
    case "mm":
      return `${n.toFixed(1)} mm`;
    case "%":
      return `${n.toFixed(1)}%`;
  }
}

export function formatField(
  m: Partial<Record<MeasurementNumericKey, number | null>>,
  key: MeasurementNumericKey,
): string {
  return formatValue(m[key], unitOf(key));
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatSource(s: string | null): string {
  if (!s) return "—";
  return (
    {
      professional: "Tú",
      patient: "App del paciente",
      daily_coach: "Daily Coach",
    }[s] ?? s
  );
}

// ───────────── índices clínicos ─────────────

// IMC = peso(kg) / talla(m)². Devuelve null si falta algún dato.
export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  const w = num(weightKg);
  const h = num(heightCm);
  if (w == null || h == null || h <= 0) return null;
  const m = h / 100;
  return Math.round((w / (m * m)) * 10) / 10;
}

// Clasificación OMS del IMC.
export function bmiLabel(bmi: number | null): string {
  if (bmi == null) return "—";
  if (bmi < 18.5) return "Bajo peso";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Sobrepeso";
  if (bmi < 35) return "Obesidad I";
  if (bmi < 40) return "Obesidad II";
  return "Obesidad III";
}

// Índice cintura/cadera. null si falta algún perímetro.
export function calculateWhr(
  waistCm: number | null | undefined,
  hipCm: number | null | undefined,
): number | null {
  const w = num(waistCm);
  const h = num(hipCm);
  if (w == null || h == null || h <= 0) return null;
  return Math.round((w / h) * 100) / 100;
}

// Índice cintura/talla.
export function calculateWhtr(
  waistCm: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  const w = num(waistCm);
  const h = num(heightCm);
  if (w == null || h == null || h <= 0) return null;
  return Math.round((w / h) * 100) / 100;
}

// Suma de un grupo de pliegues; null si no hay ninguno medido. Suma solo los
// que tienen valor (a diferencia de body-fat.ts, que exige todos).
export function sumSkinfolds(
  m: Partial<Record<MeasurementNumericKey, number | null>>,
): number | null {
  let total = 0;
  let any = false;
  for (const key of SKINFOLD_FIELDS) {
    const v = num(m[key]);
    if (v != null) {
      total += v;
      any = true;
    }
  }
  return any ? Math.round(total * 10) / 10 : null;
}
