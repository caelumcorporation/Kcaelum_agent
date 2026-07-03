"use server";

import { createServiceClient } from "@/lib/supabase/service";

export type PatientHistoryPayload = {
  consultations: unknown[];
  measurements: unknown[];
  meal_plans: unknown[];
  reportes_semanales: unknown[];
} | null;

/**
 * Lee el historial del paciente por portal_token vía la RPC SECURITY DEFINER
 * `get_patient_history` (migración 0053). La RPC nunca devuelve internal_notes.
 *
 * Nota: la página del portal carga estos datos en el server con el service
 * client; esta server action expone el mismo historial como contrato público
 * reutilizable (p. ej. para refrescos desde el cliente del portal).
 */
export async function getPatientHistoryByToken(
  token: string,
): Promise<PatientHistoryPayload> {
  if (!token) return null;
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("get_patient_history", {
    p_token: token,
  });
  if (error || !data) return null;
  return data as PatientHistoryPayload;
}
