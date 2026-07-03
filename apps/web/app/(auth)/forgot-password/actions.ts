"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    redirect(
      `/forgot-password?error=${encodeURIComponent("Ingresa tu correo.")}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const hdrs = await headers();
  const siteUrl =
    hdrs.get("origin") ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";

  // No revelamos si el correo existe (anti-enumeración): los errores de Supabase
  // se tragan y siempre redirigimos al estado "enviado". Reservamos `?error=1`
  // (error genérico de infraestructura) solo si la propia llamada lanza.
  try {
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
    });
  } catch {
    redirect(
      `/forgot-password?error=1&email=${encodeURIComponent(email)}`,
    );
  }

  // Conservamos el correo para que el estado "enviado" pueda reenviar el enlace
  // sin volver a pedirlo.
  redirect(`/forgot-password?sent=1&email=${encodeURIComponent(email)}`);
}
