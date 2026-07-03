"use server";

import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createServiceClient } from "@/lib/supabase/service";

// Login del paciente. El portal es por token (modelo 0045), pero el paciente
// tiene un usuario de auth creado en el signup. Aquí validamos email/password
// con un cliente EFÍMERO (sin cookies, para no tocar la sesión del nutri),
// resolvemos su paciente por auth_user_id y redirigimos a su portal por token.
export async function patientLogin(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const base = "/portal/login";

  if (!email || !password) {
    redirect(`${base}?error=${encodeURIComponent("Completa tu correo y contraseña.")}`);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anon) {
    redirect(`${base}?error=${encodeURIComponent("Configuración incompleta.")}`);
  }

  // Cliente efímero: verifica credenciales sin persistir sesión/cookies.
  const ephemeral = createSupabaseClient(url!, anon!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } =
    await ephemeral.auth.signInWithPassword({ email, password });
  if (authError || !auth?.user) {
    redirect(`${base}?error=${encodeURIComponent("Correo o contraseña incorrectos.")}`);
  }

  // Resolver paciente + slug del nutri con el service client.
  const service = createServiceClient();
  const { data: patient } = await service
    .from("patients")
    .select("portal_token, professional_id")
    .eq("auth_user_id", auth!.user.id)
    .maybeSingle();
  if (!patient?.portal_token) {
    redirect(`${base}?error=${encodeURIComponent("No encontramos tu portal. Contacta a tu nutricionista.")}`);
  }

  const { data: pro } = await service
    .from("professionals")
    .select("public_slug")
    .eq("id", patient!.professional_id)
    .maybeSingle();
  const slug = pro?.public_slug ?? "n";

  redirect(`/p/${slug}/portal/${patient!.portal_token}`);
}
