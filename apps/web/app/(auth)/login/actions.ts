"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect(
      `/login?error=${encodeURIComponent("Ingresa tu correo y contraseña.")}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    // Email sin confirmar: ofrecemos reenviar en vez de un error opaco.
    const code = (error as { code?: string }).code;
    if (code === "email_not_confirmed" || /not confirmed/i.test(error.message)) {
      redirect(`/login?unconfirmed=1&email=${encodeURIComponent(email)}`);
    }
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/dashboard");
}

export async function resendConfirmation(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    redirect(`/login?error=${encodeURIComponent("Ingresa tu correo.")}`);
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // No revelamos si el correo existe (anti-enumeración): cualquier error se
  // traga y mostramos siempre la pantalla de "revisa tu correo".
  await supabase.auth.resend({ type: "signup", email });

  redirect(`/auth/confirm-email?email=${encodeURIComponent(email)}&resent=1`);
}

export async function signOut() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  await supabase.auth.signOut();
  redirect("/login");
}
