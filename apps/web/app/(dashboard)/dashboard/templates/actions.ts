"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { buildPlanPayloadFromDb } from "@/lib/plans/build-payload";
import {
  buildTemplateBlobFromPlan,
  createPlanFromTemplateBlob,
  type TemplateBlob,
} from "@/lib/plans/templates";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda un plan existente como plantilla del profesional.
 */
export async function savePlanAsTemplate(planId: string, patientId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const planRoute = `/dashboard/patients/${patientId}/plans/${planId}`;

  const built = await buildTemplateBlobFromPlan(supabase, planId);
  if (!built) {
    redirect(
      `${planRoute}?error=${encodeURIComponent("No encontramos el plan.")}`,
    );
  }

  const { error } = await supabase.from("plan_templates").insert({
    professional_id: user.id,
    title: built.title,
    total_calories: built.total_calories,
    format: built.format,
    meals_json: built.blob,
    times_used: 0,
  });

  if (error) {
    redirect(
      `${planRoute}?error=${encodeURIComponent(
        "No se pudo guardar como plantilla.",
      )}`,
    );
  }

  revalidatePath("/dashboard/templates");
  redirect(`${planRoute}?saved_template=1`);
}

/**
 * Crea un plan nuevo para un paciente desde una plantilla.
 */
export async function createPlanFromTemplate(
  patientId: string,
  templateId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const patientRoute = `/dashboard/patients/${patientId}`;

  const { data: tpl } = await supabase
    .from("plan_templates")
    .select("id, title, total_calories, format, meals_json")
    .eq("id", templateId)
    .maybeSingle();

  if (!tpl) {
    redirect(
      `${patientRoute}?error=${encodeURIComponent(
        "No encontramos la plantilla.",
      )}`,
    );
  }

  const blob = tpl.meals_json as TemplateBlob;
  if (!blob || !Array.isArray(blob.meals)) {
    redirect(
      `${patientRoute}?error=${encodeURIComponent(
        "La plantilla está corrupta.",
      )}`,
    );
  }

  const planId = await createPlanFromTemplateBlob(supabase, {
    patientId,
    professionalId: user.id,
    templateId: tpl.id,
    title: tpl.title,
    totalCalories: tpl.total_calories,
    format: tpl.format ?? "flexible",
    blob,
  });

  if (!planId) {
    redirect(
      `${patientRoute}?error=${encodeURIComponent(
        "No se pudo crear el plan desde la plantilla.",
      )}`,
    );
  }

  const payload = await buildPlanPayloadFromDb(supabase, planId);
  if (payload) {
    await notifyDailyCoach((dc) =>
      dc.sendPlan({ patient_id: patientId, plan_payload: payload }),
    );
  }

  revalidatePath(patientRoute);
  redirect(`${patientRoute}/plans/${planId}`);
}

/**
 * Crea una plantilla vacía (sin comidas) desde cero. El nutri la completa al
 * aplicarla a un paciente o editándola más adelante. Se invoca desde el modal
 * "+ Nueva plantilla" del índice de plantillas.
 */
export async function createEmptyTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const title = (formData.get("title") ?? "").toString().trim();
  if (!title) {
    redirect(
      `/dashboard/templates?error=${encodeURIComponent(
        "El título es obligatorio.",
      )}`,
    );
  }

  const format = (formData.get("format") ?? "flexible").toString().trim() || "flexible";
  const description = (formData.get("description") ?? "").toString().trim();
  const isPublic = formData.get("is_public")?.toString() === "1";

  const rawCalories = (formData.get("total_calories") ?? "").toString().trim();
  let totalCalories: number | null = null;
  if (rawCalories) {
    const parsed = Number.parseInt(rawCalories, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      totalCalories = parsed;
    }
  }

  const blob: TemplateBlob = {
    description: description || null,
    target_protein_g: null,
    target_carbs_g: null,
    target_fat_g: null,
    meals: [],
  };

  const { error } = await supabase.from("plan_templates").insert({
    professional_id: user.id,
    title,
    total_calories: totalCalories,
    format,
    description: description || null,
    is_public: isPublic,
    meals_json: blob,
    times_used: 0,
  });

  if (error) {
    redirect(
      `/dashboard/templates?error=${encodeURIComponent(
        "No se pudo crear la plantilla.",
      )}`,
    );
  }

  revalidatePath("/dashboard/templates");
  redirect("/dashboard/templates?created=1");
}

/**
 * Borra una plantilla.
 */
export async function deleteTemplate(templateId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("plan_templates").delete().eq("id", templateId);

  revalidatePath("/dashboard/templates");
  redirect("/dashboard/templates");
}
