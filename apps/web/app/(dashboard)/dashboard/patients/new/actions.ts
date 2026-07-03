"use server";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { sendPatientInviteEmail } from "@/lib/email/send";
import { createClient } from "@/lib/supabase/server";

const VALID_GENDERS = new Set(["female", "male", "other"]);

function getStringOrNull(
  formData: FormData,
  key: string,
  options?: { lower?: boolean },
): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return options?.lower ? trimmed.toLowerCase() : trimmed;
}

// Resultado del form de CREAR mínimo. No redirige: el client component decide
// (muestra el modal post-creación con las 3 opciones de continuación).
export type CreatePatientResult =
  | {
      ok: true;
      id: string;
      full_name: string;
      whatsapp_number: string | null;
    }
  | { ok: false; error: string; existingPatientId?: string };

// Form de CREAR mínimo (Bloque 0): solo full_name + whatsapp + correo +
// fecha de nacimiento + género. El resto se completa por cuestionario o en la
// primera consulta. Devuelve el id para que el client muestre el modal.
export async function createPatient(
  formData: FormData,
): Promise<CreatePatientResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const fullName = getStringOrNull(formData, "full_name");
  if (!fullName) {
    return { ok: false, error: "El nombre del paciente es obligatorio." };
  }

  const whatsapp = getStringOrNull(formData, "whatsapp_number");
  if (!whatsapp) {
    return {
      ok: false,
      error: "El WhatsApp es obligatorio para enviarle el cuestionario.",
    };
  }

  const gender = getStringOrNull(formData, "gender", { lower: true });

  const insertPayload = {
    professional_id: user.id,
    full_name: fullName,
    email: getStringOrNull(formData, "email"),
    whatsapp_number: whatsapp,
    birth_date: getStringOrNull(formData, "birth_date"),
    gender: gender && VALID_GENDERS.has(gender) ? gender : null,
  };

  const { data, error } = await supabase
    .from("patients")
    .insert(insertPayload)
    .select("id, full_name, whatsapp_number")
    .single();

  if (error || !data) {
    // Duplicado de WhatsApp (índice único parcial 0084): además del mensaje
    // amigable, buscamos el paciente activo existente para ofrecer el enlace
    // "Ver paciente existente" en el formulario.
    if (error?.code === "23505" && (error.message ?? "").includes("whatsapp")) {
      const { data: existing } = await supabase
        .from("patients")
        .select("id")
        .eq("professional_id", user.id)
        .eq("whatsapp_number", whatsapp)
        .is("archived_at", null)
        .limit(1)
        .maybeSingle();
      return {
        ok: false,
        error: "Ya existe un paciente activo con este WhatsApp.",
        existingPatientId: existing?.id,
      };
    }
    return { ok: false, error: friendlyDbError(error, "el paciente") };
  }

  revalidatePath("/dashboard/patients");

  return {
    ok: true,
    id: data.id,
    full_name: data.full_name,
    whatsapp_number: data.whatsapp_number,
  };
}

// Opción "Enviar cuestionario por WhatsApp" del modal post-creación.
// Reusa la lógica de createPatientWithInvite: elige plantilla default, inserta
// una respuesta de onboarding con token y devuelve el link público. Si el nutri
// aún no tiene plantillas, devuelve la ruta de onboarding para que cree una.
export type OnboardingInviteResult =
  | { ok: true; link: string }
  | { ok: true; redirectTo: string }
  | { ok: false; error: string };

export async function createOnboardingInviteForPatient(
  patientId: string,
): Promise<OnboardingInviteResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, email")
    .eq("id", patientId)
    .maybeSingle<{ id: string; full_name: string; email: string | null }>();

  if (!patient) {
    return { ok: false, error: "No se encontró el paciente." };
  }

  // Plantilla de cuestionario: la default, o la primera disponible.
  const { data: template } = await supabase
    .from("questionnaire_templates")
    .select("id, sections")
    .eq("professional_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string; sections: unknown }>();

  // Sin plantilla aún: que el nutri cree/elija una en la pantalla de onboarding.
  if (!template) {
    return { ok: true, redirectTo: `/dashboard/patients/${patientId}/onboarding` };
  }

  const totalSteps = Array.isArray(template.sections)
    ? template.sections.length
    : 0;
  const accessToken = crypto.randomUUID().replace(/-/g, "");

  const { error: insertError } = await supabase
    .from("onboarding_responses")
    .insert({
      patient_id: patientId,
      professional_id: user.id,
      template_id: template.id,
      access_token: accessToken,
      status: "sent",
      total_steps: totalSteps,
    });

  if (insertError) {
    return { ok: false, error: friendlyDbError(insertError, "el cuestionario") };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { data: pro } = await supabase
    .from("professionals")
    .select("full_name, brand_name, public_slug")
    .eq("id", user.id)
    .maybeSingle();
  const slug = pro?.public_slug?.trim() || user.id;
  const link = `${appUrl}/p/${slug}/onboarding/${accessToken}`;

  // Email de invitación (best-effort si Resend está configurado).
  if (patient.email) {
    const nutriName =
      pro?.brand_name?.trim() || pro?.full_name || "tu nutricionista";
    await sendPatientInviteEmail(
      patient.email,
      link,
      nutriName,
      patient.full_name,
    );
  }

  return { ok: true, link };
}

// Etapa 11 — crea una ficha vacía (nombre + email + WhatsApp) y genera de una
// el link de onboarding para que el paciente cargue sus propios datos. El
// trigger 0035 puebla la ficha cuando el paciente completa el cuestionario.
// Se conserva para compatibilidad; el flujo principal de crear ahora usa
// createPatient + el modal post-creación.
export async function createPatientWithInvite(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const base = "/dashboard/patients/new";
  const fullName = getStringOrNull(formData, "full_name");
  if (!fullName) {
    redirect(
      `${base}?error=` +
        encodeURIComponent("El nombre del paciente es obligatorio."),
    );
  }

  const email = getStringOrNull(formData, "email");
  const whatsapp = getStringOrNull(formData, "whatsapp_number");

  const { data: patient, error } = await supabase
    .from("patients")
    .insert({
      professional_id: user.id,
      full_name: fullName,
      email,
      whatsapp_number: whatsapp,
    })
    .select("id")
    .single();

  if (error || !patient) {
    redirect(
      `${base}?error=` +
        encodeURIComponent(friendlyDbError(error, "el paciente")),
    );
  }

  // Plantilla de cuestionario: la default, o la primera disponible.
  const { data: template } = await supabase
    .from("questionnaire_templates")
    .select("id, sections")
    .eq("professional_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string; sections: unknown }>();

  // Sin plantilla aún: igual creamos la ficha y mandamos a la pantalla de
  // onboarding (donde el nutri puede crear/elegir plantilla).
  if (!template) {
    redirect(`/dashboard/patients/${patient.id}/onboarding`);
  }

  const totalSteps = Array.isArray(template.sections)
    ? template.sections.length
    : 0;
  const accessToken = crypto.randomUUID().replace(/-/g, "");

  await supabase.from("onboarding_responses").insert({
    patient_id: patient.id,
    professional_id: user.id,
    template_id: template.id,
    access_token: accessToken,
    status: "sent",
    total_steps: totalSteps,
  });

  // Email de invitación (best-effort si Resend está configurado).
  if (email) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { data: pro } = await supabase
      .from("professionals")
      .select("full_name, brand_name, public_slug")
      .eq("id", user.id)
      .maybeSingle();
    const slug = pro?.public_slug?.trim() || user.id;
    const link = `${appUrl}/p/${slug}/onboarding/${accessToken}`;
    const nutriName =
      pro?.brand_name?.trim() || pro?.full_name || "tu nutricionista";
    await sendPatientInviteEmail(email, link, nutriName, fullName);
  }

  redirect(`/dashboard/patients/${patient.id}/onboarding?created=1`);
}
