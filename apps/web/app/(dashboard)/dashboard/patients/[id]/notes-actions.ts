"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";
import { friendlyDbError } from "@/lib/errors";
import type { InlineEditResult } from "./inline-edit-actions";

// Edición inline de las notas mostradas en el card "Últimas notas" del Resumen
// (Lote 2). Cada nota viene de una de dos fuentes: notas sueltas (patient_notes)
// o la nota interna de una consulta (consultations.internal_notes). Devuelven un
// resultado serializable para que el cliente muestre toast/error sin redirigir.

const MAX_LEN = 4000;

// Actualiza una nota suelta (patient_notes.body).
export async function updatePatientNote(
  patientId: string,
  noteId: string,
  body: string,
): Promise<InlineEditResult> {
  const text = body.trim();
  if (!text) return { ok: false, error: "La nota no puede estar vacía." };
  if (text.length > MAX_LEN)
    return { ok: false, error: `Máximo ${MAX_LEN} caracteres.` };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }
  const { error } = await supabase
    .from("patient_notes")
    .update({ body: text })
    .eq("id", noteId)
    .eq("patient_id", patientId);

  if (error) return { ok: false, error: friendlyDbError(error, "la nota") };
  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true };
}

// Actualiza la nota de una consulta. Por defecto la nota interna
// (internal_notes); en consultas de control cuya nota mostrada proviene de la
// evolución (anamnesis_text), edita esa columna para no bifurcar el dato con el
// timeline. El campo se restringe a una whitelist.
export async function updateConsultationNote(
  patientId: string,
  consultationId: string,
  body: string,
  field: "internal_notes" | "anamnesis_text" = "internal_notes",
): Promise<InlineEditResult> {
  const column =
    field === "anamnesis_text" ? "anamnesis_text" : "internal_notes";
  const text = body.trim();
  if (!text) return { ok: false, error: "La nota no puede estar vacía." };
  if (text.length > MAX_LEN)
    return { ok: false, error: `Máximo ${MAX_LEN} caracteres.` };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }
  const { error } = await supabase
    .from("consultations")
    .update({ [column]: text })
    .eq("id", consultationId)
    .eq("patient_id", patientId);

  if (error) return { ok: false, error: friendlyDbError(error, "la nota") };
  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true };
}

// Crea una nota suelta nueva (patient_notes) desde el Resumen.
export async function addPatientNoteInline(
  patientId: string,
  body: string,
): Promise<InlineEditResult> {
  const text = body.trim();
  if (!text) return { ok: false, error: "La nota no puede estar vacía." };
  if (text.length > MAX_LEN)
    return { ok: false, error: `Máximo ${MAX_LEN} caracteres.` };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión expirada." };
  if (!(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }

  const { data: pro } = await supabase
    .from("professionals")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = await supabase.from("patient_notes").insert({
    patient_id: patientId,
    professional_id: user.id,
    author_name: pro?.full_name ?? null,
    body: text,
  });

  if (error) return { ok: false, error: friendlyDbError(error, "la nota") };
  revalidatePath(`/dashboard/patients/${patientId}`);
  return { ok: true };
}
