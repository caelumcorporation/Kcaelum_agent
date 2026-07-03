import { Resend } from "resend";

// Cliente singleton de Resend. Si RESEND_API_KEY no está seteada, devuelve
// null y el wrapper de envío cae a un log (no rompe la app).
let client: Resend | null = null;

export function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!client) {
    client = new Resend(key);
  }
  return client;
}

// Remitente por defecto. En producción debe ser un dominio verificado en
// Resend (ej. "KCAELUM <hola@tudominio.com>").
export const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ?? "KCAELUM <onboarding@resend.dev>";
