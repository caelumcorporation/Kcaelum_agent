// Validación de autenticación de servicio para llamadas entrantes del
// Daily Coach (POST /api/events, GET /api/patients/by-phone/...).
//
// La auth es por header `X-Service-Token`. La verificación en runtime
// usa el helper de apps/web/lib/daily-coach/auth.ts (Next-specific).
// Esta función es la versión pura, sin Next, por si en el futuro se mueve
// a Edge Function de Supabase o se reutiliza desde otro adapter.

export function verifyServiceToken(
  receivedHeaderValue: string | null,
  expected: string | undefined,
): { ok: true } | { ok: false; reason: "missing" | "invalid" | "misconfigured" } {
  if (!expected) {
    return { ok: false, reason: "misconfigured" };
  }
  if (!receivedHeaderValue) {
    return { ok: false, reason: "missing" };
  }
  if (!constantTimeEqual(receivedHeaderValue, expected)) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true };
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
