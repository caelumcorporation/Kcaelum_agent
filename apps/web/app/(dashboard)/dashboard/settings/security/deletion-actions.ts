"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";

import { createClient } from "@/lib/supabase/server";
import { sendAccountDeletionEmail } from "@/lib/email/send";

const GRACE_DAYS = 30;
const SECURITY_PATH = "/dashboard/settings/security";

function fail(message: string): never {
  redirect(`${SECURITY_PATH}?error=${encodeURIComponent(message)}`);
}

// Solicita la eliminación de la cuenta del nutri. Reautentica con email +
// contraseña, programa el borrado a +30 días, genera un token cancelable,
// manda el email y cierra la sesión.
export async function requestAccountDeletion(formData: FormData) {
  const confirmEmail = String(formData.get("confirm_email") ?? "")
    .trim()
    .toLowerCase();
  const currentPassword = String(formData.get("current_password") ?? "");

  if (!confirmEmail || !currentPassword) {
    fail("Faltan datos para confirmar la eliminación.");
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) redirect("/login");
  const email = user.email;

  // El email escrito debe coincidir con el de la cuenta.
  if (email.toLowerCase() !== confirmEmail) {
    fail("El email no coincide con tu cuenta.");
  }

  // Reautenticación: verificar la contraseña actual.
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (reauthError) {
    fail("Contraseña incorrecta.");
  }

  const cancelToken = randomBytes(32).toString("hex");
  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + GRACE_DAYS);
  const nowIso = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("professionals")
    .update({
      scheduled_deletion_at: scheduledAt.toISOString(),
      deletion_requested_at: nowIso,
      deletion_cancel_token: cancelToken,
    })
    .eq("id", user.id);

  if (updateError) {
    fail("No pudimos procesar la solicitud. Intenta de nuevo.");
  }

  await supabase.from("audit_log").insert({
    professional_id: user.id,
    action: "deletion_requested",
    entity_type: "professional",
    entity_id: user.id,
    metadata: { scheduled_at: scheduledAt.toISOString() },
  });

  // Email con el link cancelable (público, sin sesión).
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const cancelUrl = `${siteUrl}/account/cancel-deletion?token=${cancelToken}`;
  await sendAccountDeletionEmail(email, {
    scheduledAt: scheduledAt.toISOString(),
    cancelUrl,
  });

  // Cerrar sesión y mandar a la página informativa.
  await supabase.auth.signOut();
  redirect("/account/deletion-scheduled");
}

// Cancela la eliminación vía token del email (sin sesión). Usa la RPC
// SECURITY DEFINER acotada al token porque RLS no aplica sin auth.uid().
export async function cancelAccountDeletion(
  token: string,
): Promise<{ ok: boolean; message?: string }> {
  if (!token) {
    return { ok: false, message: "Token inválido." };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.rpc("cancel_account_deletion", {
    p_token: token,
  });

  if (error || data !== true) {
    return { ok: false, message: "Token inválido o ya cancelado." };
  }

  return { ok: true };
}

// Restaura la cuenta desde el dashboard (usuario logueado). No requiere el
// token del email: limpia los campos de su propio row vía RLS update_own.
export async function restoreAccountDeletion() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("professionals")
    .update({
      scheduled_deletion_at: null,
      deletion_requested_at: null,
      deletion_cancel_token: null,
    })
    .eq("id", user.id);

  if (error) {
    redirect(`/dashboard?error=${encodeURIComponent("No pudimos restaurar tu cuenta.")}`);
  }

  await supabase.from("audit_log").insert({
    professional_id: user.id,
    action: "deletion_cancelled",
    entity_type: "professional",
    entity_id: user.id,
    metadata: { via: "dashboard" },
  });

  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}
