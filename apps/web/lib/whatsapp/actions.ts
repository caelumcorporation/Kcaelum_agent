"use server";

import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

export type WhatsAppSendLogInput = {
  templateKind: string | null;
  messageBody: string;
  via: "copy" | "wa_url";
};

// Registra un envío en whatsapp_outbound_log. Best-effort: si la tabla no
// existe (migración 0036 pendiente) o no hay sesión, no rompe.
export async function logWhatsAppSend(
  patientId: string | null,
  log: WhatsAppSendLogInput,
): Promise<void> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("whatsapp_outbound_log").insert({
    professional_id: user.id,
    patient_id: patientId,
    template_kind: log.templateKind,
    message_body: log.messageBody,
    sent_via: log.via,
  });

  // Sella el último contacto del paciente (best-effort; RLS restringe a los
  // pacientes del nutri). No rompe el flujo si falla.
  if (patientId) {
    try {
      await supabase
        .from("patients")
        .update({ last_contacted_at: new Date().toISOString() })
        .eq("id", patientId);
    } catch {
      /* sellado de contacto best-effort */
    }
  }
}
