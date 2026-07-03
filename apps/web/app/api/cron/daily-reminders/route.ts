import { NextResponse, type NextRequest } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";
import { sendAppointmentReminderEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

// Cron diario: envía recordatorios por email a pacientes con cita ~24h adelante.
// Auth por CRON_SECRET (Vercel manda Authorization: Bearer <CRON_SECRET>).
// El recordatorio por WhatsApp es modo copy (manual) desde el widget del home.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET no configurado." },
      { status: 503 },
    );
  }
  const auth = request.headers.get("authorization") ?? "";
  if (auth.replace(/^Bearer\s+/i, "").trim() !== secret) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "SUPABASE_SECRET_KEY no configurado." },
      { status: 503 },
    );
  }

  const now = new Date();
  const from = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const to = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const { data: appts, error } = await supabase
    .from("appointments")
    .select(
      "id, scheduled_at, professional_id, patient_id, guest_name, guest_email",
    )
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", to.toISOString())
    .in("status", ["scheduled", "confirmed"]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!appts || appts.length === 0) {
    return NextResponse.json({ sent: 0, skipped: 0, checked: 0 });
  }

  // Cargar nombres de nutris y pacientes referenciados.
  const proIds = [...new Set(appts.map((a) => a.professional_id))];
  const patIds = appts
    .map((a) => a.patient_id)
    .filter((id): id is string => Boolean(id));

  const { data: pros } = await supabase
    .from("professionals")
    .select("id, full_name, brand_name")
    .in("id", proIds);
  const proMap = new Map(
    (pros ?? []).map((p) => [p.id, p.brand_name?.trim() || p.full_name]),
  );

  const patMap = new Map<string, { full_name: string; email: string | null }>();
  if (patIds.length > 0) {
    const { data: pats } = await supabase
      .from("patients")
      .select("id, full_name, email")
      .in("id", patIds);
    for (const p of pats ?? []) {
      patMap.set(p.id, { full_name: p.full_name, email: p.email });
    }
  }

  let sent = 0;
  let skipped = 0;
  for (const a of appts) {
    const pat = a.patient_id ? patMap.get(a.patient_id) : undefined;
    const email = pat?.email ?? a.guest_email ?? null;
    if (!email) {
      skipped++;
      continue;
    }
    const whenLabel = new Date(a.scheduled_at).toLocaleString("es-PE", {
      weekday: "long",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    const result = await sendAppointmentReminderEmail(email, {
      patientName: pat?.full_name ?? a.guest_name ?? null,
      nutriName: proMap.get(a.professional_id) ?? "tu nutricionista",
      whenLabel: `el ${whenLabel}`,
    });
    if (result.ok) sent++;
    else skipped++;
  }

  return NextResponse.json({ checked: appts.length, sent, skipped });
}
