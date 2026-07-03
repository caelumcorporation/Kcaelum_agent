// Tipos compartidos del Armador de Planes v2.
//
// Los 5 builders (intercambios, flexible, estricto, texto, ia) viven en esta
// carpeta y comparten estos contratos. El shell (plans/builder/page.tsx) los
// lee desde searchParams y los pasa al builder y al sidebar.

export type BuilderFormat =
  | "intercambios"
  | "flexible"
  | "estricto"
  | "texto"
  | "ia";

export const BUILDER_FORMATS: BuilderFormat[] = [
  "intercambios",
  "flexible",
  "estricto",
  "texto",
  "ia",
];

export function isBuilderFormat(value: string | undefined): value is BuilderFormat {
  return (
    value === "intercambios" ||
    value === "flexible" ||
    value === "estricto" ||
    value === "texto" ||
    value === "ia"
  );
}

// Modo de entrada de macros en el selector de targets.
export type MacrosMode = "pct" | "grams" | "grams_per_kg";

// Origen de la base inicial del plan.
export type BaseSource = "blank" | "template" | "previous_plan";

// Estrategia de progresión multi-semana.
export type ProgressionStrategy = "lineal" | "ondulada" | "plateau";

// Targets calóricos + macros que el shell calcula/recibe y pasa a builders y
// al validador clínico. Los gramos son los valores finales (ya resueltos desde
// el modo de entrada).
export type PlanTargetsV2 = {
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

// Contexto clínico mínimo del paciente para el validador del sidebar.
export type PatientClinicalContext = {
  full_name: string;
  weight_kg: number | null;
  goal: string | null;
  // Condiciones / banderas que ajustan reglas (se completan en Lote F).
  is_athlete: boolean;
  medical_conditions: string | null;
  allergies: string | null;
};

// Metadatos comunes que todos los builders muestran en la toolbar.
export type BuilderMeta = {
  patientId: string;
  patientName: string;
  format: BuilderFormat;
};

export const BUILDER_FORMAT_LABEL: Record<BuilderFormat, string> = {
  intercambios: "Intercambios INTA",
  flexible: "Flexible (equivalencias)",
  estricto: "Estricto",
  texto: "Texto libre",
  ia: "Generar con IA",
};

// Badge corto que se muestra junto al título del plan según el formato.
export const BUILDER_FORMAT_BADGE: Record<BuilderFormat, string> = {
  intercambios: "INTA",
  flexible: "EQUIVALENCIAS",
  estricto: "LUN–DOM",
  texto: "PROSA",
  ia: "BETA",
};
