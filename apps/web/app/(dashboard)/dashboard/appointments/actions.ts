"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const VALID_STATUS = new Set([
  "scheduled",
  "confirmed",
  "completed",
  "canceled",
  "no_show",
]);

export async function setAppointmentStatus(
  appointmentId: string,
  status: string,
) {
  if (!VALID_STATUS.has(status)) {
    redirect("/dashboard/appointments?error=invalid_status");
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { error } = await supabase
    .from("appointments")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", appointmentId);

  if (error) {
    redirect(
      "/dashboard/appointments?error=" +
        encodeURIComponent(friendlyDbError(error, "la cita")),
    );
  }

  revalidatePath("/dashboard/appointments");
  redirect("/dashboard/appointments");
}

const VALID_TYPE = new Set([
  "first_visit",
  "consultation",
  "follow_up",
  "check_in",
]);

export async function createAppointment(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const patientId = String(formData.get("patient_id") ?? "").trim() || null;
  const date = String(formData.get("date") ?? "").trim();
  const time = String(formData.get("time") ?? "").trim();
  const duration = Number(formData.get("duration") ?? 30);
  const type = String(formData.get("type") ?? "consultation");
  const modality = String(formData.get("modality") ?? "in_person");
  const meetingUrl = String(formData.get("meeting_url") ?? "").trim() || null;
  const guestName = String(formData.get("guest_name") ?? "").trim() || null;

  if (!date || !time) {
    redirect(
      "/dashboard/appointments?error=" +
        encodeURIComponent("Indica fecha y hora de la cita."),
    );
  }
  if (!patientId && !guestName) {
    redirect(
      "/dashboard/appointments?error=" +
        encodeURIComponent("Elige un paciente o escribe un nombre."),
    );
  }

  // Hora local de Lima → timestamptz. Construimos el ISO con offset -05:00.
  const scheduledAt = `${date}T${time}:00-05:00`;

  const { error } = await supabase.from("appointments").insert({
    professional_id: user.id,
    patient_id: patientId,
    guest_name: patientId ? null : guestName,
    scheduled_at: scheduledAt,
    duration_minutes: Number.isFinite(duration) ? duration : 30,
    status: "scheduled",
    type: VALID_TYPE.has(type) ? type : "consultation",
    modality: modality === "online" ? "online" : "in_person",
    meeting_url: modality === "online" ? meetingUrl : null,
  });

  if (error) {
    redirect(
      "/dashboard/appointments?error=" +
        encodeURIComponent(friendlyDbError(error, "la cita")),
    );
  }

  revalidatePath("/dashboard/appointments");
  redirect("/dashboard/appointments");
}

export async function convertGuestToPatient(appointmentId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: appt } = await supabase
    .from("appointments")
    .select("id, professional_id, patient_id, guest_name, guest_email, guest_phone")
    .eq("id", appointmentId)
    .maybeSingle();

  if (!appt || !appt.guest_name || appt.patient_id) {
    redirect("/dashboard/appointments");
  }

  const { data: newPatient, error } = await supabase
    .from("patients")
    .insert({
      professional_id: appt.professional_id,
      full_name: appt.guest_name,
      email: appt.guest_email,
      whatsapp_number: appt.guest_phone,
      referral_source: "online_booking",
    })
    .select("id")
    .single();

  if (error || !newPatient) {
    redirect(
      "/dashboard/appointments?error=" +
        encodeURIComponent(
          error
            ? friendlyDbError(error, "el paciente")
            : "No se pudo crear el paciente.",
        ),
    );
  }

  await supabase
    .from("appointments")
    .update({ patient_id: newPatient.id })
    .eq("id", appointmentId);

  revalidatePath("/dashboard/appointments");
  redirect(`/dashboard/patients/${newPatient.id}`);
}
