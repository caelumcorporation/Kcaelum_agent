"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  type ParsedPersonalData,
  type Gender,
  type CivilStatus,
  type DocumentType,
} from "@/lib/import/almendra/personal-data";
import { parse as parseMealPlan } from "@/lib/import/almendra/meal-plan";

// ── Resultado común de las actions ──
export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export type MealPlanResult =
  | { ok: true; message: string; planId: string; mealCount: number }
  | { ok: false; error: string };

// Verifica ownership y devuelve el professional_id del paciente (que coincide
// con auth.uid() por el trigger handle_new_user). RLS de patients ya filtra por
// professional_id = auth.uid(): si no devuelve fila, no es del nutri o no existe.
async function getOwnedPatient(
  supabase: ReturnType<typeof createClient>,
  patientId: string,
): Promise<{ id: string; professional_id: string } | null> {
  const { data } = await supabase
    .from("patients")
    .select("id, professional_id")
    .eq("id", patientId)
    .maybeSingle();
  if (!data) return null;
  const row = data as { id: string; professional_id: string };
  return { id: row.id, professional_id: row.professional_id };
}

// Fecha de hoy en formato amigable DD/MM/AAAA para los encabezados de nota.
function todayLabel(): string {
  const d = new Date();
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

// Fecha ISO YYYY-MM-DD a N días desde hoy (UTC).
function isoDatePlusDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Inserta una nota estructurada en patient_notes. El título va como primera
// línea del cuerpo (la tabla solo tiene `body`, sin columna title/category).
async function insertMigrationNote(
  supabase: ReturnType<typeof createClient>,
  patientId: string,
  professionalId: string,
  title: string,
  content: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = `${title}\nMigrado de Almendra el ${todayLabel()}\n\n${content.trim()}`;
  const { error } = await supabase.from("patient_notes").insert({
    patient_id: patientId,
    professional_id: professionalId,
    author_name: "Importación Almendra",
    body,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// Whitelists para no escribir nunca columnas fuera de lo esperado, ni valores
// que rompan los CHECK del schema (0061).
const GENDERS: readonly Gender[] = ["male", "female", "other"];
const CIVIL_STATUSES: readonly CivilStatus[] = [
  "soltero",
  "casado",
  "conviviente",
  "divorciado",
  "viudo",
  "otro",
];
const DOC_TYPES: readonly DocumentType[] = ["dni", "ce", "passport", "other"];

// ════════════════════════════════════════════════════════════
// Sección 1 · Datos personales
// `fields` trae solo los campos que el nutri eligió sobrescribir (checkboxes
// del diff). Escribimos únicamente columnas reales de patients; `country` no
// tiene columna → se guarda como nota.
// ════════════════════════════════════════════════════════════
export async function updatePatientFromAlmendra(
  patientId: string,
  fields: Partial<ParsedPersonalData>,
): Promise<ActionResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const patient = await getOwnedPatient(supabase, patientId);
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const update: Record<string, string> = {};

  if (fields.full_name?.trim()) update.full_name = fields.full_name.trim();
  if (fields.gender && GENDERS.includes(fields.gender))
    update.gender = fields.gender;
  if (fields.birth_date?.trim()) update.birth_date = fields.birth_date.trim();
  if (fields.civil_status && CIVIL_STATUSES.includes(fields.civil_status))
    update.civil_status = fields.civil_status;
  if (fields.document_number?.trim())
    update.document_number = fields.document_number.trim();
  if (fields.document_type && DOC_TYPES.includes(fields.document_type))
    update.document_type = fields.document_type;
  if (fields.occupation?.trim()) update.occupation = fields.occupation.trim();
  if (fields.whatsapp_number?.trim())
    update.whatsapp_number = fields.whatsapp_number.trim();
  if (fields.email?.trim()) update.email = fields.email.trim();

  const wroteColumns = Object.keys(update).length;

  if (wroteColumns > 0) {
    const { error } = await supabase
      .from("patients")
      .update(update)
      .eq("id", patientId);
    if (error)
      return {
        ok: false,
        error: `No se pudo actualizar el paciente: ${error.message}`,
      };
  }

  // País de residencia: sin columna dedicada → nota.
  let wroteCountry = false;
  if (fields.country?.trim()) {
    const noteRes = await insertMigrationNote(
      supabase,
      patientId,
      patient.professional_id,
      "País de residencia (migrado de Almendra)",
      fields.country.trim(),
    );
    if (!noteRes.ok)
      return {
        ok: false,
        error: `No se pudo guardar el país como nota: ${noteRes.error}`,
      };
    wroteCountry = true;
  }

  if (wroteColumns === 0 && !wroteCountry)
    return { ok: false, error: "No se seleccionó ningún campo para guardar." };

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/edit`);

  const parts: string[] = [];
  if (wroteColumns > 0) parts.push(`${wroteColumns} campo(s)`);
  if (wroteCountry) parts.push("país (nota)");
  return { ok: true, message: `Actualizado: ${parts.join(" + ")}.` };
}

// ════════════════════════════════════════════════════════════
// Sección 3 · Objetivos
// goalText → patients.goal · target_weight_kg → columna numérica.
// ════════════════════════════════════════════════════════════
export async function updatePatientGoalsFromAlmendra(
  patientId: string,
  fields: { goalText?: string; target_weight_kg?: number },
): Promise<ActionResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const patient = await getOwnedPatient(supabase, patientId);
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const update: Record<string, string | number> = {};
  if (fields.goalText?.trim()) update.goal = fields.goalText.trim();
  if (
    typeof fields.target_weight_kg === "number" &&
    Number.isFinite(fields.target_weight_kg) &&
    fields.target_weight_kg > 0
  )
    update.target_weight_kg = fields.target_weight_kg;

  if (Object.keys(update).length === 0)
    return { ok: false, error: "No hay objetivos para guardar." };

  const { error } = await supabase
    .from("patients")
    .update(update)
    .eq("id", patientId);
  if (error)
    return {
      ok: false,
      error: `No se pudieron guardar los objetivos: ${error.message}`,
    };

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/edit`);
  return {
    ok: true,
    message: `Objetivos guardados (${Object.keys(update).length} campo(s)).`,
  };
}

// ════════════════════════════════════════════════════════════
// Sección 4 · Condiciones de salud → 1 nota estructurada
// ════════════════════════════════════════════════════════════
export async function importHealthConditionsFromAlmendra(
  patientId: string,
  rawText: string,
): Promise<ActionResult> {
  if (!rawText.trim())
    return { ok: false, error: "No hay condiciones de salud para guardar." };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const patient = await getOwnedPatient(supabase, patientId);
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const res = await insertMigrationNote(
    supabase,
    patientId,
    patient.professional_id,
    "Condiciones de salud (migrado de Almendra)",
    rawText,
  );
  if (!res.ok)
    return { ok: false, error: `No se pudo guardar la nota: ${res.error}` };

  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true, message: "Condiciones de salud guardadas como nota." };
}

// ════════════════════════════════════════════════════════════
// Sección 5 · Preferencias alimentarias → 1 nota estructurada
// ════════════════════════════════════════════════════════════
export async function importFoodPreferencesFromAlmendra(
  patientId: string,
  rawText: string,
): Promise<ActionResult> {
  if (!rawText.trim())
    return { ok: false, error: "No hay preferencias para guardar." };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const patient = await getOwnedPatient(supabase, patientId);
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const res = await insertMigrationNote(
    supabase,
    patientId,
    patient.professional_id,
    "Preferencias alimentarias (migrado de Almendra)",
    rawText,
  );
  if (!res.ok)
    return { ok: false, error: `No se pudo guardar la nota: ${res.error}` };

  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true, message: "Preferencias alimentarias guardadas como nota." };
}

// ════════════════════════════════════════════════════════════
// Sección 6 · Plan alimenticio vigente → meal_plans + meals (como texto)
// Re-parsea en el servidor (no confía en la estructura del cliente) y crea el
// plan + sus comidas. Devuelve el planId para el enlace "Ver plan".
// ════════════════════════════════════════════════════════════
export async function importMealPlanFromAlmendra(
  patientId: string,
  rawText: string,
): Promise<MealPlanResult> {
  if (!rawText.trim())
    return { ok: false, error: "Pega primero el plan copiado de Almendra." };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const patient = await getOwnedPatient(supabase, patientId);
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const parsed = parseMealPlan(rawText);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.parsed.meals.length === 0)
    return { ok: false, error: "No se detectó ninguna comida en el plan." };

  // 1) Crear el meal_plan cabecera.
  const { data: planData, error: planError } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: patientId,
      professional_id: patient.professional_id,
      title: `Plan migrado de Almendra ${todayLabel()}`,
      description:
        "Plan importado de Almendra como texto. Reemplaza los ítems por alimentos del catálogo cuando puedas.",
      format: "flexible",
      start_date: isoDatePlusDays(0),
      end_date: isoDatePlusDays(30),
      active: true,
      generated_by_ai: false,
    })
    .select("id")
    .single();

  if (planError || !planData)
    return {
      ok: false,
      error: `No se pudo crear el plan: ${planError?.message ?? "sin id"}`,
    };

  const planId = (planData as { id: string }).id;

  // 2) Crear las comidas (description con la lista de ítems en texto; la hora,
  //    si la hubo, va como primera línea ya que meals no tiene columna time).
  const mealRows = parsed.parsed.meals.map((m, idx) => {
    const description = m.time
      ? `Horario: ${m.time}\n${m.description}`
      : m.description;
    return {
      meal_plan_id: planId,
      meal_type: m.meal_type,
      name: m.name,
      description,
      order_index: idx,
    };
  });

  const { error: mealsError } = await supabase.from("meals").insert(mealRows);
  if (mealsError) {
    // Limpieza best-effort: borra el plan huérfano si fallaron las comidas.
    await supabase.from("meal_plans").delete().eq("id", planId);
    return {
      ok: false,
      error: `No se pudieron crear las comidas: ${mealsError.message}`,
    };
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/plans`);

  return {
    ok: true,
    message: `Plan creado con ${mealRows.length} comida(s).`,
    planId,
    mealCount: mealRows.length,
  };
}

// Sección 2 · Mediciones reusa las server actions de Fase 1 directamente
// (`../measurements/import-from-almendra/actions`): el componente de esa sección
// las importa de su ubicación original, sin re-exportar desde aquí.
