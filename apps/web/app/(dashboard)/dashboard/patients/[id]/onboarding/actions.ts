"use server";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// Genera y persiste un nuevo link de onboarding para un paciente, asociado a la
// plantilla elegida. El access_token es un UUID sin guiones (suficientemente
// aleatorio, disponible en el runtime de Node sin depender de randomBytes).
export async function generateOnboardingLink(
  patientId: string,
  formData: FormData,
) {
  const base = `/dashboard/patients/${patientId}/onboarding`;

  const templateId = String(formData.get("template_id") ?? "").trim();
  if (!templateId) {
    redirect(
      `${base}?error=` +
        encodeURIComponent("Selecciona una plantilla de cuestionario."),
    );
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // La plantilla debe pertenecer al profesional autenticado (RLS lo refuerza,
  // pero validamos para contar sus secciones y derivar total_steps).
  const { data: template, error: templateError } = await supabase
    .from("questionnaire_templates")
    .select("id, sections")
    .eq("id", templateId)
    .eq("professional_id", user.id)
    .maybeSingle<{ id: string; sections: unknown }>();

  if (templateError || !template) {
    redirect(
      `${base}?error=` + encodeURIComponent("La plantilla no es válida."),
    );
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
    redirect(
      `${base}?error=` +
        encodeURIComponent("No pudimos generar el enlace. Intenta de nuevo."),
    );
  }

  revalidatePath(base);
  redirect(`${base}?created=1`);
}
