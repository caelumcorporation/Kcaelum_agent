"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function timeOrNull(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  return v;
}

function intOrDefault(
  formData: FormData,
  key: string,
  fallback: number,
): number {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export async function saveAvailability(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const slotDuration = intOrDefault(formData, "slot_duration_minutes", 30);
  const followupDays = intOrDefault(formData, "default_followup_days", 30);

  // Días por defecto del siguiente control (migración 0028). Tolerante: si la
  // columna no existe todavía, ignoramos el error y seguimos con la
  // disponibilidad, que sí es funcionalidad existente.
  const { error: followupError } = await supabase
    .from("professionals")
    .update({ default_followup_days: followupDays })
    .eq("id", user.id);
  if (followupError) {
    console.warn(
      "[settings/saveAvailability] default_followup_days no guardado:",
      followupError.message,
    );
  }

  const rows = WEEKDAYS.flatMap((weekday) => {
    const enabled = formData.get(`enabled_${weekday}`) === "on";
    if (!enabled) return [];
    const start = timeOrNull(formData, `start_${weekday}`);
    const end = timeOrNull(formData, `end_${weekday}`);
    if (!start || !end || start >= end) return [];
    return [
      {
        professional_id: user.id,
        weekday,
        start_time: start,
        end_time: end,
        slot_duration_minutes: slotDuration,
        active: true,
      },
    ];
  });

  // Reemplazamos toda la disponibilidad del profesional.
  await supabase
    .from("professional_availability")
    .delete()
    .eq("professional_id", user.id);

  if (rows.length > 0) {
    const { error } = await supabase
      .from("professional_availability")
      .insert(rows);
    if (error) {
      redirect(
        "/dashboard/settings?tab=reservas&error=" +
          encodeURIComponent(error.message),
      );
    }
  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/appointments");
  redirect("/dashboard/settings?tab=reservas&saved=1");
}
