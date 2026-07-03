"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function signUp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();

  if (!email || !password) {
    redirect(
      `/signup?error=${encodeURIComponent("Ingresa tu correo y contraseña.")}`,
    );
  }
  if (password.length < 8) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "La contraseña debe tener al menos 8 caracteres.",
      )}`,
    );
  }
  if (formData.get("accept_terms") !== "1") {
    redirect(
      `/signup?error=${encodeURIComponent(
        "Debes aceptar los términos y la política de privacidad.",
      )}`,
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const hdrs = await headers();
  const origin =
    hdrs.get("origin") ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { full_name: fullName || null },
    },
  });

  if (error) {
    redirect(`/signup?error=${encodeURIComponent(error.message)}`);
  }

  redirect(`/auth/confirm-email?email=${encodeURIComponent(email)}`);
}
