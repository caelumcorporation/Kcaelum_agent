"use server";

import { cookies, headers } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import type { ResponsesMap } from "@/components/onboarding/types";

const CONSENT_TEXT_VERSION = "2026-06-v1";

// Guarda el avance del cuestionario vía el RPC público SECURITY DEFINER
// save_onboarding_response(token, new_responses, new_steps). El token actúa
// como credencial; no hace falta sesión. El RPC marca 'completed' al alcanzar
// total_steps.
export type SaveResult =
  | { ok: true }
  | { ok: false; message: string };

export async function saveOnboarding(
  accessToken: string,
  responses: ResponsesMap,
  stepsCompleted: number,
): Promise<SaveResult> {
  if (!accessToken) {
    return { ok: false, message: "Token inválido." };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.rpc("save_onboarding_response", {
    token: accessToken,
    new_responses: responses,
    new_steps: Math.max(0, Math.floor(stepsCompleted)),
  });

  if (error) {
    return { ok: false, message: "No pudimos guardar tu avance." };
  }

  return { ok: true };
}

// Registra el consentimiento informado del paciente (primer paso del
// onboarding). Guarda fecha, versión del texto e IP vía RPC SECURITY DEFINER.
export async function acceptConsent(
  accessToken: string,
): Promise<SaveResult> {
  if (!accessToken) return { ok: false, message: "Token inválido." };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const hdrs = await headers();
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    null;

  const { error } = await supabase.rpc("accept_patient_consent", {
    p_token: accessToken,
    p_version: CONSENT_TEXT_VERSION,
    p_ip: ip,
  });

  if (error) {
    return { ok: false, message: "No pudimos registrar el consentimiento." };
  }
  return { ok: true };
}

// Respuesta del paso FFQ (frecuencia de consumo). Una entrada por grupo del
// FFQ del nutri; se persiste vía RPC pública SECURITY DEFINER (migración 0058).
export type FfqAnswer = {
  group_id: string;
  frequency: string | null;
  servings_per_unit: number | null;
};

export async function saveFfqResponses(
  accessToken: string,
  answers: FfqAnswer[],
): Promise<SaveResult> {
  if (!accessToken) return { ok: false, message: "Token inválido." };

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.rpc("save_ffq_responses", {
    token: accessToken,
    answers,
  });

  if (error) {
    return { ok: false, message: "No pudimos guardar tu frecuencia de consumo." };
  }
  return { ok: true };
}
