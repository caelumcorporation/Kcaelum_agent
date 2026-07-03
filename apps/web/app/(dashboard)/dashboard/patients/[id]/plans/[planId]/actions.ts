"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { revalidatePath } from "next/cache";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { buildPlanPayloadFromDb } from "@/lib/plans/build-payload";
import { createClient } from "@/lib/supabase/server";

// B23: edita la vigencia del plan (desde/hasta + indefinido). El flag
// is_open_ended (0067) se persiste tolerante: si la migración no se aplicó, el
// update completo falla; por eso lo separamos del update de fechas (0001).
export async function updatePlanValidity(
  patientId: string,
  planId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const planRoute = `/dashboard/patients/${patientId}/plans/${planId}`;

  const startRaw = formData.get("starts_on");
  const endRaw = formData.get("ends_on");
  const openEnded = formData.get("is_open_ended") === "on";

  const startsOn =
    typeof startRaw === "string" && startRaw !== "" ? startRaw : null;
  const endsOn =
    !openEnded && typeof endRaw === "string" && endRaw !== "" ? endRaw : null;

  // Fechas: columnas de 0001 (siempre seguras).
  await supabase
    .from("meal_plans")
    .update({ start_date: startsOn, end_date: endsOn })
    .eq("id", planId);

  // Flag indefinido: columna de 0067 (tolerante).
  await supabase
    .from("meal_plans")
    .update({ is_open_ended: openEnded })
    .eq("id", planId);

  revalidatePath(planRoute);
  redirect(`${planRoute}?saved=validity`);
}

/**
 * Reenvía un plan ya guardado al paciente vía Daily Coach (WhatsApp).
 *
 * La generación inicial del plan ya dispara sendPlan en plans/actions.ts;
 * este action es el botón explícito "Enviar por WhatsApp" para reenviar
 * desde la ficha del plan.
 *
 * Diferencia clave con el envío inicial: aquí chequeamos explícitamente las
 * env vars del Daily Coach antes de actuar. Sin ellas, notifyDailyCoach es
 * silent no-op y le mentiríamos al nutri diciéndole "enviado". Mejor mostrar
 * "no configurado".
 */
export async function sendPlanToWhatsApp(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const planRoute = `/dashboard/patients/${patientId}/plans/${planId}`;

  if (
    !process.env.DAILY_COACH_BASE_URL ||
    !process.env.DAILY_COACH_SERVICE_TOKEN
  ) {
    redirect(
      `${planRoute}?error=${encodeURIComponent(
        "Integración con Daily Coach no configurada.",
      )}`,
    );
  }

  const payload = await buildPlanPayloadFromDb(supabase, planId);
  if (!payload) {
    redirect(
      `${planRoute}?error=${encodeURIComponent("No encontramos el plan.")}`,
    );
  }

  await notifyDailyCoach((dc) =>
    dc.sendPlan({ patient_id: patientId, plan_payload: payload }),
  );

  redirect(`${planRoute}?sent=1`);
}
