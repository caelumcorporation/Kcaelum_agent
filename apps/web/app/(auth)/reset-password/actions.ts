"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "La contraseña debe tener al menos 8 caracteres.",
      )}`,
    );
  }
  if (password !== confirm) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "Las contraseñas no coinciden.",
      )}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // El usuario llega con sesión activa del enlace de recovery (verificado en
  // /auth/callback). Si no hay sesión, updateUser falla y avisamos.
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    // Sesión de recovery ausente o caducada → estado "enlace expirado".
    const msg = error.message.toLowerCase();
    if (
      msg.includes("session") ||
      msg.includes("expired") ||
      msg.includes("token") ||
      msg.includes("jwt")
    ) {
      redirect("/reset-password?expired=1");
    }
    redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);
  }

  // Estado "éxito": la pantalla muestra el countdown y redirige al panel.
  redirect("/reset-password?success=1");
}
