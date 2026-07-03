"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { friendlyDbError } from "@/lib/errors";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";
import { createClient } from "@/lib/supabase/server";
import { isValidEmail } from "@/lib/validation";

// Edición inline desde el perfil (Lote C). Una sola acción genérica con
// allowlist de campos editables: cualquier campo fuera de la lista se rechaza.
// Devuelve un resultado serializable para que el componente cliente muestre el
// toast/error sin redirigir.

export type InlineEditResult = { ok: true } | { ok: false; error: string };

// Enums válidos (espejo de los CHECK del schema y de updatePatient).
const VALID_GENDERS = new Set(["female", "male", "other"]);
const VALID_DOCUMENT_TYPES = new Set(["dni", "ce", "passport", "other"]);
const VALID_INSURANCE_TYPES = new Set([
  "sis",
  "essalud",
  "eps",
  "particular",
  "none",
]);
const VALID_CIVIL_STATUS = new Set([
  "soltero",
  "casado",
  "conviviente",
  "divorciado",
  "viudo",
  "otro",
]);
const VALID_LANGUAGES = new Set(["es", "en", "qu"]);
const VALID_BODY_FAT_FORMULAS = new Set([
  "yuhasz",
  "durnin_womersley",
  "jackson_pollock_3",
  "jackson_pollock_7",
  "faulkner",
  "carter",
]);
const VALID_LEAN_MASS_FORMULAS = new Set([
  "boer",
  "james",
  "hume",
  "lee",
  "matiegka",
]);
const VALID_GOALS = new Set([
  "lose_weight",
  "gain_muscle",
  "maintain",
  "health",
  "sports",
]);

// Mapea etiqueta de objetivo (chips) al enum legacy `goal` para mantener vivo
// el motor adaptativo. Espejo del de actions.ts (updatePatient).
const GOAL_LABEL_TO_ENUM: Record<string, string> = {
  "bajar peso": "lose_weight",
  "ganar peso": "gain_muscle",
  "ganar masa muscular": "gain_muscle",
  "mejorar rendimiento deportivo": "sports",
  "mejorar relación con la comida": "health",
  "mejorar composición corporal": "maintain",
  "manejar condición clínica": "health",
  "educación nutricional": "health",
};

type FieldKind = "text" | "email" | "enum" | "number" | "date" | "chips";

type FieldSpec = {
  kind: FieldKind;
  /** Para enums: set permitido (lower-case). */
  allowed?: Set<string>;
  /** Para number: rango inclusivo. */
  min?: number;
  max?: number;
  /** Para text: longitud máxima. */
  maxLen?: number;
};

// Allowlist: solo estos campos se pueden editar inline.
const EDITABLE_FIELDS: Record<string, FieldSpec> = {
  // Identidad
  full_name: { kind: "text", maxLen: 200 },
  email: { kind: "email", maxLen: 200 },
  phone: { kind: "text", maxLen: 40 },
  whatsapp_number: { kind: "text", maxLen: 40 },
  birth_date: { kind: "date" },
  gender: { kind: "enum", allowed: VALID_GENDERS },
  occupation: { kind: "text", maxLen: 120 },
  document_type: { kind: "enum", allowed: VALID_DOCUMENT_TYPES },
  document_number: { kind: "text", maxLen: 40 },
  civil_status: { kind: "enum", allowed: VALID_CIVIL_STATUS },
  preferred_language: { kind: "enum", allowed: VALID_LANGUAGES },
  // Ajustes técnicos
  body_fat_formula: { kind: "enum", allowed: VALID_BODY_FAT_FORMULAS },
  lean_mass_formula: { kind: "enum", allowed: VALID_LEAN_MASS_FORMULAS },
  insurance_type: { kind: "enum", allowed: VALID_INSURANCE_TYPES },
  // Objetivo
  goal: { kind: "enum", allowed: VALID_GOALS },
  goals: { kind: "chips" },
  goal_other: { kind: "text", maxLen: 200 },
  target_weight_kg: { kind: "number", min: 0, max: 500 },
  motivation_score: { kind: "number", min: 0, max: 10 },
  // Empresa / origen
  referral_source: { kind: "text", maxLen: 120 },
  // Salud (clínicos sensibles · Lote 2 · Ficha clínica)
  allergies: { kind: "text", maxLen: 2000 },
  medical_conditions: { kind: "text", maxLen: 2000 },
  medications: { kind: "text", maxLen: 2000 },
  // Preferencias alimentarias (Lote 2 · Hábitos alimenticios)
  food_preferences: { kind: "text", maxLen: 2000 },
  food_dislikes: { kind: "text", maxLen: 2000 },
  food_restrictions: { kind: "text", maxLen: 2000 },
  // Estilo de vida (Lote 2 · tab Estilo de vida). Los enums se sirven como
  // texto: la UI restringe las opciones, pero las columnas son free-text.
  activity_level: { kind: "text", maxLen: 40 },
  sport_activity: { kind: "text", maxLen: 200 },
  sleep_hours: { kind: "number", min: 0, max: 24 },
  sleep_quality: { kind: "number", min: 0, max: 10 },
  stress_level: { kind: "number", min: 0, max: 10 },
  alcohol_frequency: { kind: "text", maxLen: 40 },
  tobacco_frequency: { kind: "text", maxLen: 40 },
  supplements_authorized: { kind: "text", maxLen: 2000 },
  // Antecedentes y objetivos (Lote 2 · Ficha clínica)
  family_history: { kind: "text", maxLen: 2000 },
  objective_timeframe: { kind: "text", maxLen: 200 },
  patient_goals: { kind: "text", maxLen: 2000 },
  previous_nutritional_treatments: { kind: "text", maxLen: 2000 },
};

// Normaliza y valida el valor según el tipo de campo. Devuelve el valor listo
// para Postgres o un mensaje de error.
function coerce(
  spec: FieldSpec,
  raw: string | string[] | null,
): { value: unknown } | { error: string } {
  switch (spec.kind) {
    case "chips": {
      const arr = Array.isArray(raw)
        ? raw.map((v) => String(v).trim()).filter(Boolean)
        : [];
      return { value: arr };
    }
    case "number": {
      if (raw == null || raw === "") return { value: null };
      const n = Number(raw);
      if (!Number.isFinite(n)) return { error: "Valor numérico no válido." };
      if (spec.min != null && n < spec.min)
        return { error: `El valor mínimo es ${spec.min}.` };
      if (spec.max != null && n > spec.max)
        return { error: `El valor máximo es ${spec.max}.` };
      return { value: n };
    }
    case "date": {
      if (raw == null || raw === "") return { value: null };
      const s = String(raw).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
        return { error: "Fecha no válida (usa aaaa-mm-dd)." };
      const d = new Date(s);
      if (Number.isNaN(d.getTime()))
        return { error: "Fecha no válida." };
      const year = d.getFullYear();
      if (year < 1900 || d > new Date())
        return { error: "Fecha fuera de rango." };
      return { value: s };
    }
    case "enum": {
      if (raw == null || raw === "") return { value: null };
      const v = String(raw).trim().toLowerCase();
      if (!spec.allowed?.has(v))
        return { error: "Valor no permitido para este campo." };
      return { value: v };
    }
    case "email": {
      if (raw == null || raw === "") return { value: null };
      const v = String(raw).trim();
      if (!isValidEmail(v)) return { error: "Correo no válido." };
      return { value: v };
    }
    case "text":
    default: {
      if (raw == null) return { value: null };
      const v = String(raw).trim();
      if (!v) return { value: null };
      if (spec.maxLen != null && v.length > spec.maxLen)
        return { error: `Máximo ${spec.maxLen} caracteres.` };
      return { value: v };
    }
  }
}

export async function updatePatientField(
  patientId: string,
  fieldName: string,
  newValue: string | string[] | null,
): Promise<InlineEditResult> {
  const spec = EDITABLE_FIELDS[fieldName];
  if (!spec) {
    return { ok: false, error: "Campo no editable inline." };
  }

  const coerced = coerce(spec, newValue);
  if ("error" in coerced) {
    return { ok: false, error: coerced.error };
  }

  // full_name es obligatorio: no permitir vaciarlo.
  if (fieldName === "full_name" && !coerced.value) {
    return { ok: false, error: "El nombre del paciente es obligatorio." };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }

  // Construye el patch. Para `goals` (chips) deriva además el enum legacy `goal`
  // del primer objetivo, igual que updatePatient, para no romper el motor.
  const patch: Record<string, unknown> = {
    [fieldName]: coerced.value,
    updated_at: new Date().toISOString(),
  };
  if (fieldName === "goals") {
    const labels = coerced.value as string[];
    const firstLabel = labels[0]?.toLowerCase();
    const derivedGoal = firstLabel ? GOAL_LABEL_TO_ENUM[firstLabel] : null;
    if (derivedGoal) patch.goal = derivedGoal;
  }

  const { error } = await supabase
    .from("patients")
    .update(patch)
    .eq("id", patientId);

  if (error) {
    return { ok: false, error: friendlyDbError(error, "el paciente") };
  }

  // Avisa al Daily Coach para que invalide su cache de la ficha (fire-and-forget).
  await notifyDailyCoach((dc) => dc.reloadPatient({ patient_id: patientId }));

  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true };
}
