"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { friendlyDbError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/audit/log";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";
import { createClient } from "@/lib/supabase/server";

const VALID_GOALS = new Set([
  "lose_weight",
  "gain_muscle",
  "maintain",
  "health",
  "sports",
]);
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

// Mapea cada etiqueta de objetivo (chips, bug #15) al enum legacy `goal` para
// mantener vivo el motor adaptativo y la formateadora de la ficha.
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

// Devuelve el valor solo si pertenece al set de enum permitido; si no, null.
// Así nunca enviamos a Postgres un valor que viole el CHECK del schema.
function getEnumOrNull(
  formData: FormData,
  key: string,
  allowed: Set<string>,
): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  return v && allowed.has(v) ? v : null;
}

function getStringOrNull(
  formData: FormData,
  key: string,
  options?: { lower?: boolean },
): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return options?.lower ? trimmed.toLowerCase() : trimmed;
}

function getNumberOrNull(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export async function updatePatient(patientId: string, formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  const fullName = getStringOrNull(formData, "full_name");
  if (!fullName) {
    redirect(
      `/dashboard/patients/${patientId}/edit?error=` +
        encodeURIComponent("El nombre del paciente es obligatorio."),
    );
  }

  // Objetivos como chips (bug #15): lista de etiquetas. Se deriva el enum
  // legacy `goal` del primer objetivo para no romper el motor adaptativo.
  const goalsList = formData
    .getAll("goals")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const firstGoalLabel = goalsList[0]?.toLowerCase();
  const goal =
    (firstGoalLabel ? GOAL_LABEL_TO_ENUM[firstGoalLabel] : null) ??
    getStringOrNull(formData, "goal", { lower: true });
  const gender = getStringOrNull(formData, "gender", { lower: true });

  // Marketing: si el origen es "otro", preferimos el detalle escrito a mano.
  const referralSource = getStringOrNull(formData, "referral_source", {
    lower: true,
  });
  const referralOther = getStringOrNull(formData, "referral_source_other");
  const referral =
    referralSource === "otro" && referralOther
      ? referralOther
      : referralSource;

  const payload = {
    full_name: fullName,
    email: getStringOrNull(formData, "email"),
    // `phone` (teléfono fijo) ya no se captura en el form; lo dejamos sin
    // tocar para no pisar valores históricos en la columna nullable.
    whatsapp_number: getStringOrNull(formData, "whatsapp_number"),
    birth_date: getStringOrNull(formData, "birth_date"),
    gender: gender && VALID_GENDERS.has(gender) ? gender : null,
    // Antropometría (peso inicial, altura, peso objetivo) salió del form: se
    // registra en la tab Antropometría. No se incluye en el payload para no
    // pisar los valores históricos con null. Las columnas siguen en BD.
    goal: goal && VALID_GOALS.has(goal) ? goal : null,
    // Datos clínicos (alergias, condiciones médicas, medicamentos) y
    // preferencias alimentarias (food_preferences/food_dislikes) salieron del
    // form: se editan en la consulta (anamnesis) o en la Ficha clínica. No se
    // incluyen en el payload para no pisar los valores históricos con null.
    // Las columnas siguen existiendo en BD.
    notes: getStringOrNull(formData, "notes"),
    // Campos nuevos (migración 0061). Enums validados contra su CHECK.
    occupation: getStringOrNull(formData, "occupation"),
    document_type: getEnumOrNull(
      formData,
      "document_type",
      VALID_DOCUMENT_TYPES,
    ),
    document_number: getStringOrNull(formData, "document_number"),
    insurance_type: getEnumOrNull(
      formData,
      "insurance_type",
      VALID_INSURANCE_TYPES,
    ),
    referral_source: referral,
    emergency_contact_name: getStringOrNull(
      formData,
      "emergency_contact_name",
    ),
    emergency_contact_phone: getStringOrNull(
      formData,
      "emergency_contact_phone",
    ),
    emergency_contact_relation: getStringOrNull(
      formData,
      "emergency_contact_relation",
    ),
    civil_status: getEnumOrNull(formData, "civil_status", VALID_CIVIL_STATUS),
    preferred_language:
      getEnumOrNull(formData, "preferred_language", VALID_LANGUAGES) ?? "es",
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("patients")
    .update(payload)
    .eq("id", patientId);

  if (error) {
    redirect(
      `/dashboard/patients/${patientId}/edit?error=` +
        encodeURIComponent(friendlyDbError(error, "el paciente")),
    );
  }

  // Columnas aditivas recientes (migración 0072+): update best-effort. Si la
  // migración aún no se aplicó, Supabase devuelve 42703 sin lanzar y el guardado
  // base ya quedó persistido arriba.
  const bodyFatFormula = getEnumOrNull(
    formData,
    "body_fat_formula",
    VALID_BODY_FAT_FORMULAS,
  );
  if (bodyFatFormula) {
    await supabase
      .from("patients")
      .update({ body_fat_formula: bodyFatFormula })
      .eq("id", patientId);
  }

  // Objetivos múltiples (migración 0074). Update propio y tolerante.
  await supabase
    .from("patients")
    .update({ goals: goalsList })
    .eq("id", patientId);

  // Notificar al Daily Coach para que invalide su cache de la ficha y la relea
  // en la próxima interacción con el paciente. notifyDailyCoach es fire-and-
  // forget: si el DC no responde o no está configurado, sigue de largo.
  await notifyDailyCoach((dc) =>
    dc.reloadPatient({ patient_id: patientId }),
  );

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

// Autoguardado silencioso de la edición de paciente: mismo payload que
// updatePatient pero sin redirect, audit ni notify (el debounce dispara seguido;
// el Daily Coach relee la ficha por su propio TTL). No autoguarda sin nombre
// (campo obligatorio). Lanza en error duro para que el indicador lo refleje.
export async function autosaveUpdatePatient(
  patientId: string,
  formData: FormData,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const fullName = getStringOrNull(formData, "full_name");
  if (!fullName) return { savedAt: new Date().toISOString() };

  const goalsList = formData
    .getAll("goals")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const firstGoalLabel = goalsList[0]?.toLowerCase();
  const goal =
    (firstGoalLabel ? GOAL_LABEL_TO_ENUM[firstGoalLabel] : null) ??
    getStringOrNull(formData, "goal", { lower: true });
  const gender = getStringOrNull(formData, "gender", { lower: true });

  const referralSource = getStringOrNull(formData, "referral_source", {
    lower: true,
  });
  const referralOther = getStringOrNull(formData, "referral_source_other");
  const referral =
    referralSource === "otro" && referralOther ? referralOther : referralSource;

  const payload = {
    full_name: fullName,
    email: getStringOrNull(formData, "email"),
    whatsapp_number: getStringOrNull(formData, "whatsapp_number"),
    birth_date: getStringOrNull(formData, "birth_date"),
    gender: gender && VALID_GENDERS.has(gender) ? gender : null,
    goal: goal && VALID_GOALS.has(goal) ? goal : null,
    notes: getStringOrNull(formData, "notes"),
    occupation: getStringOrNull(formData, "occupation"),
    document_type: getEnumOrNull(formData, "document_type", VALID_DOCUMENT_TYPES),
    document_number: getStringOrNull(formData, "document_number"),
    insurance_type: getEnumOrNull(
      formData,
      "insurance_type",
      VALID_INSURANCE_TYPES,
    ),
    referral_source: referral,
    emergency_contact_name: getStringOrNull(formData, "emergency_contact_name"),
    emergency_contact_phone: getStringOrNull(
      formData,
      "emergency_contact_phone",
    ),
    emergency_contact_relation: getStringOrNull(
      formData,
      "emergency_contact_relation",
    ),
    civil_status: getEnumOrNull(formData, "civil_status", VALID_CIVIL_STATUS),
    preferred_language:
      getEnumOrNull(formData, "preferred_language", VALID_LANGUAGES) ?? "es",
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("patients")
    .update(payload)
    .eq("id", patientId);
  if (error) throw new Error(friendlyDbError(error, "el paciente"));

  // Columnas aditivas best-effort (tolerantes a migración pendiente).
  const bodyFatFormula = getEnumOrNull(
    formData,
    "body_fat_formula",
    VALID_BODY_FAT_FORMULAS,
  );
  if (bodyFatFormula) {
    await supabase
      .from("patients")
      .update({ body_fat_formula: bodyFatFormula })
      .eq("id", patientId);
  }
  await supabase
    .from("patients")
    .update({ goals: goalsList })
    .eq("id", patientId);

  return { savedAt: new Date().toISOString() };
}

export async function archivePatient(patientId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("patients")
    .update({ active: false, archived_at: now, updated_at: now })
    .eq("id", patientId);

  if (error) {
    // Si la columna archived_at aún no existe (migración 0039 pendiente),
    // reintentamos con solo `active` para no romper.
    const { error: fallbackError } = await supabase
      .from("patients")
      .update({ active: false, updated_at: now })
      .eq("id", patientId);
    if (fallbackError) {
      redirect(
        `/dashboard/patients/${patientId}?error=` +
          encodeURIComponent(fallbackError.message),
      );
    }
  }

  if (user) {
    await writeAuditLog(supabase, user.id, {
      action: "archive",
      entityType: "patient",
      entityId: patientId,
    });
  }

  revalidatePath("/dashboard/patients");
  revalidatePath(`/dashboard/patients/${patientId}`, "layout");
  redirect("/dashboard/patients");
}

export async function reactivatePatient(patientId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("patients")
    .update({ active: true, archived_at: null, updated_at: now })
    .eq("id", patientId);
  if (error) {
    await supabase
      .from("patients")
      .update({ active: true, updated_at: now })
      .eq("id", patientId);
  }

  if (user) {
    await writeAuditLog(supabase, user.id, {
      action: "restore",
      entityType: "patient",
      entityId: patientId,
    });
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

// Eliminación permanente: solo si el paciente está archivado hace >30 días.
// La doble confirmación se hace en la UI (modal). Aquí re-validamos la regla.
export async function deletePatientPermanently(patientId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, active, archived_at")
    .eq("id", patientId)
    .maybeSingle<{
      id: string;
      full_name: string;
      active: boolean;
      archived_at: string | null;
    }>();

  if (!patient) {
    redirect("/dashboard/patients");
  }

  const archivedAt = patient.archived_at
    ? new Date(patient.archived_at).getTime()
    : null;
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const eligible =
    archivedAt != null && Date.now() - archivedAt >= THIRTY_DAYS;

  if (!eligible) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent(
          "Solo puedes eliminar permanentemente un paciente archivado hace más de 30 días.",
        ),
    );
  }

  await writeAuditLog(supabase, user.id, {
    action: "delete_permanent",
    entityType: "patient",
    entityId: patientId,
    before: { full_name: patient.full_name },
  });

  const { error } = await supabase
    .from("patients")
    .delete()
    .eq("id", patientId);
  if (error) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent(error.message),
    );
  }

  revalidatePath("/dashboard/patients");
  redirect("/dashboard/patients");
}

// Eliminación definitiva desde el kebab del perfil (DOC-02). A diferencia de
// deletePatientPermanently (que exige 30 días archivado), esta acción borra el
// paciente inmediatamente; la protección es la confirmación por nombre en la UI
// (DeletePatientDialog). Defensa en profundidad: el delete filtra por
// professional_id además de la RLS. Postgres cascadea a mediciones/planes/notas.
export async function deletePatient(patientId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients")
    .select("full_name, professional_id")
    .eq("id", patientId)
    .maybeSingle<{ full_name: string; professional_id: string }>();

  // No expone si "no existe" vs "no autorizado": misma respuesta.
  if (!patient || patient.professional_id !== user.id) {
    redirect("/dashboard/patients?error=not_found");
  }

  await writeAuditLog(supabase, user.id, {
    action: "delete_permanent",
    entityType: "patient",
    entityId: patientId,
    before: { full_name: patient.full_name },
  });

  const { error } = await supabase
    .from("patients")
    .delete()
    .eq("id", patientId)
    .eq("professional_id", user.id);
  if (error) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent(error.message),
    );
  }

  revalidatePath("/dashboard/patients");
  redirect("/dashboard/patients");
}

export async function createMeasurement(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const measuredAt =
    getStringOrNull(formData, "measured_at") ??
    new Date().toISOString().slice(0, 10);

  // Campos básicos (siempre han existido).
  const BASIC_NUMERIC = [
    "weight_kg",
    "body_fat_percent",
    "muscle_mass_kg",
    "waist_cm",
    "hip_cm",
    "arm_cm",
  ] as const;

  // Campos de antropometría avanzada (migraciones 0009 + 0017). Opcionales.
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
    // Heath-Carter (migración 0017)
    "humerus_diameter_cm",
    "femur_diameter_cm",
    "biceps_flexed_cm",
  ] as const;

  const allNumeric = [...BASIC_NUMERIC, ...ANTHRO_NUMERIC];
  const hasAnyValue = allNumeric.some(
    (k) => getNumberOrNull(formData, k) !== null,
  );

  const notes = getStringOrNull(formData, "notes");

  if (!hasAnyValue && !notes) {
    redirect(
      `/dashboard/patients/${patientId}/measurements?error=` +
        encodeURIComponent("Ingresa al menos un valor o una nota."),
    );
  }

  const payload: Record<string, unknown> = {
    patient_id: patientId,
    measured_at: measuredAt,
    notes,
    source: "professional",
  };
  allNumeric.forEach((key) => {
    payload[key] = getNumberOrNull(formData, key);
  });

  const { error } = await supabase.from("measurements").insert(payload);

  if (error) {
    redirect(
      `/dashboard/patients/${patientId}/measurements?error=` +
        encodeURIComponent(error.message),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  redirect(`/dashboard/patients/${patientId}/measurements`);
}

export async function deleteMeasurement(
  patientId: string,
  measurementId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("measurements").delete().eq("id", measurementId);

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  redirect(`/dashboard/patients/${patientId}/measurements`);
}

// Restaura un plan histórico como vigente: lo activa y desactiva los demás.
export async function restorePlanAsActive(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("meal_plans")
    .update({ active: false })
    .eq("patient_id", patientId);
  await supabase
    .from("meal_plans")
    .update({ active: true, updated_at: new Date().toISOString() })
    .eq("id", planId)
    .eq("patient_id", patientId);

  await writeAuditLog(supabase, user.id, {
    action: "restore_plan",
    entityType: "meal_plan",
    entityId: planId,
    metadata: { patient_id: patientId },
  });

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

export async function addPatientNote(patientId: string, formData: FormData) {
  const body = String(formData.get("body") ?? "").trim();
  if (!body) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("La nota no puede estar vacía."),
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: pro } = await supabase
    .from("professionals")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  await supabase.from("patient_notes").insert({
    patient_id: patientId,
    professional_id: user.id,
    author_name: pro?.full_name ?? null,
    body,
  });

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

export async function sendMessageToPatient(
  patientId: string,
  formData: FormData,
) {
  const messageText = String(formData.get("message_text") ?? "").trim();
  if (!messageText) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("El mensaje no puede estar vacío."),
    );
  }

  await notifyDailyCoach((dc) =>
    dc.sendMessage({ patient_id: patientId, message_text: messageText }),
  );

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?sent=1`);
}

// v3: selector de fórmula de masa muscular/magra por paciente (migración 0080).
const VALID_LEAN_MASS_FORMULAS = new Set([
  "boer",
  "james",
  "hume",
  "lee",
  "matiegka",
]);

export async function setLeanMassFormula(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const value = String(formData.get("lean_mass_formula") ?? "");
  if (!VALID_LEAN_MASS_FORMULAS.has(value)) {
    redirect(`/dashboard/patients/${patientId}?tab=mediciones`);
  }

  // Update tolerante: si la columna 0080 no existe aún, Supabase devuelve 42703
  // sin lanzar y simplemente no persiste.
  await supabase
    .from("patients")
    .update({ lean_mass_formula: value })
    .eq("id", patientId);

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?tab=mediciones`);
}

// Selector visual de fórmula de % grasa por paciente (migración 0072). Réplica
// del patrón de setLeanMassFormula: valida contra el CHECK y persiste tolerante.
export async function setBodyFatFormula(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const value = String(formData.get("body_fat_formula") ?? "");
  if (!VALID_BODY_FAT_FORMULAS.has(value)) {
    redirect(`/dashboard/patients/${patientId}?tab=mediciones`);
  }

  await supabase
    .from("patients")
    .update({ body_fat_formula: value })
    .eq("id", patientId);

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?tab=mediciones`);
}
