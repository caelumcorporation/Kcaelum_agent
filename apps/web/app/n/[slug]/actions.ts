"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export async function bookAppointmentBySlug(
  slug: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const slot = str(formData, "slot_at");
  const name = str(formData, "guest_name");
  const email = str(formData, "guest_email");
  const phone = str(formData, "guest_phone");
  const notes = str(formData, "notes");

  if (!slot || !name || !email) {
    redirect(
      `/n/${slug}?error=` +
        encodeURIComponent("Completa nombre, correo y elige un horario."),
    );
  }

  const { error } = await supabase.rpc("book_appointment_by_slug", {
    p_slug: slug,
    p_scheduled_at: slot,
    p_guest_name: name,
    p_guest_email: email,
    p_guest_phone: phone,
    p_notes: notes,
  });

  if (error) {
    redirect(
      `/n/${slug}?error=` +
        encodeURIComponent(error.message ?? "No pudimos reservar tu cita."),
    );
  }

  redirect(`/n/${slug}?reserved=1&slot=${encodeURIComponent(slot)}`);
}
