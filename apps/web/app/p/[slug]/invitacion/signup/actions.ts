"use server";

import { redirect } from "next/navigation";

import { createServiceClient } from "@/lib/supabase/service";

// Creación de cuenta del paciente desde la invitación (mockup portal-inv · 08).
//
// Modelo: el paciente se da de alta bajo el profesional dueño del `slug`. Se
// crea un usuario de auth (email/password) y un registro `patients` vinculado
// (auth_user_id). El acceso al portal sigue siendo por `portal_token` (modelo
// 0045), así que tras crear la cuenta redirigimos a su portal por token.
export async function registerPatientAccount(slug: string, formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const accepted = formData.get("accept_terms") != null;

  const base = `/p/${slug}/invitacion/signup`;
  if (!fullName || !email || password.length < 8 || !accepted) {
    redirect(`${base}?error=${encodeURIComponent("Completa todos los campos.")}`);
  }

  const supabase = createServiceClient();

  // 1. Profesional dueño del slug.
  const { data: pro } = await supabase
    .from("professionals")
    .select("id")
    .eq("public_slug", slug)
    .maybeSingle();
  if (!pro) {
    redirect(`${base}?error=${encodeURIComponent("Invitación no válida.")}`);
  }

  // 2. Crear usuario de auth (email ya confirmado: el flujo de confirmación de
  //    pacientes se afina luego; en dev la confirmación está desactivada).
  const { data: created, error: authError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "patient", slug },
    });
  if (authError || !created?.user) {
    const msg =
      authError?.message?.includes("already") ||
      authError?.message?.includes("registered")
        ? "Ese correo ya tiene una cuenta."
        : "No se pudo crear la cuenta. Intenta de nuevo.";
    redirect(`${base}?error=${encodeURIComponent(msg)}`);
  }

  // 3. Crear el paciente vinculado. portal_token se autogenera (migración 0045).
  const { data: patient, error: patientError } = await supabase
    .from("patients")
    .insert({
      professional_id: pro!.id,
      full_name: fullName,
      email,
      auth_user_id: created!.user.id,
      referral_source: "portal_signup",
      active: true,
    })
    .select("portal_token")
    .single();

  if (patientError || !patient?.portal_token) {
    redirect(`${base}?error=${encodeURIComponent("No se pudo crear tu ficha.")}`);
  }

  // 4. Al portal por token.
  redirect(`/p/${slug}/portal/${patient!.portal_token}`);
}
