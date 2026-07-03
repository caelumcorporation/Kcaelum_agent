import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PortalApp } from "@/components/portal/portal-app";
import { accentStyle } from "@/lib/branding";
import { createServiceClient } from "@/lib/supabase/service";

// Portal del paciente (web, modo oscuro cinemático, mobile-first).
//
// Acceso POR TOKEN, igual que el plan compartido (/plan/[token]): no hay login
// de paciente. El portal_token (migración 0045) actúa como credencial; lo
// resolvemos con el SERVICE CLIENT (bypassa RLS) porque no hay sesión de
// usuario. El [slug] del nutri va en la URL solo por estética/branding; la
// autorización real la da el token.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mi portal · KCAELUM Nutrition",
  robots: { index: false, follow: false },
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_ACCENT = "#1F4E3D";

// Mapea el display_font del profesional (enum BD) a una familia CSS concreta.
function displayFontFamily(font: string | null | undefined): string | null {
  switch (font) {
    case "fraunces":
      return "'Fraunces', serif";
    case "editorial-new":
      return "'PP Editorial New', serif";
    case "dm-serif":
      return "'DM Serif Display', serif";
    default:
      return null;
  }
}

export default async function PatientPortalPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  // 1. Resolver el token → paciente. El token es la credencial.
  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, professional_id, full_name, gender, birth_date, goal, initial_weight_kg, target_weight_kg, height_cm, email, phone",
    )
    .eq("portal_token", token)
    .maybeSingle();
  if (!patient) notFound();

  // 2. Cargar profesional (branding), plan activo, mediciones y citas en
  //    paralelo. Todo con el service client.
  const [{ data: professional }, { data: brand }, { data: activePlan }] =
    await Promise.all([
      supabase
        .from("professionals")
        .select(
          "full_name, specialty, professional_license, pdf_accent_color, accent_color, display_font",
        )
        .eq("id", patient.professional_id)
        .maybeSingle(),
      supabase
        .from("professionals")
        .select("brand_name, logo_url")
        .eq("id", patient.professional_id)
        .maybeSingle(),
      supabase
        .from("meal_plans")
        .select(
          "id, title, description, total_calories, start_date, end_date",
        )
        .eq("patient_id", patient.id)
        .eq("active", true)
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  // 3. Comidas + items del plan activo (mismo shape que /plan/[token]).
  let meals: MealRow[] = [];
  const itemsByMeal: Record<string, ItemRow[]> = {};
  if (activePlan) {
    const { data: mealsData } = await supabase
      .from("meals")
      .select("id, meal_type, name, description, calories, order_index")
      .eq("meal_plan_id", activePlan.id)
      .order("order_index");
    meals = (mealsData ?? []) as MealRow[];

    const mealIds = meals.map((m) => m.id);
    if (mealIds.length > 0) {
      const { data: items } = await supabase
        .from("meal_items")
        .select(
          "id, meal_id, custom_name, quantity_g, household_measure, order_index, foods(name)",
        )
        .in("meal_id", mealIds)
        .order("order_index");
      ((items ?? []) as unknown as ItemRow[]).forEach((it) => {
        const arr = itemsByMeal[it.meal_id] ?? [];
        arr.push(it);
        itemsByMeal[it.meal_id] = arr;
      });
    }
  }

  // 4. Mediciones recientes (peso + fechas), de la más reciente a la más
  //    antigua. Filtramos las que tienen peso para el historial/sparkline.
  const { data: measurementsRaw } = await supabase
    .from("measurements")
    .select("id, measured_at, weight_kg, body_fat_percent, waist_cm")
    .eq("patient_id", patient.id)
    .order("measured_at", { ascending: false })
    .limit(24);
  const measurements: MeasurementRow[] = (measurementsRaw ?? []).filter(
    (m): m is MeasurementRow => m.weight_kg != null,
  );

  // 5. Próximas citas (programadas/confirmadas, futuras), de la más próxima
  //    a la más lejana.
  const nowIso = new Date().toISOString();
  const { data: appointmentsRaw } = await supabase
    .from("appointments")
    .select(
      "id, scheduled_at, duration_minutes, status, type, modality, meeting_url",
    )
    .eq("patient_id", patient.id)
    .in("status", ["scheduled", "confirmed"])
    .gte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(8);
  const appointments: AppointmentRow[] = (appointmentsRaw ?? []) as AppointmentRow[];

  // 5b. Comidas cumplidas en los últimos 7 días, agrupadas por fecha local
  //     (Lima), para el selector de día + estado ✓ por día del plan.
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const { data: weekLogs } = await supabase
    .from("meal_logs")
    .select("meal_type, logged_at")
    .eq("patient_id", patient.id)
    .gte("logged_at", weekStart.toISOString());
  const limaDate = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(
      new Date(iso),
    ); // YYYY-MM-DD
  const completedByDate: Record<string, string[]> = {};
  for (const l of weekLogs ?? []) {
    const key = limaDate(l.logged_at);
    (completedByDate[key] ??= []).push(l.meal_type);
  }
  const todayKey = limaDate(new Date().toISOString());

  // 5c. Mensajes del chat (tolerante: si la migración 0048 no está aplicada,
  //     Supabase devuelve error y mostramos el hilo vacío).
  const { data: messagesRaw } = await supabase
    .from("portal_messages")
    .select("id, sender, body, created_at")
    .eq("patient_id", patient.id)
    .order("created_at", { ascending: true })
    .limit(100);
  const messages = (messagesRaw ?? []).map((m) => ({
    id: m.id as string,
    sender: m.sender as "patient" | "professional",
    body: m.body as string,
    createdAt: m.created_at as string,
  }));

  // 5d. Mi historial: consultas completadas (SIN internal_notes), reportes
  //     semanales y todos los planes. internal_notes nunca se selecciona →
  //     las notas privadas del nutri jamás llegan al portal del paciente.
  const { data: consultsRaw } = await supabase
    .from("consultations")
    .select("id, type, started_at, completed_at")
    .eq("patient_id", patient.id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(40);
  const consultList = consultsRaw ?? [];
  const oldestConsultId =
    consultList.length > 0 ? consultList[consultList.length - 1]?.id : undefined;
  const historyConsultations = consultList.map((c) => ({
    id: c.id as string,
    date: (c.completed_at ?? c.started_at) as string | null,
    type: (c.type as string | null) ?? null,
    isFirst: c.id === oldestConsultId,
  }));

  const { data: reportesRaw } = await supabase
    .from("reportes_semanales")
    .select(
      "id, fecha_reporte, peso_max, peso_min, energia, digestivo, hambre, calidad_sueno, precision_dieta",
    )
    .eq("patient_id", patient.id)
    .order("fecha_reporte", { ascending: false })
    .limit(20);
  const clean = (v: unknown) =>
    typeof v === "string" ? v.replace(/_/g, " ") : "";
  const historyReportes = (reportesRaw ?? []).map((r) => {
    const symptoms: string[] = [];
    if (r.energia === "baja" || r.energia === "muy_baja")
      symptoms.push("energía baja");
    if (r.calidad_sueno === "mala" || r.calidad_sueno === "muy_mala")
      symptoms.push("mal sueño");
    if (r.digestivo && r.digestivo !== "regular")
      symptoms.push(`digestión ${clean(r.digestivo)}`);
    if (r.hambre === "mucha_hambre") symptoms.push("mucha hambre");
    const responses: Record<string, string> = {};
    if (r.energia) responses["Energía"] = clean(r.energia);
    if (r.hambre) responses["Hambre"] = clean(r.hambre);
    if (r.digestivo) responses["Digestión"] = clean(r.digestivo);
    if (r.calidad_sueno) responses["Sueño"] = clean(r.calidad_sueno);
    if (r.precision_dieta)
      responses["Precisión del plan"] = clean(r.precision_dieta);
    return {
      id: r.id as string,
      fecha: (r.fecha_reporte as string | null) ?? null,
      peso: numOrNull(r.peso_max ?? r.peso_min),
      symptoms,
      responses,
    };
  });

  const { data: plansRaw } = await supabase
    .from("meal_plans")
    .select("id, title, total_calories, start_date, end_date, active")
    .eq("patient_id", patient.id)
    .order("start_date", { ascending: false })
    .limit(20);
  const historyPlans = (plansRaw ?? []).map((p) => ({
    id: p.id as string,
    title: (p.title as string) ?? "Plan",
    totalCalories: p.total_calories as number | null,
    startDate: (p.start_date as string | null) ?? null,
    endDate: (p.end_date as string | null) ?? null,
    active: Boolean(p.active),
  }));

  // 6. Branding: acento (pdf_accent_color → accent_color → default) y nombre
  //    de marca, igual que /plan/[token].
  const rawAccent =
    (professional?.pdf_accent_color && HEX_RE.test(professional.pdf_accent_color)
      ? professional.pdf_accent_color
      : null) ??
    (professional?.accent_color && HEX_RE.test(professional.accent_color)
      ? professional.accent_color
      : null) ??
    DEFAULT_ACCENT;
  const brandName =
    brand?.brand_name?.trim() || professional?.full_name || "Tu nutricionista";
  const fontFamily = displayFontFamily(professional?.display_font);

  const rootStyle: CSSProperties = {
    ...accentStyle(rawAccent),
    ...(fontFamily ? ({ "--font-display": fontFamily } as CSSProperties) : {}),
  };

  return (
    <div className="dark min-h-screen bg-cream" style={rootStyle}>
      <PortalApp
        token={token}
        completedByDate={completedByDate}
        todayKey={todayKey}
        messages={messages}
        patient={{
          fullName: patient.full_name,
          goal: patient.goal,
          initialWeightKg: numOrNull(patient.initial_weight_kg),
          targetWeightKg: numOrNull(patient.target_weight_kg),
          heightCm: numOrNull(patient.height_cm),
          email: patient.email,
          phone: patient.phone,
        }}
        professional={{
          fullName: professional?.full_name ?? brandName,
          brandName,
          specialty: professional?.specialty ?? null,
          license: professional?.professional_license ?? null,
          logoUrl: brand?.logo_url ?? null,
        }}
        plan={
          activePlan
            ? {
                title: activePlan.title,
                description: activePlan.description,
                totalCalories: activePlan.total_calories,
                meals: meals.map((m) => ({
                  id: m.id,
                  mealType: m.meal_type,
                  name: m.name,
                  description: m.description,
                  calories: m.calories,
                  items: (itemsByMeal[m.id] ?? []).map((it) => ({
                    id: it.id,
                    name: it.foods?.name ?? it.custom_name ?? "Alimento",
                    quantityG: numOrNull(it.quantity_g),
                    householdMeasure: it.household_measure,
                  })),
                })),
              }
            : null
        }
        measurements={measurements.map((m) => ({
          id: m.id,
          measuredAt: m.measured_at,
          weightKg: Number(m.weight_kg),
          bodyFatPercent: numOrNull(m.body_fat_percent),
          waistCm: numOrNull(m.waist_cm),
        }))}
        appointments={appointments.map((a) => ({
          id: a.id,
          scheduledAt: a.scheduled_at,
          durationMinutes: a.duration_minutes ?? 30,
          status: a.status,
          type: a.type,
          modality: a.modality,
          meetingUrl: a.meeting_url,
        }))}
        history={{
          consultations: historyConsultations,
          reportes: historyReportes,
          plans: historyPlans,
        }}
      />
    </div>
  );
}

// Supabase devuelve numeric como string a veces; normalizamos a number | null.
function numOrNull(v: number | string | null | undefined): number | null {
  if (v == null) return null;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? n : null;
}

type MealRow = {
  id: string;
  meal_type: string;
  name: string;
  description: string | null;
  calories: number | null;
  order_index: number | null;
};

type ItemRow = {
  id: string;
  meal_id: string;
  custom_name: string | null;
  quantity_g: number | string | null;
  household_measure: string | null;
  order_index: number | null;
  foods: { name: string } | null;
};

type MeasurementRow = {
  id: string;
  measured_at: string;
  weight_kg: number | string;
  body_fat_percent: number | string | null;
  waist_cm: number | string | null;
};

type AppointmentRow = {
  id: string;
  scheduled_at: string;
  duration_minutes: number | null;
  status: string;
  type: string | null;
  modality: string | null;
  meeting_url: string | null;
};
