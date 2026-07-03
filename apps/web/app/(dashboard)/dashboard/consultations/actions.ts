"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// v3: cálculos antropométricos derivados (migración 0079) + somatotipo (0080).
import {
  computeAnthroDerived,
  sexFromGender,
} from "@/lib/anthropometry/calculations";
import { computeSomatotype } from "@/lib/anthropometry/somatotype";
import { createGoogleMeetLink } from "@/lib/consultations/google-meet";
import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { createPayPalOrder, PayPalPaymentError } from "@/lib/payments/paypal";
import { createClient } from "@/lib/supabase/server";

type DbClient = ReturnType<typeof createClient>;

// ─────────── helpers ───────────

function numOrNull(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function strOrNull(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  return t === "" ? null : t;
}

// v3: edad en años a partir de la fecha de nacimiento (para Watson TBW).
function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age >= 0 ? age : null;
}

async function markStep(
  supabase: DbClient,
  consultationId: string,
  key: string,
) {
  const { data } = await supabase
    .from("consultations")
    .select("steps_completed")
    .eq("id", consultationId)
    .maybeSingle();
  const steps = (data?.steps_completed as Record<string, boolean>) ?? {};
  steps[key] = true;
  await supabase
    .from("consultations")
    .update({ steps_completed: steps })
    .eq("id", consultationId);
}

// ─────────── iniciar consulta ───────────

export async function startConsultation(patientId: string, formData: FormData) {
  const type = String(formData.get("type") ?? "");
  if (!["virtual", "presencial", "domicilio", "cuestionario"].includes(type)) {
    redirect(
      `/dashboard/patients/${patientId}?error=${encodeURIComponent("Selecciona un tipo de consulta")}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const startedAt = new Date().toISOString();
  let videoApp: string | null = null;

  const insert: Record<string, unknown> = {
    patient_id: patientId,
    professional_id: user.id,
    type,
    status: "in_progress",
    started_at: startedAt,
    internal_notes: strOrNull(formData, "internal_notes"),
  };

  if (type === "virtual") {
    videoApp = String(formData.get("video_app") ?? "meet");
    insert.video_app = videoApp;
  } else if (type === "domicilio") {
    insert.domicile_address = strOrNull(formData, "domicile_address");
  }

  const { data, error } = await supabase
    .from("consultations")
    .insert(insert)
    .select("id")
    .single();

  if (error || !data) {
    redirect(
      `/dashboard/patients/${patientId}?error=${encodeURIComponent(error?.message ?? "No se pudo iniciar la consulta")}`,
    );
  }

  // Sella el contacto con el paciente (alimenta el widget de seguimiento).
  // Best-effort: si la columna 0062 aún no existe, no bloquea la creación.
  await supabase
    .from("patients")
    .update({ last_contacted_at: startedAt })
    .eq("id", patientId);

  // Consulta virtual con Google Meet: intenta generar el enlace al iniciar.
  // Best-effort — si Google no está vinculado o el Calendar falla, la consulta
  // queda sin link y el nutri puede generarlo luego desde el workspace.
  if (type === "virtual" && videoApp === "meet") {
    const { data: p } = await supabase
      .from("patients")
      .select("full_name")
      .eq("id", patientId)
      .maybeSingle();
    const fullName =
      typeof p?.full_name === "string" && p.full_name.trim() !== ""
        ? p.full_name
        : "Paciente";
    const meet = await createGoogleMeetLink(supabase, user.id, {
      patientName: fullName,
      startISO: startedAt,
      consultationId: data.id,
    });
    if (meet.ok) {
      await supabase
        .from("consultations")
        .update({ video_link: meet.meetLink })
        .eq("id", data.id);
    }
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/consultations/${data.id}`);
}

// ─────────── generar enlace de Meet manualmente ───────────

// Genera el enlace de Google Meet para una consulta virtual ya iniciada. Útil
// cuando no se pudo crear al inicio (Google no vinculado entonces) o el nutri
// vinculó Google después. Setea consultations.video_link y revalida la página.
export async function generateMeetForConsultation(consultationId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: consultation } = await supabase
    .from("consultations")
    .select("id, patient_id, type, started_at")
    .eq("id", consultationId)
    .maybeSingle();

  if (!consultation) {
    redirect(
      `/dashboard/consultations/${consultationId}?error=${encodeURIComponent("No se encontró la consulta")}`,
    );
  }

  const { data: p } = await supabase
    .from("patients")
    .select("full_name")
    .eq("id", consultation.patient_id)
    .maybeSingle();
  const fullName =
    typeof p?.full_name === "string" && p.full_name.trim() !== ""
      ? p.full_name
      : "Paciente";

  const meet = await createGoogleMeetLink(supabase, user.id, {
    patientName: fullName,
    startISO: consultation.started_at ?? new Date().toISOString(),
    consultationId,
  });

  if (!meet.ok) {
    const msg =
      meet.reason === "google_no_vinculado"
        ? "Vincula Google Calendar en Ajustes."
        : "No se pudo generar el enlace de Meet. Inténtalo de nuevo.";
    redirect(
      `/dashboard/consultations/${consultationId}?error=${encodeURIComponent(msg)}`,
    );
  }

  await supabase
    .from("consultations")
    .update({ video_link: meet.meetLink })
    .eq("id", consultationId);

  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(`/dashboard/consultations/${consultationId}?ok=meet`);
}

// ─────────── notas flotantes (autoguardado silencioso) ───────────

// Guarda las notas de la consulta en consultations.internal_notes. No
// revalida ni redirige: el autoguardado corre cada pocos segundos mientras
// el nutri escribe y no debe disrupcionar la UI. Devuelve la marca de tiempo
// del guardado para el indicador "Guardado hace X seg".
export async function saveConsultationNotes(
  consultationId: string,
  text: string,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const value = text.trim() === "" ? null : text;
  await supabase
    .from("consultations")
    .update({ internal_notes: value })
    .eq("id", consultationId);

  return { savedAt: new Date().toISOString() };
}

// ─────────── tareas de la consulta (autoguardado silencioso) ───────────

// Guarda la lista de tareas (paciente o profesional) en su columna (migración
// 0076). Mismo patrón que saveConsultationNotes: no revalida ni redirige. Si la
// migración no se aplicó, Supabase devuelve 42703 sin lanzar (no rompe la UI).
export async function saveConsultationTasksPatient(
  consultationId: string,
  text: string,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const value = text.trim() === "" ? null : text;
  await supabase
    .from("consultations")
    .update({ tasks_patient: value })
    .eq("id", consultationId);
  return { savedAt: new Date().toISOString() };
}

export async function saveConsultationTasksProfessional(
  consultationId: string,
  text: string,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const value = text.trim() === "" ? null : text;
  await supabase
    .from("consultations")
    .update({ tasks_professional: value })
    .eq("id", consultationId);
  return { savedAt: new Date().toISOString() };
}

// ─────────── paso 1: anamnesis ───────────

export async function saveAnamnesis(
  consultationId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const anamnesis = strOrNull(formData, "anamnesis_text");
  const compliance = numOrNull(formData, "reported_compliance");
  const medicationChanges = strOrNull(formData, "medication_changes");
  const symptoms = formData.getAll("symptoms").map(String);

  const { data } = await supabase
    .from("consultations")
    .select("steps_completed")
    .eq("id", consultationId)
    .maybeSingle();
  const steps = (data?.steps_completed as Record<string, unknown>) ?? {};
  steps.anamnesis = true;
  steps.anamnesis_data = {
    reported_compliance: compliance,
    symptoms,
    medication_changes: medicationChanges,
  };

  await supabase
    .from("consultations")
    .update({ anamnesis_text: anamnesis, steps_completed: steps })
    .eq("id", consultationId);

  // Persiste el override del toggle "¿primera consulta?" → control. Update
  // separado y tolerante: si la migración 0051 aún no se aplicó, la columna
  // no existe y este update es un no-op sin romper el guardado del relato.
  await supabase
    .from("consultations")
    .update({ is_first_visit: false })
    .eq("id", consultationId);

  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(`/dashboard/consultations/${consultationId}?step=1&saved=anamnesis`);
}

// Autoguardado silencioso de la anamnesis de control (seguimiento). Persiste el
// relato y los datos estructurados sin marcar el paso completo ni redirigir, para
// que nada se pierda al cambiar de paso o recargar. El guardado explícito
// (saveAnamnesis) sigue marcando el paso y avanzando.
export async function autosaveConsultationAnamnesis(
  consultationId: string,
  data: {
    anamnesis_text: string | null;
    reported_compliance: number | null;
    medication_changes: string | null;
    symptoms: string[];
  },
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: row } = await supabase
    .from("consultations")
    .select("steps_completed")
    .eq("id", consultationId)
    .maybeSingle();
  const steps = (row?.steps_completed as Record<string, unknown>) ?? {};
  steps.anamnesis_data = {
    reported_compliance: data.reported_compliance,
    symptoms: data.symptoms,
    medication_changes: data.medication_changes,
  };

  await supabase
    .from("consultations")
    .update({
      anamnesis_text:
        data.anamnesis_text && data.anamnesis_text.trim() !== ""
          ? data.anamnesis_text
          : null,
      steps_completed: steps,
    })
    .eq("id", consultationId);

  return { savedAt: new Date().toISOString() };
}

// ─────────── paso 1 (primera consulta): anamnesis extendida ───────────

function arrOrNull(formData: FormData, key: string): string[] | null {
  const vals = formData.getAll(key).map(String).filter(Boolean);
  return vals.length > 0 ? vals : null;
}

function joinOrNull(arr: string[] | null | undefined): string | null {
  if (!arr || arr.length === 0) return null;
  return arr.join(", ");
}

// B7: lee la "Alimentación típica" como estructura de comidas (jsonb). El form
// envía un hidden `typical_meals_json` con un array [{id,name,time,description}].
// Compat: si solo llega el viejo `typical_meals` (string legacy), lo respeta.
type TypicalMeal = {
  id: string;
  name: string;
  time: string;
  description: string;
};

function typicalMealsOrLegacy(
  formData: FormData,
): TypicalMeal[] | string | null {
  const raw = formData.get("typical_meals_json");
  if (typeof raw === "string" && raw.trim() !== "") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item, i): TypicalMeal => {
          const obj =
            item != null && typeof item === "object"
              ? (item as Record<string, unknown>)
              : {};
          return {
            id:
              typeof obj.id === "string" && obj.id !== ""
                ? obj.id
                : `meal-${i}`,
            name: typeof obj.name === "string" ? obj.name : `Comida ${i + 1}`,
            time: typeof obj.time === "string" ? obj.time : "",
            description:
              typeof obj.description === "string" ? obj.description : "",
          };
        });
      }
    } catch {
      // JSON inválido: cae al legacy más abajo.
    }
  }
  // Compat con el viejo Textarea único.
  return strOrNull(formData, "typical_meals");
}

// B13: propaga la anamnesis de primera consulta a las columnas canónicas de
// patients para que la ficha clínica deje de mostrar "—". Solo escribe campos
// con valor (no pisa datos previos del paciente si el nutri dejó algo en
// blanco). Separa en dos updates: el núcleo usa columnas de 0001 (siempre
// seguras); el extra usa columnas de 0066 (tolerante: si la migración no se
// aplicó, supabase-js devuelve error sin lanzar y el guardado base no se rompe).
async function propagateAnamnesisToPatient(
  supabase: DbClient,
  patientId: string,
  data: {
    conditions?: string[];
    allergies?: string[];
    medications?: string | null;
    foodPreferences?: string | null;
    foodDislikes?: string | null;
    familyHistory?: string[] | null;
    lifestyle: {
      exercise_level?: string | null;
      sleep_hours?: number | null;
      sleep_quality?: number | null;
      stress?: number | null;
      alcohol?: string | null;
      tobacco?: string | null;
    };
    previousTreatments?: string | null;
    patientGoals?: string | null;
    timeframe?: string | null;
  },
) {
  const core: Record<string, unknown> = {};
  const cond = joinOrNull(data.conditions);
  const alle = joinOrNull(data.allergies);
  if (cond) core.medical_conditions = cond;
  if (alle) core.allergies = alle;
  if (data.medications) core.medications = data.medications;
  if (data.foodPreferences) core.food_preferences = data.foodPreferences;
  if (data.foodDislikes) core.food_dislikes = data.foodDislikes;
  if (Object.keys(core).length > 0) {
    await supabase.from("patients").update(core).eq("id", patientId);
  }

  const extra: Record<string, unknown> = {};
  const fam = joinOrNull(data.familyHistory ?? undefined);
  if (fam) extra.family_history = fam;
  if (data.lifestyle.exercise_level)
    extra.activity_level = data.lifestyle.exercise_level;
  if (data.lifestyle.sleep_hours != null)
    extra.sleep_hours = data.lifestyle.sleep_hours;
  if (data.lifestyle.sleep_quality != null)
    extra.sleep_quality = data.lifestyle.sleep_quality;
  if (data.lifestyle.stress != null) extra.stress_level = data.lifestyle.stress;
  if (data.lifestyle.alcohol) extra.alcohol_frequency = data.lifestyle.alcohol;
  if (data.lifestyle.tobacco) extra.tobacco_frequency = data.lifestyle.tobacco;
  if (data.previousTreatments)
    extra.previous_nutritional_treatments = data.previousTreatments;
  if (data.patientGoals) extra.patient_goals = data.patientGoals;
  if (data.timeframe) extra.objective_timeframe = data.timeframe;
  if (Object.keys(extra).length > 0) {
    await supabase.from("patients").update(extra).eq("id", patientId);
  }
}

// Persistencia compartida entre el guardado explícito ("Guardar y continuar") y
// el autoguardado. markComplete marca el paso anamnesis como terminado (solo en
// el guardado explícito).
async function persistFirstConsult(
  supabase: DbClient,
  consultationId: string,
  formData: FormData,
  markComplete: boolean,
): Promise<{ motivo: string | null }> {
  const motivo = strOrNull(formData, "first_visit_motivo");

  const medicalHistory = {
    conditions: arrOrNull(formData, "conditions") ?? [],
    allergies: arrOrNull(formData, "allergies") ?? [],
    medications: strOrNull(formData, "medications"),
    hospitalizations: strOrNull(formData, "hospitalizations"),
    // Texto libre + contexto de alergias (bugs #11/#12, columnas 0075).
    medical_history_text: strOrNull(formData, "medical_history"),
    allergies_context: strOrNull(formData, "allergies_context"),
  };
  const lifestyle = {
    typical_meals: typicalMealsOrLegacy(formData),
    exercise_level: strOrNull(formData, "exercise_level"),
    sleep_hours: numOrNull(formData, "sleep_hours"),
    sleep_quality: numOrNull(formData, "sleep_quality"),
    stress: numOrNull(formData, "stress"),
    alcohol: strOrNull(formData, "alcohol"),
    tobacco: strOrNull(formData, "tobacco"),
  };

  const { data: row } = await supabase
    .from("consultations")
    .select("steps_completed, patient_id")
    .eq("id", consultationId)
    .maybeSingle();
  const steps = (row?.steps_completed as Record<string, unknown>) ?? {};
  if (markComplete) steps.anamnesis = true;

  await supabase
    .from("consultations")
    .update({
      is_first_visit: true,
      first_visit_motivo: motivo,
      first_visit_medical_history: medicalHistory,
      first_visit_family_history: arrOrNull(formData, "family_history"),
      first_visit_lifestyle: lifestyle,
      first_visit_previous_treatments: strOrNull(
        formData,
        "first_visit_previous_treatments",
      ),
      // Bug #12: ahora se captura como chips multi-select. Persistimos como
      // string CSV ("Bajar peso, Ganar masa muscular") para no romper la
      // columna text actual.
      first_visit_patient_goals: joinOrNull(
        arrOrNull(formData, "first_visit_patient_goals"),
      ),
      first_visit_expectations_timeframe: strOrNull(
        formData,
        "first_visit_expectations_timeframe",
      ),
      // Refleja el motivo en anamnesis_text para vistas que solo leen ese campo.
      anamnesis_text: motivo,
      steps_completed: steps,
    })
    .eq("id", consultationId);

  if (row?.patient_id) {
    await propagateAnamnesisToPatient(supabase, row.patient_id as string, {
      conditions: medicalHistory.conditions,
      allergies: medicalHistory.allergies,
      medications: medicalHistory.medications,
      foodPreferences: strOrNull(formData, "food_preferences"),
      foodDislikes: strOrNull(formData, "food_dislikes"),
      familyHistory: arrOrNull(formData, "family_history"),
      lifestyle,
      previousTreatments: strOrNull(
        formData,
        "first_visit_previous_treatments",
      ),
      patientGoals: joinOrNull(arrOrNull(formData, "first_visit_patient_goals")),
      timeframe: strOrNull(formData, "first_visit_expectations_timeframe"),
    });
    // Historia médica libre + contexto de alergias (bugs #11/#12). Update
    // propio y tolerante: si las columnas 0075 aún no existen, Supabase
    // devuelve 42703 sin lanzar y el resto de la anamnesis queda guardado.
    const patientClinical: Record<string, unknown> = {};
    if (medicalHistory.medical_history_text)
      patientClinical.medical_history = medicalHistory.medical_history_text;
    if (medicalHistory.allergies_context)
      patientClinical.allergies_context = medicalHistory.allergies_context;
    if (Object.keys(patientClinical).length > 0) {
      await supabase
        .from("patients")
        .update(patientClinical)
        .eq("id", row.patient_id as string);
    }

    // Modo deportista (B25): si la anamnesis marca al paciente como deportista,
    // upsertamos el perfil deportivo + el flag is_athlete. Tolerante a esquema.
    await persistAthleteFromConsult(
      supabase,
      row.patient_id as string,
      formData,
    );
  }

  return { motivo };
}

const VALID_ATHLETE_LEVELS = new Set([
  "recreational",
  "amateur",
  "semi_pro",
  "pro",
]);
const VALID_ATHLETE_PHASES = new Set([
  "off_season",
  "pre_season",
  "competition",
  "recovery",
  "peak_week",
]);

// Persiste el toggle "¿Es deportista?" de la anamnesis: actualiza is_athlete
// (tolerante si la columna 0071 no existe) y, cuando es deportista, upserta los
// datos mínimos en athlete_profiles. Solo escribe campos cuando vienen llenos
// para no pisar un perfil más completo creado desde la ficha.
async function persistAthleteFromConsult(
  supabase: DbClient,
  patientId: string,
  formData: FormData,
): Promise<void> {
  const raw = formData.get("is_athlete");
  // Si el form no envió el flag (consulta legacy), no tocamos nada.
  if (typeof raw !== "string") return;
  const isAthlete = raw === "true";

  // Flag en patients (tolerante a columna inexistente: code 42703).
  const { error: flagError } = await supabase
    .from("patients")
    .update({ is_athlete: isAthlete, updated_at: new Date().toISOString() })
    .eq("id", patientId);
  if (flagError && flagError.code !== "42703") {
    // No bloqueamos la anamnesis por un fallo de este flag.
    console.error("[consulta] is_athlete update", flagError);
  }

  if (!isAthlete) return;

  const sportRaw = strOrNull(formData, "athlete_sport");
  const levelRaw = strOrNull(formData, "athlete_level");
  const phaseRaw = strOrNull(formData, "athlete_phase");
  const level =
    levelRaw && VALID_ATHLETE_LEVELS.has(levelRaw) ? levelRaw : null;
  const phase =
    phaseRaw && VALID_ATHLETE_PHASES.has(phaseRaw) ? phaseRaw : null;
  const yearsTraining = numOrNull(formData, "athlete_years_training");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: existing } = await supabase
    .from("athlete_profiles")
    .select("id")
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (sportRaw != null) patch.sport = sportRaw;
    if (level != null) patch.level = level;
    if (phase != null) patch.phase = phase;
    if (yearsTraining != null) patch.years_training = yearsTraining;
    await supabase
      .from("athlete_profiles")
      .update(patch)
      .eq("id", existing.id);
  } else {
    await supabase.from("athlete_profiles").insert({
      professional_id: user.id,
      patient_id: patientId,
      sport: sportRaw,
      level,
      phase,
      years_training: yearsTraining,
    });
  }
}

export async function saveFirstConsultAnamnesis(
  consultationId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const motivo = strOrNull(formData, "first_visit_motivo");
  if (!motivo) {
    redirect(
      `/dashboard/consultations/${consultationId}?step=0&error=${encodeURIComponent("El motivo de consulta es obligatorio")}`,
    );
  }

  await persistFirstConsult(supabase, consultationId, formData, true);

  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(`/dashboard/consultations/${consultationId}?step=1&saved=anamnesis`);
}

// B13: autoguardado silencioso de la anamnesis de primera consulta. No exige
// motivo, no marca el paso completo, no redirige. Propaga a la ficha del
// paciente igual que el guardado explícito para que nada se pierda entre tabs.
export async function autosaveFirstConsultAnamnesis(
  consultationId: string,
  formData: FormData,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  await persistFirstConsult(supabase, consultationId, formData, false);
  return { savedAt: new Date().toISOString() };
}

// Pre-llena los campos NULL de la anamnesis de primera consulta desde un
// cuestionario de onboarding completado + datos estructurados del paciente.
export async function prefillFromOnboardingResponse(
  consultationId: string,
  responseId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: current } = await supabase
    .from("consultations")
    .select(
      "patient_id, first_visit_motivo, first_visit_medical_history, first_visit_patient_goals, first_visit_lifestyle",
    )
    .eq("id", consultationId)
    .maybeSingle();

  const { data: resp } = await supabase
    .from("onboarding_responses")
    .select("responses")
    .eq("id", responseId)
    .maybeSingle();

  const responses = (resp?.responses as Record<string, unknown>) ?? {};

  // Busca un valor por coincidencia difusa de clave (recursivo sobre el JSONB).
  const findByKey = (needles: string[]): string | null => {
    let found: string | null = null;
    const walk = (obj: unknown) => {
      if (found || obj == null || typeof obj !== "object") return;
      for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
        const key = k.toLowerCase();
        if (
          needles.some((n) => key.includes(n)) &&
          (typeof v === "string" || typeof v === "number") &&
          String(v).trim() !== ""
        ) {
          found = String(v);
          return;
        }
        if (v && typeof v === "object") walk(v);
      }
    };
    walk(responses);
    return found;
  };

  const update: Record<string, unknown> = {};

  if (!current?.first_visit_motivo) {
    const motivo = findByKey(["motiv", "razon", "consulta"]);
    if (motivo) update.first_visit_motivo = motivo;
  }
  if (!current?.first_visit_patient_goals) {
    const goals = findByKey(["objetivo", "meta", "lograr", "espera"]);
    if (goals) update.first_visit_patient_goals = goals;
  }

  // Historia médica desde columnas estructuradas del paciente (solo si vacía).
  const mh = current?.first_visit_medical_history as Record<
    string,
    unknown
  > | null;
  if (!mh || Object.keys(mh).length === 0) {
    if (current?.patient_id) {
      const { data: p } = await supabase
        .from("patients")
        .select("allergies, medical_conditions, medications")
        .eq("id", current.patient_id)
        .maybeSingle();
      if (p && (p.allergies || p.medical_conditions || p.medications)) {
        update.first_visit_medical_history = {
          conditions: p.medical_conditions ? [p.medical_conditions] : [],
          allergies: p.allergies ? [p.allergies] : [],
          medications: p.medications ?? null,
          hospitalizations: null,
        };
      }
    }
  }

  if (Object.keys(update).length > 0) {
    await supabase
      .from("consultations")
      .update(update)
      .eq("id", consultationId);
  }

  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(
    `/dashboard/consultations/${consultationId}?step=0&saved=prefill`,
  );
}

// ─────────── paso 2: mediciones ───────────

const BASIC_NUMERIC = [
  "weight_kg",
  "body_fat_percent",
  "muscle_mass_kg",
  "waist_cm",
  "hip_cm",
  "arm_cm",
] as const;
const ANTHRO_NUMERIC = [
  "triceps_skinfold_mm",
  "subscapular_skinfold_mm",
  "biceps_skinfold_mm",
  "suprailiac_skinfold_mm",
  "supraspinal_skinfold_mm",
  "abdominal_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
  // Pliegues extra ISAK 3 (migración 0057)
  "axilar_medial_skinfold_mm",
  "muslo_medial_skinfold_mm",
  "torax_skinfold_mm",
  "chest_cm",
  "forearm_cm",
  "thigh_cm",
  "calf_cm",
  "neck_cm",
  "humerus_diameter_cm",
  "femur_diameter_cm",
  "biceps_flexed_cm",
] as const;

// Núcleo de persistencia de una medición, compartido entre el guardado
// explícito y el autoguardado. `get(key)` devuelve el valor crudo de un campo.
// Si `measurementId` es null INSERTA una fila nueva; si trae id, ACTUALIZA esa
// misma fila (clave para el autoguardado: un solo row por consulta, no uno por
// pulsación). Devuelve el id resultante para que el autoguardado lo recicle.
async function persistMeasurementCore(
  supabase: DbClient,
  patientId: string,
  get: (key: string) => string | null,
  measurementId: string | null,
): Promise<{ measurementId: string | null }> {
  const num = (key: string): number | null => {
    const raw = get(key);
    if (raw == null || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const allNumeric = [...BASIC_NUMERIC, ...ANTHRO_NUMERIC];
  const heightCm = num("height_cm");
  const hasAny = heightCm != null || allNumeric.some((k) => num(k) !== null);

  let resultId = measurementId;

  if (hasAny) {
    const numericPayload: Record<string, unknown> = {};
    allNumeric.forEach((k) => {
      numericPayload[k] = num(k);
    });

    if (measurementId) {
      // UPDATE de la fila existente (autoguardado recurrente).
      const payload: Record<string, unknown> = { ...numericPayload };
      if (heightCm != null) payload.height_cm = heightCm;
      const { error } = await supabase
        .from("measurements")
        .update(payload)
        .eq("id", measurementId);
      if (error?.code === "42703" && "height_cm" in payload) {
        delete payload.height_cm;
        await supabase
          .from("measurements")
          .update(payload)
          .eq("id", measurementId);
      }
      resultId = measurementId;
    } else {
      // INSERT de la primera fila. Talla por medición (columna 0073). Insert
      // tolerante: si la columna aún no existe, reintenta sin ella.
      const payload: Record<string, unknown> = {
        patient_id: patientId,
        measured_at: new Date().toISOString().slice(0, 10),
        source: "professional",
        ...numericPayload,
      };
      if (heightCm != null) payload.height_cm = heightCm;
      let { data: inserted, error } = await supabase
        .from("measurements")
        .insert(payload)
        .select("id")
        .single();
      if (error?.code === "42703" && "height_cm" in payload) {
        delete payload.height_cm;
        ({ data: inserted, error } = await supabase
          .from("measurements")
          .insert(payload)
          .select("id")
          .single());
      }
      resultId = (inserted as { id?: string } | null)?.id ?? null;
    }

    // v3: persiste derivados antropométricos (0079) + somatotipo (0080). Lee
    // sexo/edad/talla de la ficha para completar fórmulas. Tolerante: si las
    // columnas no existen, reintenta solo con los derivados o ignora el UPDATE.
    if (resultId) {
      const { data: patientRow } = await supabase
        .from("patients")
        .select("gender, birth_date, height_cm")
        .eq("id", patientId)
        .maybeSingle();
      const effHeight =
        heightCm ??
        (patientRow?.height_cm != null ? Number(patientRow.height_cm) : null);
      const derived = computeAnthroDerived({
        sex: sexFromGender(patientRow?.gender as string | null),
        ageYears: ageFromBirthDate(patientRow?.birth_date as string | null),
        heightCm: effHeight,
        weightKg: num("weight_kg"),
        bodyFatPct: num("body_fat_percent"),
        waistCm: num("waist_cm"),
        hipCm: num("hip_cm"),
      });

      const soma = computeSomatotype({
        tricepsMm: num("triceps_skinfold_mm"),
        subscapularMm: num("subscapular_skinfold_mm"),
        supraspinalMm: num("supraspinal_skinfold_mm"),
        humerusBiepicondylarCm: num("humerus_diameter_cm"),
        femurBiepicondylarCm: num("femur_diameter_cm"),
        armContractedCm: num("biceps_flexed_cm"),
        calfCm: num("calf_cm"),
        calfSkinfoldMm: num("calf_skinfold_mm"),
        heightCm: effHeight,
        weightKg: num("weight_kg"),
      });
      const somaPayload = soma
        ? {
            somatotype_endomorphy: soma.endomorphy,
            somatotype_mesomorphy: soma.mesomorphy,
            somatotype_ectomorphy: soma.ectomorphy,
            somatotype_x: Math.round(soma.coords.x * 100) / 100,
            somatotype_y: Math.round(soma.coords.y * 100) / 100,
          }
        : {};

      const { error: updErr } = await supabase
        .from("measurements")
        .update({ ...derived, ...somaPayload } as Record<string, unknown>)
        .eq("id", resultId);
      if (updErr?.code === "42703") {
        await supabase
          .from("measurements")
          .update(derived as Record<string, unknown>)
          .eq("id", resultId);
      }
    }
  }

  // Mantiene la talla canónica de la ficha al día (la usan IMC, ICT, etc.).
  if (heightCm != null) {
    await supabase
      .from("patients")
      .update({ height_cm: heightCm })
      .eq("id", patientId);
  }

  return { measurementId: resultId };
}

export async function saveConsultationMeasurement(
  consultationId: string,
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await persistMeasurementCore(
    supabase,
    patientId,
    (key) => {
      const raw = formData.get(key);
      return typeof raw === "string" ? raw : null;
    },
    null,
  );

  await markStep(supabase, consultationId, "mediciones");
  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/consultations/${consultationId}?step=2&saved=mediciones`);
}

// Autoguardado silencioso de la medición (fix bug Madeleine 26jun): persiste sin
// redirigir ni revalidar. La primera llamada INSERTA y devuelve el id; las
// siguientes ACTUALIZAN esa misma fila (el cliente recicla `measurementId`), de
// modo que tipear no genera filas duplicadas. Marca el paso "mediciones" cuando
// hay datos, para que el stepper refleje el avance al recargar.
export async function autosaveConsultationMeasurement(
  consultationId: string,
  patientId: string,
  measurementId: string | null,
  data: Record<string, string>,
): Promise<{ measurementId: string | null; savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { measurementId: resultId } = await persistMeasurementCore(
    supabase,
    patientId,
    (key) => {
      const raw = data[key];
      return typeof raw === "string" ? raw : null;
    },
    measurementId,
  );

  if (resultId) {
    await markStep(supabase, consultationId, "mediciones");
  }

  return { measurementId: resultId, savedAt: new Date().toISOString() };
}

// ─────────── paso 4: pago ───────────

export async function recordConsultationPayment(
  consultationId: string,
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const charged = String(formData.get("charged") ?? "no");
  const amount = numOrNull(formData, "amount");
  const method = String(formData.get("method") ?? "cash");
  const notes = strOrNull(formData, "payment_notes");

  if (charged === "yes" && amount != null) {
    await supabase.from("payments").insert({
      professional_id: user.id,
      patient_id: patientId,
      consultation_id: consultationId,
      amount,
      method,
      status: "paid",
      paid_at: new Date().toISOString(),
      notes,
    });
  } else if (charged === "later" && amount != null) {
    await supabase.from("payments").insert({
      professional_id: user.id,
      patient_id: patientId,
      consultation_id: consultationId,
      amount,
      method,
      status: "pending",
      notes,
    });
  }

  await markStep(supabase, consultationId, "pago");
  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(`/dashboard/consultations/${consultationId}?step=4&saved=pago`);
}

// ─────────── paso 4: cobro online con PayPal ───────────

// Genera un link de pago PayPal para cobrar la consulta. Crea la orden vía el
// API REST de PayPal (credenciales de la app de la plataforma) y registra el
// cobro como 'pending' en payments con el external_order_id. El webhook
// (/api/webhooks/paypal) lo marca 'paid' cuando el paciente paga.
//
// Supuesto: el cobro usa client_credentials de la app. La tabla
// professional_oauth_connections solo guarda el email/tokens del nutri, no su
// merchant_id de PayPal, así que el cobro no se asocia todavía a su cuenta
// (pendiente: onboarding de comerciante / Commerce Platform). La conexión
// vinculada se usa hoy solo como gate de UI (mostrar u ocultar el botón).
export async function createPayPalPayment(
  consultationId: string,
  patientId: string,
  amount: number,
  description: string,
): Promise<{ ok: true; approveUrl: string } | { ok: false; error: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado." };

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Ingresa un monto válido mayor a 0." };
  }

  // Verifica que el nutri tenga PayPal vinculado (gate de servidor, no solo UI).
  const { data: connection } = await supabase
    .from("professional_oauth_connections")
    .select("id")
    .eq("professional_id", user.id)
    .eq("provider", "paypal")
    .maybeSingle();
  if (!connection) {
    return {
      ok: false,
      error:
        "Vincula tu cuenta PayPal en Configuración → Apps vinculadas para cobrar.",
    };
  }

  try {
    const order = await createPayPalOrder({
      amount,
      currency: "PEN",
      description: description.trim() || "Consulta nutricional",
      referenceId: consultationId,
    });

    // Registra el cobro como pendiente; el webhook lo confirma.
    await supabase.from("payments").insert({
      professional_id: user.id,
      patient_id: patientId,
      consultation_id: consultationId,
      amount,
      currency: "PEN",
      method: "paypal",
      status: "pending",
      external_order_id: order.orderId,
      notes: "Cobro online vía PayPal (pendiente de pago del paciente).",
    });

    return { ok: true, approveUrl: order.approveUrl };
  } catch (e) {
    const error =
      e instanceof PayPalPaymentError
        ? e.message
        : "No se pudo generar el cobro con PayPal. Inténtalo de nuevo.";
    return { ok: false, error };
  }
}

// ─────────── paso 5: próxima cita ───────────

export async function scheduleNextConsultation(
  consultationId: string,
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const option = String(formData.get("when") ?? "");
  let scheduledAt: Date | null = null;
  const now = new Date();
  if (option === "15") {
    scheduledAt = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
  } else if (option === "30") {
    scheduledAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  } else if (option === "custom") {
    const dt = strOrNull(formData, "custom_datetime");
    if (dt) scheduledAt = new Date(dt);
  }

  if (scheduledAt && !Number.isNaN(scheduledAt.getTime())) {
    const { data: appt } = await supabase
      .from("appointments")
      .insert({
        professional_id: user.id,
        patient_id: patientId,
        scheduled_at: scheduledAt.toISOString(),
        status: "scheduled",
      })
      .select("id")
      .single();
    if (appt) {
      await supabase
        .from("consultations")
        .update({ next_appointment_id: appt.id })
        .eq("id", consultationId);
    }
  }

  await markStep(supabase, consultationId, "proxima_cita");
  revalidatePath(`/dashboard/consultations/${consultationId}`);
  redirect(
    `/dashboard/consultations/${consultationId}?step=4&saved=proxima_cita`,
  );
}

// ─────────── finalizar ───────────

export async function finalizeConsultation(
  consultationId: string,
  patientId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase
    .from("consultations")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", consultationId);

  // Resumen al paciente por WhatsApp (vía Daily Coach, fire-and-forget).
  await notifyDailyCoach((dc) =>
    dc.sendMessage({
      patient_id: patientId,
      message_text:
        "¡Gracias por tu consulta! Te dejamos el resumen y tu plan actualizado. Cualquier duda, escríbenos por aquí.",
    }),
  );

  // Fix bug 26jun: el badge flotante del sidebar lee la consulta activa
  // desde el layout (server component). Si solo revalidamos la página del
  // paciente, el layout queda con la versión cacheada y el badge sigue
  // mostrando la consulta como activa con el cronómetro corriendo.
  // revalidatePath con type "layout" invalida toda la rama bajo /dashboard.
  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/patients/${patientId}?sent=1`);
}

// ─────────── pausar ───────────

export async function pauseConsultation(
  consultationId: string,
  patientId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  await supabase
    .from("consultations")
    .update({ status: "draft" })
    .eq("id", consultationId);
  revalidatePath(`/dashboard/patients/${patientId}`);
  // Mismo motivo que finalizeConsultation: el badge sidebar lee del layout.
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/patients/${patientId}`);
}

// ─────────── descartar ───────────

// Descarta la consulta en curso (C6): borra la fila de consultations. Las
// mediciones autoguardadas viven en la tabla `measurements` y son data clínica
// real del paciente, así que NO se borran; solo se descarta la consulta (motivo,
// anamnesis, notas de esta sesión). Redirige a la ficha del paciente.
export async function discardConsultation(
  consultationId: string,
  patientId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  await supabase.from("consultations").delete().eq("id", consultationId);
  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/patients/${patientId}`);
}
