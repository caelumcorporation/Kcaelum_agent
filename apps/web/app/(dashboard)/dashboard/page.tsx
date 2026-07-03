import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, UserPlus } from "lucide-react";

import {
  ActividadReciente,
  type ActivityRow,
} from "@/components/dashboard/actividad-reciente";
import { AgendaHoy, type AgendaItem } from "@/components/dashboard/agenda-hoy";
import { CockpitKpis } from "@/components/dashboard/cockpit-kpis";
import {
  DashboardMarquee,
  type MarqueeStats,
} from "@/components/dashboard/dashboard-marquee";
import {
  NecesitanAtencion,
  type AttentionItem,
} from "@/components/dashboard/necesitan-atencion";
import { PageHeader } from "@/components/dashboard/page-header";
import { PendingToday } from "@/components/dashboard/pending-today";
import {
  BestPatientsMonth,
  type BestPatient,
} from "@/components/dashboard/widgets/best-patients-month";
import {
  UncontactedPatients,
  type UncontactedPatient,
} from "@/components/dashboard/widgets/uncontacted-patients";
import { buttonVariants } from "@/components/ui/button";
import { getSetupStatus } from "@/lib/onboarding/professional-setup";
import { getProfessional } from "@/lib/queries/professional";
import { getUpcomingReminders } from "@/lib/whatsapp/reminders";
import { createClient } from "@/lib/supabase/server";
import { restoreAccountDeletion } from "@/app/(dashboard)/dashboard/settings/security/deletion-actions";
import { cn, formatGoal } from "@/lib/utils";

const MEALS_PER_DAY = 5;

export default async function DashboardHomePage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user!.id;

  const professional = await getProfessional(userId);
  const displayName =
    professional?.full_name ?? user!.email?.split("@")[0] ?? "Bienvenido";
  const nutriName =
    professional?.brand_name?.trim() || professional?.full_name || "tu nutricionista";

  // Pacientes activos.
  const { data: activePatients } = await supabase
    .from("patients")
    .select(
      "id, full_name, goal, created_at, last_contacted_at, whatsapp_number, phone",
    )
    .eq("professional_id", userId)
    .eq("active", true);
  const patientList = activePatients ?? [];
  const patientIds = patientList.map((p) => p.id);

  // Objetivos multi (mig 0074): query tolerante. Se prefiere goals[0] (chips) y
  // se cae al enum legacy `goal`. Mismo criterio que el listado y el perfil.
  const goalsByPatient = new Map<string, string[]>();
  if (patientIds.length > 0) {
    const { data: goalsRows } = await supabase
      .from("patients")
      .select("id, goals")
      .in("id", patientIds);
    for (const r of goalsRows ?? []) {
      const arr = Array.isArray((r as { goals?: unknown }).goals)
        ? ((r as { goals?: string[] }).goals ?? []).filter(Boolean)
        : [];
      if (arr.length > 0) goalsByPatient.set(r.id as string, arr);
    }
  }

  const now = new Date();

  // Agenda de hoy (zona horaria Lima): citas vivas del día.
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const { data: todayAppointments } = await supabase
    .from("appointments")
    .select(
      "id, patient_id, guest_name, scheduled_at, duration_minutes, status, type, modality, meeting_url, patients(full_name)",
    )
    .eq("professional_id", userId)
    .in("status", ["scheduled", "confirmed"])
    .gte("scheduled_at", dayStart.toISOString())
    .lt("scheduled_at", dayEnd.toISOString())
    .order("scheduled_at", { ascending: true });

  const fmtTime = (iso: string) =>
    new Intl.DateTimeFormat("es-PE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "America/Lima",
    }).format(new Date(iso));
  const typeLabel: Record<string, string> = {
    first_visit: "Primera consulta",
    consultation: "Consulta",
    follow_up: "Seguimiento",
    check_in: "Control",
  };
  // La primera cita aún no terminada es la "actual" (badge Ahora / Unirse).
  let nowMarked = false;
  const agendaItems: AgendaItem[] = (todayAppointments ?? []).map((a) => {
    const rel = a.patients as unknown as
      | { full_name: string }
      | { full_name: string }[]
      | null;
    const relName = Array.isArray(rel) ? rel[0]?.full_name : rel?.full_name;
    const name = relName ?? a.guest_name ?? "Reserva";
    const modalityLabel = a.modality === "online" ? "virtual" : "presencial";
    const tLabel = typeLabel[a.type ?? "consultation"] ?? "Consulta";
    const endMs =
      new Date(a.scheduled_at).getTime() + (a.duration_minutes ?? 30) * 60000;
    const isNow = !nowMarked && endMs >= now.getTime();
    if (isNow) nowMarked = true;
    let badge: AgendaItem["badge"] = null;
    if (!isNow) {
      if (a.type === "first_visit") badge = { label: "Nueva", tone: "nueva" };
      else if (a.modality !== "online")
        badge = { label: "Presencial", tone: "presencial" };
    }
    return {
      id: a.id,
      time: fmtTime(a.scheduled_at),
      patientId: a.patient_id,
      patientName: name,
      detail: `${tLabel} · ${modalityLabel}`,
      modality: a.modality === "online" ? "online" : "in_person",
      meetingUrl: a.meeting_url,
      isNow,
      badge,
    };
  });
  const appointmentsCount = agendaItems.length;

  // Pacientes nuevos esta semana (delta KPI).
  const weekAgo = new Date(now.getTime() - 7 * 86400000).getTime();
  const nuevosSemana = patientList.filter(
    (p) => p.created_at && new Date(p.created_at).getTime() >= weekAgo,
  ).length;

  // Ingresos del mes (pagos cobrados).
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const { data: paymentRows } = await supabase
    .from("payments")
    .select("amount, paid_at, status")
    .eq("professional_id", userId)
    .eq("status", "paid")
    .gte("paid_at", monthStart.toISOString());
  const monthIncome = (paymentRows ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0,
  );

  // Mes anterior (delta % de ingresos).
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const { data: prevPaymentRows } = await supabase
    .from("payments")
    .select("amount")
    .eq("professional_id", userId)
    .eq("status", "paid")
    .gte("paid_at", prevMonthStart.toISOString())
    .lt("paid_at", monthStart.toISOString());
  const prevMonthIncome = (prevPaymentRows ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0,
  );
  const ingresosDelta =
    prevMonthIncome > 0
      ? `${monthIncome >= prevMonthIncome ? "+" : ""}${Math.round(
          ((monthIncome - prevMonthIncome) / prevMonthIncome) * 100,
        )}%`
      : null;

  // Cobros pendientes (para "Necesitan atención").
  const { data: pendingPayments } = await supabase
    .from("payments")
    .select("amount, patient_id, patients(full_name)")
    .eq("professional_id", userId)
    .eq("status", "pending");
  const pendingTotal = (pendingPayments ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0,
  );
  const pendingNames = (pendingPayments ?? [])
    .map((p) => {
      const rel = p.patients as unknown as
        | { full_name: string }
        | { full_name: string }[]
        | null;
      return Array.isArray(rel) ? rel[0]?.full_name : rel?.full_name;
    })
    .filter((n): n is string => Boolean(n))
    .map((n) => n.split(" ")[0]);

  // Adherencia 30d + pacientes que necesitan atención + tendencia 8 semanas.
  // Traemos 56 días para alimentar el sparkline; la adherencia 30d usa el
  // subconjunto reciente para no alterar el cálculo existente.
  const SPARK_WEEKS = 8;
  const since30 = new Date(now.getTime() - 30 * 86400000).toISOString();
  const since56 = new Date(
    now.getTime() - SPARK_WEEKS * 7 * 86400000,
  ).toISOString();
  const logsByPatient = new Map<string, number>();
  const lastLogByPatient = new Map<string, string>();
  const weeklyLogs = new Array<number>(SPARK_WEEKS).fill(0);
  if (patientIds.length > 0) {
    const { data: logs } = await supabase
      .from("meal_logs")
      .select("patient_id, logged_at")
      .in("patient_id", patientIds)
      .gte("logged_at", since56);
    for (const l of logs ?? []) {
      if (l.logged_at >= since30) {
        logsByPatient.set(l.patient_id, (logsByPatient.get(l.patient_id) ?? 0) + 1);
      }
      const prev = lastLogByPatient.get(l.patient_id);
      if (!prev || l.logged_at > prev) lastLogByPatient.set(l.patient_id, l.logged_at);
      // Bucket semanal: 0 = semana más reciente; lo guardamos antigua→reciente.
      const ageDays =
        (now.getTime() - new Date(l.logged_at).getTime()) / 86400000;
      const wk = Math.floor(ageDays / 7);
      if (wk >= 0 && wk < SPARK_WEEKS) weeklyLogs[SPARK_WEEKS - 1 - wk]! += 1;
    }
  }

  // Última medición por paciente (fecha + peso para la tabla de actividad).
  const lastMeasurementByPatient = new Map<string, string>();
  const lastWeightByPatient = new Map<string, number | null>();
  if (patientIds.length > 0) {
    const { data: meas } = await supabase
      .from("measurements")
      .select("patient_id, measured_at, weight_kg")
      .in("patient_id", patientIds)
      .order("measured_at", { ascending: false });
    for (const m of meas ?? []) {
      if (!lastMeasurementByPatient.has(m.patient_id)) {
        lastMeasurementByPatient.set(m.patient_id, m.measured_at);
        lastWeightByPatient.set(
          m.patient_id,
          m.weight_kg != null ? Number(m.weight_kg) : null,
        );
      }
    }
  }

  // Pacientes con plan activo: la adherencia solo tiene sentido si hay un plan
  // que seguir. Sin plan no se marca "Adherencia 0%" (M4/U4).
  const patientsWithActivePlan = new Set<string>();
  if (patientIds.length > 0) {
    const { data: activePlanRows } = await supabase
      .from("meal_plans")
      .select("patient_id")
      .eq("active", true)
      .in("patient_id", patientIds);
    for (const r of activePlanRows ?? []) {
      if (r.patient_id) patientsWithActivePlan.add(r.patient_id as string);
    }
  }

  const expected30 = 30 * MEALS_PER_DAY;
  const adherences: number[] = [];
  const adherenceByPatient = new Map<string, number>();
  // Adherencia "para mostrar": null cuando no hay plan activo o no hay registros
  // → la tabla pinta badge neutro "Sin data" en vez de "Riesgo" rojo (B3).
  const adherenceDisplayByPatient = new Map<string, number | null>();
  const needAttention: { id: string; name: string; reason: string }[] = [];
  for (const p of patientList) {
    const hasActivePlan = patientsWithActivePlan.has(p.id);
    const logCount = logsByPatient.get(p.id) ?? 0;
    const adh = Math.min(100, Math.round((logCount / expected30) * 100));
    adherenceByPatient.set(p.id, adh);
    adherenceDisplayByPatient.set(
      p.id,
      hasActivePlan && logCount > 0 ? adh : null,
    );
    if (logCount > 0) adherences.push(adh);

    const lastMeas = lastMeasurementByPatient.get(p.id);
    const daysSinceMeas = lastMeas
      ? Math.floor((now.getTime() - new Date(lastMeas).getTime()) / 86400000)
      : null;
    // Solo se marca adherencia baja si el paciente tiene plan activo. Con plan
    // pero sin registros aún, se muestra un mensaje claro en vez de "0%".
    if (hasActivePlan && adh < 40) {
      needAttention.push({
        id: p.id,
        name: p.full_name,
        reason:
          logCount === 0 ? "Sin data de adherencia aún" : `Adherencia ${adh}%`,
      });
    } else if (daysSinceMeas == null || daysSinceMeas > 30) {
      needAttention.push({
        id: p.id,
        name: p.full_name,
        reason:
          daysSinceMeas == null
            ? "Sin mediciones"
            : `Sin medir hace ${daysSinceMeas}d`,
      });
    }
  }
  const avgAdherence =
    adherences.length > 0
      ? Math.round(adherences.reduce((a, b) => a + b, 0) / adherences.length)
      : null;

  // Sparkline: adherencia agregada por semana (logs / esperado), 0-100.
  const weeklyCapacity = patientList.length * 7 * MEALS_PER_DAY;
  const adherenceTrend =
    weeklyCapacity > 0
      ? weeklyLogs.map((c) => Math.min(100, Math.round((c / weeklyCapacity) * 100)))
      : [];
  const adherenciaDelta =
    adherenceTrend.length >= 2
      ? (() => {
          const last = adherenceTrend[adherenceTrend.length - 1]!;
          const prev = adherenceTrend[adherenceTrend.length - 2]!;
          const d = last - prev;
          return d === 0 ? null : `${d > 0 ? "+" : ""}${d}`;
        })()
      : null;

  // Planes vencidos: planes activos cuyo end_date ya pasó (marquee + señal).
  let planesVencidos = 0;
  if (patientIds.length > 0) {
    const todayISO = dayStart.toISOString().slice(0, 10);
    const { count } = await supabase
      .from("meal_plans")
      .select("id", { count: "exact", head: true })
      .eq("professional_id", userId)
      .eq("active", true)
      .not("end_date", "is", null)
      .lt("end_date", todayISO);
    if (typeof count === "number") planesVencidos = count;
  }

  // Mensajes del portal sin leer (señal global en el cockpit).
  let unreadMessages = 0;
  if (patientIds.length > 0) {
    const { count } = await supabase
      .from("portal_messages")
      .select("id", { count: "exact", head: true })
      .eq("sender", "patient")
      .is("read_at", null)
      .in("patient_id", patientIds);
    if (typeof count === "number") unreadMessages = count;
  }

  // Items para "Necesitan tu atención": adherencia baja / sin medir + cobros.
  const attentionItems: AttentionItem[] = [];
  if (unreadMessages > 0) {
    attentionItems.push({
      id: "mensajes-sin-leer",
      href: "/dashboard/patients",
      title: `${unreadMessages} ${unreadMessages === 1 ? "mensaje sin leer" : "mensajes sin leer"}`,
      detail: "Tus pacientes te escribieron desde el portal",
      tone: "warn",
    });
  }
  for (const p of needAttention.slice(0, 4)) {
    const isAdh = p.reason.startsWith("Adherencia");
    attentionItems.push({
      id: p.id,
      href: `/dashboard/patients/${p.id}`,
      title: p.name,
      detail: p.reason,
      tone: isAdh ? "danger" : "warn",
    });
  }
  if (pendingTotal > 0) {
    const money = new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: "PEN",
      maximumFractionDigits: 0,
    }).format(pendingTotal);
    const namesLabel =
      pendingNames.length > 0
        ? `${money} · ${pendingNames.slice(0, 2).join(" y ")}`
        : money;
    const pendingCount = pendingPayments?.length ?? 0;
    attentionItems.push({
      id: "cobros-pendientes",
      href: "/dashboard/finances",
      title: `${pendingCount} ${pendingCount === 1 ? "cobro pendiente" : "cobros pendientes"}`,
      detail: namesLabel,
      tone: "warn",
    });
  }
  const attentionTotal =
    needAttention.length +
    (pendingTotal > 0 ? 1 : 0) +
    (unreadMessages > 0 ? 1 : 0);

  // Recordatorios de hoy (widget).
  const reminders = await getUpcomingReminders(supabase, userId, nutriName);

  // Banner de setup si la cuenta está incompleta.
  const setup = await getSetupStatus(supabase, userId);

  // Widget "Mejores del mes": top 3 por adherencia (>0), desc.
  const bestPatients: BestPatient[] = patientList
    .map((p) => ({
      id: p.id,
      name: p.full_name,
      adherence: adherenceByPatient.get(p.id) ?? 0,
    }))
    .filter((p) => p.adherence > 0)
    .sort((a, b) => b.adherence - a.adherence)
    .slice(0, 3);

  // Widget "Sin contactar +30d": activos cuyo último contacto (o, si nunca se
  // les contactó, su fecha de alta) es de hace más de 30 días. Usar created_at
  // como referencia evita listar pacientes recién creados (B2). Más antiguos
  // primero. Top 5.
  const contactCutoff = now.getTime() - 30 * 86400000;
  const contactBaseline = (p: (typeof patientList)[number]): number | null => {
    const iso = p.last_contacted_at ?? p.created_at;
    if (!iso) return null;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? null : t;
  };
  const uncontactedPatients: UncontactedPatient[] = patientList
    .filter((p) => {
      const t = contactBaseline(p);
      return t != null && t < contactCutoff;
    })
    .sort((a, b) => (contactBaseline(a) ?? 0) - (contactBaseline(b) ?? 0))
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      name: p.full_name,
      whatsapp: p.whatsapp_number ?? p.phone ?? null,
      lastContactedAt: p.last_contacted_at ?? null,
    }));

  const today = new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(now);

  // Marquee de stats + tabla "Actividad reciente" (showcase dashboard v8-max).
  const fmtMeasDate = (iso: string) =>
    new Intl.DateTimeFormat("es-PE", {
      day: "numeric",
      month: "short",
      timeZone: "America/Lima",
    }).format(new Date(iso));
  const actividadRows: ActivityRow[] = patientList
    .map((p) => {
      const measIso = lastMeasurementByPatient.get(p.id) ?? null;
      const weight = lastWeightByPatient.get(p.id) ?? null;
      return {
        row: {
          id: p.id,
          name: p.full_name,
          goal: goalsByPatient.get(p.id)?.[0] ?? formatGoal(p.goal),
          lastMeasurement:
            measIso != null
              ? `${fmtMeasDate(measIso)}${weight != null ? ` · ${weight} kg` : ""}`
              : null,
          adherence: adherenceDisplayByPatient.get(p.id) ?? null,
        } satisfies ActivityRow,
        sortKey: measIso ? new Date(measIso).getTime() : 0,
      };
    })
    .sort((a, b) => b.sortKey - a.sortKey)
    .slice(0, 8)
    .map((x) => x.row);

  const marqueeStats: MarqueeStats = {
    adherencia: avgAdherence,
    nuevosSemana,
    ingresosMes: monthIncome,
    citasHoy: appointmentsCount,
    planesVencidos,
    cobrosPendientes: pendingPayments?.length ?? 0,
  };

  const citasCount = appointmentsCount;
  const atencionCount = attentionTotal;
  const greetingSub =
    citasCount === 0 && atencionCount === 0 ? (
      "El pulso de tu consultorio hoy."
    ) : (
      <>
        Tienes{" "}
        <strong className="text-ink">
          {citasCount} {citasCount === 1 ? "cita" : "citas"}
        </strong>{" "}
        hoy y{" "}
        <strong className="text-destructive">
          {atencionCount} {atencionCount === 1 ? "cosa" : "cosas"}
        </strong>{" "}
        que {atencionCount === 1 ? "necesita" : "necesitan"} tu atención.
      </>
    );

  const deletionDate = professional?.scheduled_deletion_at
    ? new Intl.DateTimeFormat("es-PE", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(professional.scheduled_deletion_at))
    : null;

  return (
    <div className="space-y-8">
      {deletionDate ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-50/50 px-5 py-3">
          <p className="text-sm text-ink">
            Tu cuenta está programada para eliminación el{" "}
            <strong>{deletionDate}</strong>. ¿Quieres cancelar?
          </p>
          <form action={restoreAccountDeletion}>
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Restaurar mi cuenta
            </button>
          </form>
        </div>
      ) : null}

      <div className="kc-enter-item" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <PageHeader
          eyebrow={`Resumen · ${today}`}
          title={`Buen día, ${displayName}.`}
          sub={greetingSub}
          actions={
            <Link
              href="/dashboard/patients/new"
              className={cn(buttonVariants({ variant: "primary", size: "default" }))}
            >
              <UserPlus aria-hidden="true" /> Nuevo paciente
            </Link>
          }
        />
      </div>

      {setup.onboardedAt !== null && setup.pct < 100 ? (
        <Link
          href="/dashboard/settings"
          className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent-glow px-5 py-3 text-sm text-ink hover:border-accent"
        >
          <span>
            Tu cuenta está al <strong>{setup.pct}%</strong> configurada —
            completa tu marca, sedes y tarifas.
          </span>
          <ArrowRight className="size-4 text-accent" aria-hidden="true" />
        </Link>
      ) : null}

      {/* Marquee de stats — banda oscura con el pulso del consultorio */}
      <DashboardMarquee stats={marqueeStats} />

      {/* HERO ROW — agenda de hoy (2/3) · necesitan atención (1/3) */}
      <div
        className="kc-enter-item grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]"
        style={{ "--kc-i": 2 } as React.CSSProperties}
      >
        <AgendaHoy items={agendaItems} />
        <NecesitanAtencion items={attentionItems} total={attentionTotal} />
      </div>

      {/* KPIs del cockpit — count-up + sparkline (handoff §06) */}
      <CockpitKpis
        pacientes={patientList.length}
        ingresos={monthIncome}
        adherencia={avgAdherence}
        sparkline={adherenceTrend}
        pacientesDelta={nuevosSemana > 0 ? `+${nuevosSemana} sem.` : null}
        ingresosDelta={ingresosDelta}
        adherenciaDelta={adherenciaDelta}
      />

      {/* Actividad reciente — tabla editorial ordenada por última medición */}
      {actividadRows.length > 0 ? (
        <ActividadReciente rows={actividadRows} />
      ) : null}

      {/* Widgets de relación con pacientes — mejores del mes · sin contactar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BestPatientsMonth patients={bestPatients} />
        <UncontactedPatients patients={uncontactedPatients} />
      </div>

      {/* Recordatorios de WhatsApp del día (no en mockup; widget operativo) */}
      <PendingToday reminders={reminders} />
    </div>
  );
}
