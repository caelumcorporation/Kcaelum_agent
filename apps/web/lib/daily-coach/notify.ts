// Wrapper "fire-and-forget" para llamadas al Daily Coach desde Server Actions.
//
// REGLA INQUEBRANTABLE: la acción del nutricionista jamás debe fallar porque el
// Daily Coach esté caído, sin configurar o devuelva un error. Este helper:
//
//   1. Hace no-op si faltan DAILY_COACH_BASE_URL o DAILY_COACH_SERVICE_TOKEN
//      (deja el cableado inerte hasta que se configuren).
//   2. Instancia DailyCoachClient.fromEnv() y ejecuta el callback dentro de un
//      try/catch.
//   3. Loguea cualquier error con prefijo [daily-coach] pero NUNCA relanza.
//
// Uso típico desde un Server Action:
//
//   await notifyDailyCoach((dc) => dc.reloadPatient({ patient_id: id }));
//   // ... revalidatePath + redirect siguen como si nada
//
// NO importar este módulo desde Client Components — las env vars son
// server-only.

import { DailyCoachClient } from "@plataforma-nutri/integrations-daily-coach";

export async function notifyDailyCoach(
  fn: (client: DailyCoachClient) => Promise<void>,
): Promise<void> {
  if (
    !process.env.DAILY_COACH_BASE_URL ||
    !process.env.DAILY_COACH_SERVICE_TOKEN
  ) {
    return;
  }

  try {
    const client = DailyCoachClient.fromEnv();
    await fn(client);
  } catch (error) {
    console.error("[daily-coach]", error);
  }
}
