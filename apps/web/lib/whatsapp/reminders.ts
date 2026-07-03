import { applyTemplate } from "@/lib/whatsapp/compose";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = ReturnType<typeof createClient>;

export type ReminderItem = {
  appointmentId: string;
  patientId: string | null;
  patientName: string;
  phone: string | null;
  email: string | null;
  whenLabel: string;
  message: string;
};

function whenLabel(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Citas en las próximas 24h del nutri actual + mensaje de recordatorio
// pre-armado con su plantilla 'reminder'. Tolerante a tablas faltantes.
export async function getUpcomingReminders(
  supabase: SupabaseServerClient,
  professionalId: string,
  nutriName: string,
): Promise<ReminderItem[]> {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const { data: appts } = await supabase
    .from("appointments")
    .select(
      "id, scheduled_at, status, patient_id, guest_name, guest_phone, guest_email",
    )
    .eq("professional_id", professionalId)
    .gte("scheduled_at", now.toISOString())
    .lte("scheduled_at", in24h.toISOString())
    .in("status", ["scheduled", "confirmed"])
    .order("scheduled_at", { ascending: true });

  if (!appts || appts.length === 0) return [];

  // Plantilla 'reminder' del nutri (fallback si no hay).
  const { data: tpl } = await supabase
    .from("whatsapp_templates")
    .select("body")
    .eq("professional_id", professionalId)
    .eq("kind", "reminder")
    .limit(1)
    .maybeSingle();
  const templateBody =
    tpl?.body ??
    "Hola {{nombre}}, te recuerdo tu cita del {{fecha}}. Confírmame por favor que podrás asistir. Gracias.";

  // Pacientes referenciados (para nombre/teléfono/email).
  const patientIds = appts
    .map((a) => a.patient_id)
    .filter((id): id is string => Boolean(id));
  const patientMap = new Map<
    string,
    { full_name: string; whatsapp_number: string | null; phone: string | null; email: string | null }
  >();
  if (patientIds.length > 0) {
    const { data: patients } = await supabase
      .from("patients")
      .select("id, full_name, whatsapp_number, phone, email")
      .in("id", patientIds);
    for (const p of patients ?? []) {
      patientMap.set(p.id, {
        full_name: p.full_name,
        whatsapp_number: p.whatsapp_number,
        phone: p.phone,
        email: p.email,
      });
    }
  }

  return appts.map((a) => {
    const p = a.patient_id ? patientMap.get(a.patient_id) : undefined;
    const name = p?.full_name ?? a.guest_name ?? "paciente";
    const phone = p?.whatsapp_number ?? p?.phone ?? a.guest_phone ?? null;
    const email = p?.email ?? a.guest_email ?? null;
    const fecha = whenLabel(a.scheduled_at);
    return {
      appointmentId: a.id,
      patientId: a.patient_id,
      patientName: name,
      phone,
      email,
      whenLabel: fecha,
      message: applyTemplate(templateBody, {
        nombre: name.split(" ")[0],
        nutri_name: nutriName,
        fecha,
      }),
    };
  });
}
