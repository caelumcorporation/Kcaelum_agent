"use server";

// Server Actions del modo deportista (B24/B25):
//   - setPatientIsAthlete: togglea patients.is_athlete (flag de la mig 0071).
//   - saveAthleteProfile: crea o actualiza el perfil deportivo (athlete_profiles
//     de la mig 0024) y marca is_athlete = true en una sola operación.
//
// Tolerantes: si la columna is_athlete (0071) aún no existe, el update del flag
// se ignora con gracia; el perfil deportivo se sigue guardando.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";
import { createClient } from "@/lib/supabase/server";

const VALID_LEVELS = new Set(["recreational", "amateur", "semi_pro", "pro"]);
const VALID_PHASES = new Set([
  "off_season",
  "pre_season",
  "competition",
  "recovery",
  "peak_week",
]);

function getStringOrNull(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

function getEnumOrNull(
  formData: FormData,
  key: string,
  allowed: Set<string>,
): string | null {
  const v = getStringOrNull(formData, key);
  return v && allowed.has(v) ? v : null;
}

function getNumberOrNull(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function getBool(formData: FormData, key: string): boolean {
  const raw = formData.get(key);
  return typeof raw === "string" && raw === "true";
}

// Intenta actualizar patients.is_athlete; si la columna no existe (0071 sin
// aplicar) Postgres devuelve 42703 y lo ignoramos para no romper la UI.
async function trySetIsAthlete(
  supabase: ReturnType<typeof createClient>,
  patientId: string,
  value: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("patients")
    .update({ is_athlete: value, updated_at: new Date().toISOString() })
    .eq("id", patientId);
  if (error && error.code !== "42703") {
    // Otros errores (RLS, FK) sí los propagamos al caller.
    throw error;
  }
}

// Togglea el flag is_athlete sin tocar el perfil. Usado por el CTA de la ficha
// ("Marcar como deportista" / "Quitar de deportistas").
export async function setPatientIsAthlete(
  patientId: string,
  value: boolean,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  try {
    await trySetIsAthlete(supabase, patientId, value);
  } catch (error) {
    redirect(
      `/dashboard/patients/${patientId}?tab=ficha&error=` +
        encodeURIComponent(
          friendlyDbError(error as never, "el perfil deportivo"),
        ),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?tab=ficha`);
}

// Crea o actualiza el perfil deportivo del paciente y deja is_athlete = true.
// `redirectTab` permite volver a la ficha o quedarnos en la consulta.
export async function saveAthleteProfile(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  const redirectBase = `/dashboard/patients/${patientId}?tab=ficha`;

  const payload = {
    sport: getStringOrNull(formData, "sport"),
    level: getEnumOrNull(formData, "level", VALID_LEVELS),
    phase: getEnumOrNull(formData, "phase", VALID_PHASES),
    years_training: getNumberOrNull(formData, "years_training"),
    competition_date: getStringOrNull(formData, "competition_date"),
    weight_class_kg: getNumberOrNull(formData, "weight_class_kg"),
    target_weight_kg: getNumberOrNull(formData, "target_weight_kg"),
    medical_supervision_active: getBool(
      formData,
      "medical_supervision_active",
    ),
    coach_certification_self_declared: getBool(
      formData,
      "coach_certification_self_declared",
    ),
    notes: getStringOrNull(formData, "notes"),
    updated_at: new Date().toISOString(),
  };

  // ¿Ya existe un perfil para este paciente? (1 por paciente en la práctica).
  const { data: existing } = await supabase
    .from("athlete_profiles")
    .select("id")
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>();

  let dbError: { code?: string | null; message?: string | null } | null = null;
  if (existing) {
    const { error } = await supabase
      .from("athlete_profiles")
      .update(payload)
      .eq("id", existing.id);
    dbError = error;
  } else {
    const { error } = await supabase.from("athlete_profiles").insert({
      ...payload,
      professional_id: user.id,
      patient_id: patientId,
    });
    dbError = error;
  }

  if (dbError) {
    redirect(
      `${redirectBase}&error=` +
        encodeURIComponent(friendlyDbError(dbError, "el perfil deportivo")),
    );
  }

  // Marcar como deportista (tolerante si la columna no existe).
  try {
    await trySetIsAthlete(supabase, patientId, true);
  } catch {
    // El perfil ya se guardó; un fallo del flag no debe bloquear el flujo.
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`${redirectBase}&ok=1`);
}
