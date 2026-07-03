"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  Home,
  UtensilsCrossed,
  Activity,
  CalendarDays,
  MessageCircle,
  User,
  Video,
  ChevronRight,
  ChevronDown,
  Check,
  Plus,
  ClipboardList,
  History,
  FileText,
  Bell,
  HelpCircle,
  LogOut,
} from "lucide-react";

import Link from "next/link";

import { useCountUp } from "@/lib/motion/use-count-up";

// Portal del paciente — shell móvil oscuro cinemático (KCAELUM v8).
// Acceso por token (sin login); este componente solo pinta datos ya cargados
// por el Server Component padre. Tokens oscuros vía clases v8 (bajo .dark del
// wrapper). Motion: kc-enter-item (stagger con --kc-i), kc-card-lift, kc-draw.
//
// Honestidad de datos: HOME y MEDICIONES derivan sus cifras de las mediciones
// reales; el KPI de "energía restante" se calcula desde el objetivo del plan y
// NO inventa consumo (sin backend de registro de comidas del paciente todavía).
// CHAT es un shell de solo lectura marcado como demo/próximamente.

type Section =
  | "home"
  | "plan"
  | "measurements"
  | "agenda"
  | "chat"
  | "history"
  | "profile";

export type PortalPatient = {
  fullName: string;
  goal: string | null;
  initialWeightKg: number | null;
  targetWeightKg: number | null;
  heightCm: number | null;
  email: string | null;
  phone: string | null;
};

export type PortalProfessional = {
  fullName: string;
  brandName: string;
  specialty: string | null;
  license: string | null;
  logoUrl: string | null;
};

export type PortalMealItem = {
  id: string;
  name: string;
  quantityG: number | null;
  householdMeasure: string | null;
};

export type PortalMeal = {
  id: string;
  mealType: string;
  name: string;
  description: string | null;
  calories: number | null;
  items: PortalMealItem[];
};

export type PortalPlan = {
  title: string;
  description: string | null;
  totalCalories: number | null;
  meals: PortalMeal[];
};

export type PortalMeasurement = {
  id: string;
  measuredAt: string;
  weightKg: number;
  bodyFatPercent: number | null;
  waistCm: number | null;
};

export type PortalAppointment = {
  id: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  type: string | null;
  modality: string | null;
  meetingUrl: string | null;
};

export type PortalMessage = {
  id: string;
  sender: "patient" | "professional";
  body: string;
  createdAt: string;
};

export type PortalHistoryConsultation = {
  id: string;
  date: string | null;
  type: string | null;
  isFirst: boolean;
};

export type PortalHistoryReporte = {
  id: string;
  fecha: string | null;
  peso: number | null;
  symptoms: string[];
  responses: Record<string, string>;
};

export type PortalHistoryPlan = {
  id: string;
  title: string;
  totalCalories: number | null;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
};

export type PortalHistory = {
  consultations: PortalHistoryConsultation[];
  reportes: PortalHistoryReporte[];
  plans: PortalHistoryPlan[];
};

type Props = {
  token: string;
  completedByDate: Record<string, string[]>;
  todayKey: string;
  messages: PortalMessage[];
  patient: PortalPatient;
  professional: PortalProfessional;
  plan: PortalPlan | null;
  measurements: PortalMeasurement[];
  appointments: PortalAppointment[];
  history: PortalHistory;
};

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

const APPT_TYPE_LABEL: Record<string, string> = {
  first_visit: "Primera consulta",
  consultation: "Consulta",
  follow_up: "Control",
  check_in: "Seguimiento",
};

const GOAL_LABEL: Record<string, string> = {
  lose_weight: "Bajar de peso",
  gain_muscle: "Ganar músculo",
  maintain: "Mantenimiento",
  health: "Salud general",
  sports: "Rendimiento deportivo",
};

function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] ?? full;
}

function initials(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const a = parts[0]?.[0] ?? "";
  const b = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (a + b).toUpperCase();
}

const MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "set",
  "oct",
  "nov",
  "dic",
];

function fmtDayMonth(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()] ?? ""}`;
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function daysUntil(iso: string): number {
  const diff = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

// ── Hora Lima / próxima comida ──────────────────────────────────────────────
//
// Las comidas del plan NO traen un horario propio en BD (solo mealType). Para
// poder decir "ahora toca el almuerzo" derivamos un horario por defecto desde
// el tipo de comida (horarios típicos peruanos). Esto es heurístico y solo
// afecta la presentación; nunca se persiste.
const MEAL_TIME: Record<string, string> = {
  breakfast: "07:30",
  morning_snack: "10:30",
  lunch: "13:00",
  afternoon_snack: "16:30",
  dinner: "20:00",
  evening_snack: "22:00",
};

// Minutos transcurridos del día (0–1439) según la hora actual en America/Lima.
// Lima no tiene DST, pero usamos Intl para ser correctos sin hardcodear UTC-5.
function limaMinutesNow(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return h * 60 + m;
}

// Convierte "HH:MM" a minutos del día; null si no se puede parsear.
function hhmmToMinutes(hhmm: string | undefined): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  return h * 60 + min;
}

// Determina la "comida actual / próxima" entre las comidas del plan según la
// hora Lima: la primera cuyo horario por defecto sea >= ahora. Si ya pasaron
// todas (tarde en el día) o ninguna tiene horario conocido, cae a la primera
// comida pendiente (no cumplida) y, en último caso, a la primera comida.
// `doneSet` permite saltar comidas ya cumplidas hoy.
function pickCurrentMeal(
  meals: PortalMeal[],
  doneSet?: Set<string>,
): { meal: PortalMeal; time: string | null } | null {
  if (meals.length === 0) return null;
  const nowMin = limaMinutesNow();

  const pending = meals.filter((m) => !(doneSet?.has(m.mealType) ?? false));
  const pool = pending.length > 0 ? pending : meals;

  // Candidatas con horario conocido, ordenadas por hora.
  const timed = pool
    .map((meal) => ({ meal, min: hhmmToMinutes(MEAL_TIME[meal.mealType]) }))
    .filter((x): x is { meal: PortalMeal; min: number } => x.min != null)
    .sort((a, b) => a.min - b.min);

  if (timed.length > 0) {
    const upcoming = timed.find((x) => x.min >= nowMin) ?? timed[timed.length - 1];
    if (upcoming) {
      return { meal: upcoming.meal, time: MEAL_TIME[upcoming.meal.mealType] ?? null };
    }
  }

  // Sin horarios conocidos: primera pendiente (o primera comida).
  const fallback = pool[0];
  if (!fallback) return null;
  return { meal: fallback, time: MEAL_TIME[fallback.mealType] ?? null };
}

export function PortalApp({
  token,
  completedByDate,
  todayKey,
  messages,
  patient,
  professional,
  plan,
  measurements,
  appointments,
  history,
}: Props) {
  const [section, setSection] = useState<Section>("home");

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-cream text-ink">
      <div className="flex-1 px-5 pb-28 pt-7">
        {section === "home" && (
          <HomeSection
            patient={patient}
            professional={professional}
            plan={plan}
            measurements={measurements}
            appointments={appointments}
            completedByDate={completedByDate}
            todayKey={todayKey}
            onGoMeasurements={() => setSection("measurements")}
            onGoAgenda={() => setSection("agenda")}
            onGoPlan={() => setSection("plan")}
          />
        )}
        {section === "plan" && (
          <PlanSection
            plan={plan}
            brandName={professional.brandName}
            token={token}
            completedByDate={completedByDate}
            todayKey={todayKey}
          />
        )}
        {section === "measurements" && (
          <MeasurementsSection
            measurements={measurements}
            patient={patient}
            token={token}
          />
        )}
        {section === "agenda" && (
          <AgendaSection
            appointments={appointments}
            professional={professional}
          />
        )}
        {section === "chat" && (
          <ChatSection
            professional={professional}
            token={token}
            messages={messages}
            plan={plan}
            history={history}
            onGoPlan={() => setSection("plan")}
          />
        )}
        {section === "history" && (
          <HistorySection
            history={history}
            measurements={measurements}
            patient={patient}
            professional={professional}
          />
        )}
        {section === "profile" && (
          <ProfileSection
            patient={patient}
            professional={professional}
            measurements={measurements}
          />
        )}
      </div>

      <BottomNav active={section} onChange={setSection} />
    </div>
  );
}

// ─────────────────────────────────────────── HOME

function HomeSection({
  patient,
  professional,
  plan,
  measurements,
  appointments,
  completedByDate,
  todayKey,
  onGoMeasurements,
  onGoAgenda,
  onGoPlan,
}: {
  patient: PortalPatient;
  professional: PortalProfessional;
  plan: PortalPlan | null;
  measurements: PortalMeasurement[];
  appointments: PortalAppointment[];
  completedByDate: Record<string, string[]>;
  todayKey: string;
  onGoMeasurements: () => void;
  onGoAgenda: () => void;
  onGoPlan: () => void;
}) {
  const target = plan?.totalCalories ?? null;

  // Comidas cumplidas hoy (Lima). Es dato real (meal_logs): nos sirve tanto para
  // estimar consumo del día como para saber qué comida sigue pendiente.
  const doneToday = new Set(completedByDate[todayKey] ?? []);

  // Consumo del día: suma de calorías de las comidas YA marcadas como cumplidas
  // hoy. Es un dato real (registro del paciente), no inventado. Si ninguna
  // comida marcada tiene calorías cargadas, consumed queda en 0 y la barra
  // refleja el estado real (vacía) en lugar de forzar 100%.
  const consumed =
    plan?.meals.reduce(
      (sum, m) =>
        doneToday.has(m.mealType) && m.calories != null ? sum + m.calories : sum,
      0,
    ) ?? 0;
  const remaining = target != null ? Math.max(0, target - consumed) : null;
  const progressPct =
    target != null && target > 0
      ? Math.min(100, Math.round((consumed / target) * 100))
      : 0;

  // Animamos la cifra grande: energía RESTANTE si hay consumo real registrado;
  // si no hay nada consumido aún, mostramos el objetivo completo del plan.
  const bigNumber = remaining != null ? remaining : (target ?? 0);
  const targetAnim = useCountUp(bigNumber);

  // Próxima comida del plan (heurística de hora Lima), saltando las cumplidas.
  const upcoming = plan ? pickCurrentMeal(plan.meals, doneToday) : null;

  // Progreso de peso real (logro celebrable): kg perdidos/ganados vs inicio.
  const latest = measurements[0]?.weightKg ?? null;
  const baseline =
    patient.initialWeightKg ??
    measurements[measurements.length - 1]?.weightKg ??
    null;
  const delta =
    latest != null && baseline != null
      ? Math.round((latest - baseline) * 10) / 10
      : null;
  const goalDelta =
    patient.targetWeightKg != null && baseline != null
      ? Math.round((patient.targetWeightKg - baseline) * 10) / 10
      : null;

  const nextAppt = appointments[0] ?? null;
  const now = new Date();
  const weekday = now.toLocaleDateString("es-PE", { weekday: "long" });

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-7 flex items-start justify-between"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            {weekday}
          </p>
          <h1 className="mt-1.5 font-display text-[40px] font-extrabold uppercase leading-[0.82] tracking-[-0.02em] text-ink">
            Vamos,
            <br />
            <span className="text-accent-bright">
              {firstName(patient.fullName)}
            </span>
          </h1>
        </div>
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent font-display text-lg font-extrabold text-white">
          {initials(patient.fullName)}
        </div>
      </header>

      {/* KPI energía restante (objetivo real del plan) */}
      <section
        className="kc-enter-item mb-3.5 rounded-3xl border border-border bg-surface p-6"
        style={{ "--kc-i": 1 } as CSSProperties}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
          {consumed > 0 ? "Energía restante" : "Objetivo de energía"}
        </p>
        {target != null ? (
          <>
            <div className="mt-3 flex items-end gap-1.5">
              <span className="font-display text-[72px] font-extrabold leading-[0.76] text-ink">
                {targetAnim.toLocaleString("es-PE")}
              </span>
              <span className="pb-2.5 font-mono text-[13px] text-ink-faint">
                {consumed > 0
                  ? `/ ${target.toLocaleString("es-PE")} kcal`
                  : "kcal / día"}
              </span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-border">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${progressPct}%`,
                  background:
                    "linear-gradient(90deg, var(--accent-deep), var(--accent-bright))",
                }}
              />
            </div>
            <p className="mt-3 font-mono text-[11px] text-ink-faint">
              {consumed > 0
                ? `${consumed.toLocaleString("es-PE")} kcal cumplidas hoy · ${plan?.title}`
                : `Plan vigente · ${plan?.title}`}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">
            Tu nutricionista aún no activó un plan. Pronto verás aquí tu
            objetivo diario.
          </p>
        )}
      </section>

      {/* Próxima comida del plan (heurística de hora Lima). Degrada en silencio
          si no hay plan o comidas cargadas. */}
      {upcoming && (
        <button
          type="button"
          onClick={onGoPlan}
          className="kc-enter-item kc-card-lift mb-3.5 flex w-full items-center gap-3.5 rounded-3xl border border-border bg-surface p-3.5 text-left"
          style={{ "--kc-i": 2 } as CSSProperties}
        >
          <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-border">
            <UtensilsCrossed className="h-5 w-5 text-accent-bright" />
          </span>
          <span className="flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              Sigue
              {upcoming.time ? ` · ${upcoming.time}` : ""}
            </span>
            <span className="block font-display-sans text-[15px] font-semibold text-ink">
              {upcoming.meal.name}
            </span>
          </span>
          {upcoming.meal.calories != null && (
            <span className="shrink-0 font-display text-xl font-extrabold text-ink-muted">
              {upcoming.meal.calories}
            </span>
          )}
        </button>
      )}

      {/* Progreso de peso — logro celebrable */}
      {delta != null && (
        <section
          className="kc-enter-item mb-3.5 rounded-3xl border border-border bg-surface p-5"
          style={{ "--kc-i": 3 } as CSSProperties}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Tu progreso
            </span>
            <span className="font-display text-xl font-extrabold text-accent-bright">
              {delta > 0 ? "+" : ""}
              {delta} kg
            </span>
          </div>
          {goalDelta != null && Math.sign(delta) === Math.sign(goalDelta) && (
            <p className="mt-2 text-sm text-ink-muted">
              {Math.abs(delta) >= Math.abs(goalDelta)
                ? "¡Llegaste a tu meta! 🎉 Sigue así."
                : `Vas ${Math.round((Math.abs(delta) / Math.abs(goalDelta)) * 100)}% del camino a tu meta. 🎉`}
            </p>
          )}
          <WeightSparkline measurements={measurements} />
        </section>
      )}

      {/* Próxima cita */}
      {nextAppt && (
        <button
          type="button"
          onClick={onGoAgenda}
          className="kc-enter-item kc-card-lift mb-3.5 flex w-full items-center gap-3.5 rounded-3xl border border-border bg-surface p-5 text-left"
          style={{ "--kc-i": 4 } as CSSProperties}
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-border">
            <CalendarDays className="h-5 w-5 text-accent-bright" />
          </span>
          <span className="flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              Próxima cita · en {daysUntil(nextAppt.scheduledAt)} d
            </span>
            <span className="block font-display-sans text-[15px] font-semibold text-ink">
              {APPT_TYPE_LABEL[nextAppt.type ?? ""] ?? "Consulta"} ·{" "}
              {fmtDayMonth(nextAppt.scheduledAt)}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 text-ink-faint" />
        </button>
      )}

      {/* Acceso rápido a mediciones */}
      <button
        type="button"
        onClick={onGoMeasurements}
        className="kc-enter-item kc-card-lift flex w-full items-center gap-3.5 rounded-3xl border border-border bg-surface p-5 text-left"
        style={{ "--kc-i": 5 } as CSSProperties}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-border">
          <Activity className="h-5 w-5 text-accent-bright" />
        </span>
        <span className="flex-1">
          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
            Mediciones
          </span>
          <span className="block font-display-sans text-[15px] font-semibold text-ink">
            {latest != null ? `${latest} kg actual` : "Aún sin registros"}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-ink-faint" />
      </button>

      {/* Cuestionario de reporte semanal (ruta aparte: ./reporte). */}
      <button
        type="button"
        onClick={() =>
          window.location.assign(
            `${window.location.pathname.replace(/\/$/, "")}/reporte`,
          )
        }
        className="kc-enter-item kc-card-lift mt-3.5 flex w-full items-center gap-3.5 rounded-3xl border border-border bg-surface p-5 text-left"
        style={{ "--kc-i": 6 } as CSSProperties}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-border">
          <ClipboardList className="h-5 w-5 text-accent-bright" />
        </span>
        <span className="flex-1">
          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
            Reporte semanal
          </span>
          <span className="block font-display-sans text-[15px] font-semibold text-ink">
            Llenar reporte de esta semana
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-ink-faint" />
      </button>

      <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
        {professional.brandName}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────── PLAN

// Días de la última semana (lun→dom de la semana actual) para el selector.
function weekDays(todayKey: string): { key: string; dow: number; day: number }[] {
  const today = new Date(`${todayKey}T00:00:00`);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { key, dow: i, day: d.getDate() };
  });
}

const DOW_LABEL = ["L", "M", "M", "J", "V", "S", "D"];

function PlanSection({
  plan,
  brandName,
  token,
  completedByDate,
  todayKey,
}: {
  plan: PortalPlan | null;
  brandName: string;
  token: string;
  completedByDate: Record<string, string[]>;
  todayKey: string;
}) {
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState(todayKey);
  // Estado local optimista solo para HOY (marcar es para el día en curso).
  const [doneToday, setDoneToday] = useState<Set<string>>(
    () => new Set(completedByDate[todayKey] ?? []),
  );
  const [pending, setPending] = useState<string | null>(null);

  const isToday = selectedDay === todayKey;
  const isPast = selectedDay < todayKey;
  const doneSet = isToday
    ? doneToday
    : new Set(completedByDate[selectedDay] ?? []);
  const days = weekDays(todayKey);

  // Comida "Ahora" (actual/próxima) según hora Lima, solo cuando el día
  // seleccionado es HOY. Reusa pickCurrentMeal (mismo helper que HOME),
  // saltando las ya cumplidas hoy. En días pasados/futuros no se resalta nada.
  const currentMealType = isToday
    ? pickCurrentMeal(plan?.meals ?? [], doneToday)?.meal.mealType ?? null
    : null;

  async function markMeal(mealType: string) {
    if (!isToday || doneToday.has(mealType) || pending) return;
    setPending(mealType);
    try {
      const res = await fetch(`/api/portal/${token}/meal-completed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mealType }),
      });
      if (res.ok) {
        setDoneToday((s) => new Set(s).add(mealType));
        router.refresh();
      }
    } finally {
      setPending(null);
    }
  }

  if (!plan) {
    return (
      <EmptyState
        title="Sin plan activo"
        body="Tu nutricionista aún no publicó un plan para ti. Lo verás aquí en cuanto esté listo."
      />
    );
  }

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-5"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
          Tu plan
        </p>
        <h1 className="mt-1.5 font-display-sans text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">
          {plan.title}
        </h1>
        {plan.totalCalories != null && (
          <p className="mt-2 font-mono text-[11px] text-ink-faint">
            {plan.totalCalories.toLocaleString("es-PE")} kcal objetivo
          </p>
        )}
        {plan.description && (
          <p className="mt-3 text-sm text-ink-muted">{plan.description}</p>
        )}
      </header>

      {/* Selector de día (semana actual) */}
      <div
        className="kc-enter-item mb-4 flex justify-between gap-1"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        {days.map((d) => {
          const on = d.key === selectedDay;
          const isCurrent = d.key === todayKey;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSelectedDay(d.key)}
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-2 transition-colors ${
                on
                  ? "bg-accent text-white"
                  : "border border-border bg-surface text-ink-muted"
              }`}
            >
              <span className="font-mono text-[9px] uppercase">
                {DOW_LABEL[d.dow]}
              </span>
              <span className="font-display text-[15px] font-extrabold leading-none">
                {d.day}
              </span>
              {isCurrent ? (
                <span
                  className={`size-1 rounded-full ${on ? "bg-white" : "bg-accent-bright"}`}
                />
              ) : (
                <span className="size-1" />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2.5">
        {plan.meals.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Este plan todavía no tiene comidas cargadas.
          </p>
        ) : (
          plan.meals.map((meal, i) => {
            const isNow = meal.mealType === currentMealType;
            const mealTime = MEAL_TIME[meal.mealType] ?? null;
            return (
            <article
              key={meal.id}
              className={`kc-enter-item rounded-3xl border bg-surface p-5 ${
                isNow ? "border-accent-bright" : "border-border"
              }`}
              style={
                {
                  "--kc-i": i + 1,
                  ...(isNow
                    ? { boxShadow: "0 0 0 4px rgba(79,181,140,0.10)" }
                    : {}),
                } as CSSProperties
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  {isNow ? (
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent-bright">
                      Ahora · {MEAL_LABEL[meal.mealType] ?? meal.mealType}
                      {mealTime ? ` · ${mealTime}` : ""}
                    </p>
                  ) : (
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                      {MEAL_LABEL[meal.mealType] ?? meal.mealType}
                      {mealTime ? ` · ${mealTime}` : ""}
                    </p>
                  )}
                  <h2 className="mt-1 font-display-sans text-[15.5px] font-semibold text-ink">
                    {meal.name}
                  </h2>
                </div>
                {meal.calories != null && (
                  <span className="shrink-0 font-display text-lg font-extrabold text-ink-muted">
                    {meal.calories}
                  </span>
                )}
              </div>

              {meal.items.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
                  {meal.items.map((it) => (
                    <li
                      key={it.id}
                      className="flex justify-between gap-3 text-sm"
                    >
                      <span className="text-ink">{it.name}</span>
                      <span className="shrink-0 font-mono text-[12px] text-ink-faint">
                        {it.quantityG != null ? `${it.quantityG} g` : ""}
                        {it.householdMeasure ? ` · ${it.householdMeasure}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {meal.description && (
                <p className="mt-2 text-xs text-ink-muted">
                  {meal.description}
                </p>
              )}

              {doneSet.has(meal.mealType) ? (
                <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-accent-bright/40 bg-accent-bright/10 py-2.5 font-display-sans text-[13px] font-semibold text-accent-bright">
                  <Check className="size-4" aria-hidden="true" />
                  <span>Cumplido</span>
                </div>
              ) : isToday ? (
                <button
                  type="button"
                  onClick={() => markMeal(meal.mealType)}
                  disabled={pending === meal.mealType}
                  className="mt-3 w-full rounded-xl border border-border bg-surface py-2.5 font-display-sans text-[13px] font-semibold text-ink transition-colors hover:border-accent-bright disabled:opacity-60"
                >
                  {pending === meal.mealType
                    ? "Guardando…"
                    : "Marcar como cumplido"}
                </button>
              ) : (
                <div className="mt-3 py-2 text-center font-mono text-[11px] text-ink-faint">
                  {isPast ? "No registrada" : "Aún no toca"}
                </div>
              )}
            </article>
            );
          })
        )}
      </div>

      <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
        {brandName}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────── MEDICIONES

function MeasurementsSection({
  measurements,
  patient,
  token,
}: {
  measurements: PortalMeasurement[];
  patient: PortalPatient;
  token: string;
}) {
  const router = useRouter();
  const [registering, setRegistering] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveWeight() {
    const w = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(w) || w <= 0 || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/portal/${token}/weight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weight: w }),
      });
      if (res.ok) {
        setRegistering(false);
        setWeightInput("");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const [range, setRange] = useState<"1M" | "3M" | "6M" | "1A">("3M");
  const rangeDays: Record<typeof range, number> = {
    "1M": 30,
    "3M": 90,
    "6M": 180,
    "1A": 365,
  };
  const cutoff = Date.now() - rangeDays[range] * 86_400_000;
  // Filtra al rango; si quedan <2 puntos, cae a todas para no romper el gráfico.
  const filtered = measurements.filter(
    (m) => new Date(m.measuredAt).getTime() >= cutoff,
  );
  const chartMeasurements = filtered.length >= 2 ? filtered : measurements;

  const latest = measurements[0]?.weightKg ?? null;
  const baseline =
    patient.initialWeightKg ??
    measurements[measurements.length - 1]?.weightKg ??
    null;
  const delta =
    latest != null && baseline != null
      ? Math.round((latest - baseline) * 10) / 10
      : null;
  const latestAnim = useCountUp(latest ?? 0, { decimals: 1 });

  if (measurements.length === 0) {
    return (
      <EmptyState
        title="Sin mediciones"
        body="Cuando registres tu peso con tu nutricionista, tu progreso aparecerá aquí."
      />
    );
  }

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-5"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
          Tu progreso
        </p>
        <div className="mt-2 flex items-end gap-4">
          <div className="font-display text-[64px] font-extrabold leading-[0.76] text-ink">
            {latestAnim.toFixed(1)}
            <span className="text-[22px] font-bold text-ink-faint"> kg</span>
          </div>
          {delta != null && (
            <div className="pb-2">
              <div className="font-display text-2xl font-extrabold leading-[0.9] text-accent-bright">
                {delta > 0 ? "+" : ""}
                {delta}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                desde el inicio
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Selector de rango */}
      <div
        className="kc-enter-item mb-3 inline-flex rounded-xl border border-border p-0.5"
        style={{ "--kc-i": 1 } as CSSProperties}
      >
        {(["1M", "3M", "6M", "1A"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={`rounded-lg px-3 py-1 font-mono text-[11px] transition-colors ${
              range === r
                ? "bg-accent text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <section
        className="kc-enter-item mb-4 rounded-3xl border border-border bg-surface p-4"
        style={{ "--kc-i": 2 } as CSSProperties}
      >
        <WeightChart measurements={chartMeasurements} />
      </section>

      {/* Registrar peso de hoy */}
      {registering ? (
        <div className="kc-enter-item mb-4 flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            autoFocus
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="Tu peso en kg"
            className="flex-1 rounded-xl border border-border bg-surface px-4 py-3 font-display-sans text-[15px] text-ink outline-none focus:border-accent-bright"
          />
          <button
            type="button"
            onClick={saveWeight}
            disabled={saving}
            className="rounded-xl bg-accent px-4 py-3 font-display-sans text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {saving ? "…" : "Guardar"}
          </button>
          <button
            type="button"
            onClick={() => setRegistering(false)}
            className="px-2 font-mono text-[11px] text-ink-faint"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRegistering(true)}
          className="kc-enter-item mb-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface py-3 font-display-sans text-[14px] font-semibold text-ink transition-colors hover:border-accent-bright"
        >
          <Plus className="size-4" aria-hidden="true" /> Registrar peso de hoy
        </button>
      )}

      <p
        className="kc-enter-item mb-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint"
        style={{ "--kc-i": 2 } as CSSProperties}
      >
        Últimos registros
      </p>
      <div className="flex flex-col gap-2">
        {measurements.slice(0, 8).map((m, i) => {
          const prev = measurements[i + 1];
          const diff =
            prev != null
              ? Math.round((m.weightKg - prev.weightKg) * 10) / 10
              : null;
          return (
            <div
              key={m.id}
              className="kc-enter-item flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3"
              style={{ "--kc-i": i + 3 } as CSSProperties}
            >
              <span className="font-mono text-[12px] text-ink-muted">
                {fmtDayMonth(m.measuredAt)}
              </span>
              <span className="font-display text-lg font-bold text-ink">
                {m.weightKg.toFixed(1)}{" "}
                <span className="text-[11px] text-ink-faint">kg</span>
              </span>
              <span className="w-12 text-right font-mono text-[11px] text-accent-bright">
                {diff != null ? `${diff > 0 ? "+" : ""}${diff}` : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Sparkline pequeño (home). Reusa el patrón sparkPaths de cockpit-kpis.
function WeightSparkline({
  measurements,
}: {
  measurements: PortalMeasurement[];
}) {
  // Cronológico antiguo → reciente para la línea.
  const series = [...measurements].reverse().map((m) => m.weightKg);
  const paths = sparkPaths(series, 280, 56);
  if (!paths) return null;
  return (
    <svg
      viewBox="0 0 280 56"
      preserveAspectRatio="none"
      className="mt-3 block h-14 w-full"
      aria-hidden="true"
    >
      <path d={paths.area} fill="var(--accent-glow)" />
      <path
        className="kc-draw"
        d={paths.line}
        fill="none"
        stroke="var(--accent-bright)"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Gráfico grande con líneas guía (mediciones).
function WeightChart({
  measurements,
}: {
  measurements: PortalMeasurement[];
}) {
  const chrono = [...measurements].reverse();
  const series = chrono.map((m) => m.weightKg);
  const paths = sparkPaths(series, 290, 120);
  if (!paths) {
    return (
      <p className="py-8 text-center text-sm text-ink-muted">
        Necesitas al menos dos registros para ver tu tendencia.
      </p>
    );
  }
  // Etiquetas de eje X: primer, medio y último mes de la serie.
  const labelIdx = [0, Math.floor(chrono.length / 2), chrono.length - 1];
  const xLabels = Array.from(new Set(labelIdx)).map((i) => {
    const d = new Date(chrono[i]!.measuredAt);
    return MONTHS[d.getMonth()] ?? "";
  });
  return (
    <div>
      <svg
        viewBox="0 0 290 120"
        preserveAspectRatio="none"
        className="block h-32 w-full"
        aria-hidden="true"
      >
        <line x1="0" y1="30" x2="290" y2="30" stroke="rgba(239,233,220,0.06)" />
        <line x1="0" y1="60" x2="290" y2="60" stroke="rgba(239,233,220,0.06)" />
        <line x1="0" y1="90" x2="290" y2="90" stroke="rgba(239,233,220,0.06)" />
        <path d={paths.area} fill="var(--accent-glow)" />
        <path
          className="kc-draw"
          d={paths.line}
          fill="none"
          stroke="var(--accent-bright)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="mt-1.5 flex justify-between px-1 font-mono text-[9px] uppercase text-ink-faint">
        {xLabels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}

function sparkPaths(
  values: number[],
  w: number,
  h: number,
): { line: string; area: string } | null {
  if (values.length < 2) return null;
  const padX = 6;
  const top = 10;
  const bottom = h - 14;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const stepX = (w - padX * 2) / (values.length - 1);
  const pts = values.map((v, i) => {
    const x = padX + i * stepX;
    const y = bottom - ((v - min) / span) * (bottom - top);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`)
    .join(" ");
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const area = `${line} L${last[0]},${h} L${first[0]},${h} Z`;
  return { line, area };
}

// ─────────────────────────────────────────── AGENDA

function AgendaSection({
  appointments,
  professional,
}: {
  appointments: PortalAppointment[];
  professional: PortalProfessional;
}) {
  const next = appointments[0] ?? null;
  const rest = appointments.slice(1);

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-5"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
          Tu agenda
        </p>
        <h1 className="mt-1.5 font-display-sans text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">
          {next ? "Próxima cita" : "Sin citas próximas"}
        </h1>
      </header>

      {next ? (
        <div
          className="kc-enter-item mb-4 overflow-hidden rounded-3xl p-6 text-white"
          style={
            {
              "--kc-i": 1,
              background:
                "linear-gradient(155deg, var(--accent-deep), var(--accent-bright))",
            } as CSSProperties
          }
        >
          <div className="flex items-start justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/80">
              En {daysUntil(next.scheduledAt)} días
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em]">
              {next.modality === "online" ? "Virtual" : "Presencial"}
            </span>
          </div>
          <div className="mt-4 flex items-end gap-4">
            <div className="font-display text-[56px] font-extrabold leading-[0.78]">
              {new Date(next.scheduledAt).getDate()}
            </div>
            <div className="pb-1.5">
              <div className="font-display-sans text-[17px] font-semibold capitalize">
                {MONTHS[new Date(next.scheduledAt).getMonth()]} ·{" "}
                {fmtTime(next.scheduledAt)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-white/75">
                {APPT_TYPE_LABEL[next.type ?? ""] ?? "Consulta"} ·{" "}
                {next.durationMinutes} min
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2.5 border-t border-white/15 pt-4">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white font-display text-xs font-extrabold text-accent-deep">
              {initials(professional.fullName)}
            </span>
            <div className="flex-1">
              <div className="font-display-sans text-[13.5px] font-semibold">
                {professional.fullName}
              </div>
              <div className="font-mono text-[10px] text-white/70">
                tu nutricionista
              </div>
            </div>
          </div>
          {next.modality === "online" && next.meetingUrl && (
            <a
              href={next.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 font-display-sans text-[13.5px] font-semibold text-accent-deep"
            >
              <Video className="h-4 w-4" />
              Unirme a la videollamada
            </a>
          )}
        </div>
      ) : (
        <EmptyState
          title=""
          body="No tienes citas programadas. Tu nutricionista coordinará la próxima contigo."
        />
      )}

      {rest.length > 0 && (
        <>
          <p
            className="kc-enter-item mb-3 mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint"
            style={{ "--kc-i": 2 } as CSSProperties}
          >
            Más adelante
          </p>
          <div className="flex flex-col gap-2.5">
            {rest.map((a, i) => (
              <div
                key={a.id}
                className="kc-enter-item flex items-center gap-3.5 rounded-2xl border border-border bg-surface px-4 py-3.5"
                style={{ "--kc-i": i + 3 } as CSSProperties}
              >
                <div className="shrink-0 text-center">
                  <div className="font-display text-xl font-extrabold leading-[0.9] text-ink-muted">
                    {new Date(a.scheduledAt).getDate()}
                  </div>
                  <div className="font-mono text-[8px] uppercase text-ink-faint">
                    {MONTHS[new Date(a.scheduledAt).getMonth()]}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="font-display-sans text-[13.5px] font-semibold text-ink">
                    {APPT_TYPE_LABEL[a.type ?? ""] ?? "Consulta"}
                  </div>
                  <div className="font-mono text-[10px] text-ink-faint">
                    {a.modality === "online" ? "virtual" : "presencial"} ·{" "}
                    {fmtTime(a.scheduledAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────── CHAT (shell, próximamente)

function ChatSection({
  professional,
  token,
  messages,
  plan,
  history,
  onGoPlan,
}: {
  professional: PortalProfessional;
  token: string;
  messages: PortalMessage[];
  plan: PortalPlan | null;
  history: PortalHistory;
  onGoPlan: () => void;
}) {
  const router = useRouter();

  // Versión del plan vigente: derivada de su posición en el historial de planes
  // (el más antiguo es v1). Sin columna de versión en BD, esto es una heurística
  // de presentación, no se persiste.
  const activeHistPlan =
    history.plans.find((p) => p.active) ?? history.plans[0] ?? null;
  const planVersion =
    activeHistPlan != null
      ? history.plans.filter((p) => p.id !== activeHistPlan.id).length + 1
      : null;
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  // Optimista: añadimos el mensaje del paciente al hilo al instante.
  const [optimistic, setOptimistic] = useState<PortalMessage[]>([]);
  const thread = [...messages, ...optimistic];

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    const local: PortalMessage = {
      id: `local-${optimistic.length}`,
      sender: "patient",
      body: text,
      createdAt: new Date().toISOString(),
    };
    setOptimistic((o) => [...o, local]);
    setDraft("");
    try {
      const res = await fetch(`/api/portal/${token}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (res.ok) router.refresh();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="kc-enter flex min-h-[70vh] flex-col">
      <header
        className="kc-enter-item mb-4 flex items-center gap-3 border-b border-border pb-4"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full bg-accent font-display text-sm font-extrabold text-white">
          {initials(professional.fullName)}
        </span>
        <div className="flex-1">
          <div className="font-display-sans text-[15px] font-semibold text-ink">
            {professional.fullName}
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-ink-faint">
            <span className="inline-block size-1.5 rounded-full bg-accent-bright" />
            en línea
          </div>
        </div>
      </header>

      {/* Tarjeta del plan vigente embebida inline (atajo al tab Plan). */}
      {plan && (
        <div
          className="kc-enter-item mb-3 max-w-[88%] self-start rounded-2xl border border-accent-bright/35 bg-surface p-3.5"
          style={{ "--kc-i": 1 } as CSSProperties}
        >
          <div className="flex items-center gap-3">
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-accent-bright/15">
              <FileText className="h-[18px] w-[18px] text-accent-bright" />
            </span>
            <div className="flex-1">
              <p className="font-display-sans text-[13.5px] font-semibold text-ink">
                {plan.title}
                {planVersion != null ? ` · v${planVersion}` : ""}
              </p>
              <p className="font-mono text-[10px] text-ink-faint">
                {plan.totalCalories != null
                  ? `${plan.totalCalories.toLocaleString("es-PE")} kcal · actualizado`
                  : "actualizado"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoPlan}
            className="mt-2.5 w-full rounded-lg bg-accent-bright py-2.5 font-display-sans text-[12.5px] font-semibold text-cream transition-opacity hover:opacity-90"
          >
            Ver plan
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3">
        {thread.length === 0 ? (
          <p className="mt-6 text-center text-sm text-ink-muted">
            Escríbele a {firstName(professional.fullName)} cuando lo necesites.
          </p>
        ) : (
          thread.map((m, i) => (
            <div
              key={m.id}
              className={`kc-enter-item max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${
                m.sender === "patient"
                  ? "self-end bg-accent text-white"
                  : "self-start border border-border bg-surface text-ink"
              }`}
              style={{ "--kc-i": Math.min(i, 8) } as CSSProperties}
            >
              {m.body}
            </div>
          ))
        )}
      </div>

      <div className="mt-4 flex items-center gap-2.5 border-t border-border pt-4">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Escribe un mensaje…"
          className="flex-1 rounded-full border border-border bg-surface px-4 py-3 font-sans text-[13px] text-ink outline-none focus:border-accent-bright"
        />
        <button
          type="button"
          onClick={send}
          disabled={sending || !draft.trim()}
          aria-label="Enviar"
          className="grid h-10 w-10 place-items-center rounded-full bg-accent text-white disabled:opacity-50"
        >
          <MessageCircle className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────── PERFIL

type ProfilePanel = "datos" | "nutri" | null;

function ProfileSection({
  patient,
  professional,
  measurements,
}: {
  patient: PortalPatient;
  professional: PortalProfessional;
  measurements: PortalMeasurement[];
}) {
  // Panel expandido del menú de ajustes (acordeón). "Datos personales" y "Mi
  // nutricionista" muestran datos reales ya disponibles; "Notificaciones" y
  // "Ayuda" no tienen backend todavía → quedan como filas inertes honestas.
  const [panel, setPanel] = useState<ProfilePanel>(null);

  // Goal range card (mockup portal-acp · Perfil): Inicio · Hoy · Meta + barra.
  const start =
    patient.initialWeightKg ??
    measurements[measurements.length - 1]?.weightKg ??
    null;
  const current = measurements[0]?.weightKg ?? start;
  const target = patient.targetWeightKg ?? null;
  const showGoalCard = start != null && current != null && target != null;
  // Posición del marcador (0–100%) entre inicio y meta.
  let progressPct = 0;
  if (showGoalCard && start !== target) {
    progressPct = Math.min(
      100,
      Math.max(0, ((start - current) / (start - target)) * 100),
    );
  }
  // Delta recorrido (hoy − inicio) y delta total a la meta (meta − inicio).
  // Mockup: "−3.6 / −6.4 kg" → recorrido / total.
  const fmtSignedKg = (v: number) =>
    `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 10) / 10)}`;
  const doneDelta =
    showGoalCard && start != null && current != null ? current - start : null;
  const goalDelta =
    showGoalCard && start != null && target != null ? target - start : null;

  const rows: { label: string; value: string | null }[] = [
    {
      label: "Objetivo",
      value: patient.goal ? (GOAL_LABEL[patient.goal] ?? patient.goal) : null,
    },
    {
      label: "Estatura",
      value: patient.heightCm != null ? `${patient.heightCm} cm` : null,
    },
    {
      label: "Peso inicial",
      value:
        patient.initialWeightKg != null
          ? `${patient.initialWeightKg} kg`
          : null,
    },
    {
      label: "Peso meta",
      value:
        patient.targetWeightKg != null ? `${patient.targetWeightKg} kg` : null,
    },
    { label: "Correo", value: patient.email },
    { label: "Teléfono", value: patient.phone },
  ].filter((r) => r.value != null);

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-6 flex flex-col items-center text-center"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <div className="mb-3 grid h-[72px] w-[72px] place-items-center rounded-3xl bg-accent font-display text-[28px] font-extrabold text-white">
          {initials(patient.fullName)}
        </div>
        <h1 className="font-display-sans text-[22px] font-semibold tracking-[-0.02em] text-ink">
          {patient.fullName}
        </h1>
        <p className="mt-1 font-mono text-[10.5px] tracking-[0.04em] text-ink-faint">
          Paciente de {professional.fullName}
        </p>
      </header>

      {showGoalCard && (
        <section
          className="kc-enter-item mb-4 rounded-3xl border border-border bg-surface p-5"
          style={{ "--kc-i": 1 } as CSSProperties}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Tu meta
            </span>
            <span className="font-mono text-[11px] text-accent-bright">
              {doneDelta != null ? fmtSignedKg(doneDelta) : "—"}
              {" / "}
              {goalDelta != null ? fmtSignedKg(goalDelta) : "—"} kg
            </span>
          </div>
          <div className="relative mt-4 h-2 rounded-full bg-border">
            <span
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent-bright"
              style={{ left: `${progressPct}%` }}
            />
          </div>
          <div className="mt-3 grid grid-cols-3 text-center">
            <div>
              <div className="font-display text-lg font-extrabold text-ink-muted">
                {start!.toFixed(1)}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                Inicio
              </div>
            </div>
            <div>
              <div className="font-display text-lg font-extrabold text-ink">
                {current!.toFixed(1)}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-accent-bright">
                Hoy
              </div>
            </div>
            <div>
              <div className="font-display text-lg font-extrabold text-ink-muted">
                {target!.toFixed(1)}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                Meta
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Menú de ajustes (mockup portal-acp · Perfil). Filas clickeables; las
          que tienen datos reales (Datos personales, Mi nutricionista) abren un
          panel inline. Cerrar sesión = salir del portal (token), sin backend. */}
      <section
        className="kc-enter-item mb-4 rounded-3xl border border-border bg-surface p-2"
        style={{ "--kc-i": 2 } as CSSProperties}
      >
        <ProfileMenuRow
          icon={User}
          label="Datos personales"
          expanded={panel === "datos"}
          onClick={() => setPanel((p) => (p === "datos" ? null : "datos"))}
        />
        {panel === "datos" && (
          <div className="mb-1 rounded-2xl bg-cream/40 px-1 py-1">
            {rows.length > 0 ? (
              rows.map((r, i) => (
                <div
                  key={r.label}
                  className={`flex items-center justify-between px-3 py-2.5 ${
                    i > 0 ? "border-t border-border" : ""
                  }`}
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                    {r.label}
                  </span>
                  <span className="font-display-sans text-sm font-medium text-ink">
                    {r.value}
                  </span>
                </div>
              ))
            ) : (
              <p className="px-3 py-3 text-[12px] text-ink-muted">
                Tu nutricionista aún no cargó tus datos.
              </p>
            )}
          </div>
        )}

        <ProfileMenuRow
          icon={Bell}
          label="Notificaciones"
          hint="Próximamente"
        />

        <ProfileMenuRow
          icon={User}
          label="Mi nutricionista"
          expanded={panel === "nutri"}
          onClick={() => setPanel((p) => (p === "nutri" ? null : "nutri"))}
        />
        {panel === "nutri" && (
          <div className="mb-1 flex items-center gap-3 rounded-2xl bg-cream/40 px-3 py-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent font-display text-base font-extrabold text-white">
              {initials(professional.fullName)}
            </span>
            <div className="min-w-0">
              <div className="truncate font-display-sans text-[14px] font-semibold text-ink">
                {professional.fullName}
              </div>
              <div className="truncate font-mono text-[10px] text-ink-faint">
                {[professional.specialty, professional.license]
                  .filter(Boolean)
                  .join(" · ") || "Nutricionista"}
              </div>
            </div>
          </div>
        )}

        <ProfileMenuRow icon={HelpCircle} label="Ayuda" hint="Próximamente" />

        {/* Cerrar sesión: el portal es por token (sin sesión real). Salir =
            navegar fuera de la URL del token. Link a la raíz del sitio. */}
        <Link
          href="/"
          className="flex items-center gap-3.5 rounded-2xl px-3 py-3.5 transition-colors hover:bg-cream/50"
        >
          <LogOut
            className="h-[18px] w-[18px] shrink-0 text-[#C98A7A]"
            strokeWidth={1.7}
          />
          <span className="flex-1 font-display-sans text-sm font-medium text-[#C98A7A]">
            Cerrar sesión
          </span>
        </Link>
      </section>

      <p className="mt-8 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
        {professional.brandName}
      </p>
    </div>
  );
}

// Fila del menú de ajustes (perfil). Si recibe onClick es expandible (chevron
// que rota); si no, es informativa con un hint a la derecha.
function ProfileMenuRow({
  icon: Icon,
  label,
  hint,
  expanded,
  onClick,
}: {
  icon: typeof User;
  label: string;
  hint?: string;
  expanded?: boolean;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <Icon
        className="h-[18px] w-[18px] shrink-0 text-ink-muted"
        strokeWidth={1.7}
      />
      <span className="flex-1 text-left font-display-sans text-sm font-medium text-ink">
        {label}
      </span>
      {hint != null ? (
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
          {hint}
        </span>
      ) : onClick != null ? (
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ink-faint transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          strokeWidth={2}
        />
      ) : (
        <ChevronRight
          className="h-4 w-4 shrink-0 text-ink-faint"
          strokeWidth={2}
        />
      )}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3.5 transition-colors hover:bg-cream/50"
      >
        {inner}
      </button>
    );
  }
  return (
    <div className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3.5">
      {inner}
    </div>
  );
}

// ─────────────────────────────────────────── shared

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="kc-enter flex min-h-[60vh] flex-col items-center justify-center text-center">
      {title && (
        <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
          {title}
        </h2>
      )}
      <p className="mt-3 max-w-xs text-sm text-ink-muted">{body}</p>
    </div>
  );
}

// ─────────────────────────────────────────── MI HISTORIAL

const CONSULT_TYPE_LABEL: Record<string, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  domicilio: "Domicilio",
  cuestionario: "Cuestionario",
};

function fmtFullDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ""} ${d.getFullYear()}`;
}

// IMC = peso(kg) / altura(m)². null si falta algún dato.
function bmi(weightKg: number | null, heightCm: number | null): number | null {
  if (weightKg == null || heightCm == null || heightCm <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

function HistorySection({
  history,
  measurements,
  patient,
  professional,
}: {
  history: PortalHistory;
  measurements: PortalMeasurement[];
  patient: PortalPatient;
  professional: PortalProfessional;
}) {
  const [showOldPlans, setShowOldPlans] = useState(false);
  const [showAllConsults, setShowAllConsults] = useState(false);
  const [showAllReportes, setShowAllReportes] = useState(false);
  const [openReporte, setOpenReporte] = useState<string | null>(null);

  const isEmpty =
    history.consultations.length === 0 &&
    history.reportes.length === 0 &&
    history.plans.length === 0;

  const activePlan =
    history.plans.find((p) => p.active) ?? history.plans[0] ?? null;
  const oldPlans = history.plans.filter((p) => p.id !== activePlan?.id);
  // Versión del plan vigente: posición cronológica (el más antiguo = v1).
  const activePlanVersion =
    activePlan != null ? oldPlans.length + 1 : null;

  const consults = showAllConsults
    ? history.consultations
    : history.consultations.slice(0, 3);
  const reportes = showAllReportes
    ? history.reportes
    : history.reportes.slice(0, 2);

  // Mediciones cronológicas (antigua → reciente) para el chart y los deltas.
  const chrono = [...measurements].sort((a, b) =>
    a.measuredAt < b.measuredAt ? -1 : 1,
  );
  const firstM = chrono[0] ?? null;
  const lastM = chrono[chrono.length - 1] ?? null;
  const firstW = firstM?.weightKg ?? patient.initialWeightKg ?? null;
  const lastW = lastM?.weightKg ?? null;
  const wDelta = firstW != null && lastW != null ? lastW - firstW : null;

  // Deltas para el grid 3-col. Cintura real; cadera NO existe en BD (degradado
  // a grasa corporal cuando hay dato); IMC desde peso actual + altura.
  const firstWaist = chrono.find((m) => m.waistCm != null)?.waistCm ?? null;
  const lastWaist =
    [...chrono].reverse().find((m) => m.waistCm != null)?.waistCm ?? null;
  const waistDelta =
    firstWaist != null && lastWaist != null
      ? Math.round((lastWaist - firstWaist) * 10) / 10
      : null;
  const firstFat = chrono.find((m) => m.bodyFatPercent != null)?.bodyFatPercent ?? null;
  const lastFat =
    [...chrono].reverse().find((m) => m.bodyFatPercent != null)?.bodyFatPercent ??
    null;
  const fatDelta =
    firstFat != null && lastFat != null
      ? Math.round((lastFat - firstFat) * 10) / 10
      : null;
  const imc = bmi(lastW, patient.heightCm);

  const monthsLabel = (() => {
    if (firstM == null || lastM == null) return null;
    const days = Math.round(
      (new Date(lastM.measuredAt).getTime() -
        new Date(firstM.measuredAt).getTime()) /
        86_400_000,
    );
    const mo = Math.max(1, Math.round(days / 30));
    return `${mo} ${mo === 1 ? "mes" : "meses"}`;
  })();

  const showChart = chrono.length >= 2 && lastW != null;

  return (
    <div className="kc-enter">
      <header
        className="kc-enter-item mb-6"
        style={{ "--kc-i": 0 } as CSSProperties}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-bright">
          Mi historial
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-extrabold uppercase leading-[0.95] tracking-tight text-ink">
          Tu evolución con {professional.fullName}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Aquí ves todo lo que han trabajado juntos.
        </p>
      </header>

      {isEmpty ? (
        <div className="kc-enter flex min-h-[52vh] flex-col items-center justify-center px-6 text-center">
          <span
            className="mb-4 grid h-[72px] w-[72px] place-items-center rounded-3xl"
            style={{
              background: "linear-gradient(150deg, var(--accent-deep), var(--accent-bright))",
              boxShadow: "0 12px 30px -10px rgba(79,181,140,.45)",
            }}
          >
            <History className="size-8 text-white" aria-hidden="true" />
          </span>
          <h2 className="font-display-sans text-[19px] font-semibold text-ink">
            Tu historia empieza pronto
          </h2>
          <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-ink-muted">
            Después de tu primera consulta con {firstName(professional.fullName)},
            aquí verás tus consultas, mediciones y planes.
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Mediciones · chart + grid de deltas */}
          {showChart ? (
            <section
              className="kc-enter-item rounded-3xl border border-border bg-surface p-[18px]"
              style={{ "--kc-i": 1 } as CSSProperties}
            >
              <div className="mb-3.5 flex items-end justify-between">
                <div>
                  <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
                    Tu peso{monthsLabel ? ` · ${monthsLabel}` : ""}
                  </p>
                  <p className="font-display text-[40px] font-extrabold leading-[0.8] text-ink">
                    {lastW!.toFixed(1)}
                    <span className="text-[14px] text-ink-faint"> kg</span>
                  </p>
                </div>
                {wDelta != null ? (
                  <div className="text-right">
                    <p className="font-display text-xl font-extrabold leading-[0.9] text-accent-bright">
                      {wDelta > 0 ? "+" : wDelta < 0 ? "−" : ""}
                      {Math.abs(Math.round(wDelta * 10) / 10)}
                    </p>
                    <p className="font-mono text-[8px] uppercase tracking-[0.06em] text-ink-faint">
                      {monthsLabel ? `en ${monthsLabel}` : "cambio"}
                    </p>
                  </div>
                ) : null}
              </div>

              <HistoryWeightChart measurements={chrono} />

              <div className="mt-3.5 grid grid-cols-3 gap-2">
                <HistStat
                  label="cintura"
                  value={
                    waistDelta != null
                      ? `${waistDelta > 0 ? "+" : waistDelta < 0 ? "−" : ""}${Math.abs(waistDelta)}`
                      : lastWaist != null
                        ? `${lastWaist}`
                        : "—"
                  }
                  unit="cm"
                />
                <HistStat
                  label={fatDelta != null || lastFat != null ? "grasa" : "cadera"}
                  value={
                    fatDelta != null
                      ? `${fatDelta > 0 ? "+" : fatDelta < 0 ? "−" : ""}${Math.abs(fatDelta)}`
                      : lastFat != null
                        ? `${lastFat}`
                        : "—"
                  }
                  unit={fatDelta != null || lastFat != null ? "%" : "cm"}
                  divider
                />
                <HistStat
                  label="IMC"
                  value={imc != null ? `${imc}` : "—"}
                  unit=""
                />
              </div>
            </section>
          ) : firstW != null ? (
            <section
              className="kc-enter-item rounded-3xl border border-border bg-surface p-[18px]"
              style={{ "--kc-i": 1 } as CSSProperties}
            >
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
                Tu peso · inicio
              </p>
              <p className="font-display text-[40px] font-extrabold leading-[0.8] text-ink">
                {firstW.toFixed(1)}
                <span className="text-[14px] text-ink-faint"> kg</span>
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-border bg-cream/40 px-3.5 py-2.5">
                <Activity className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
                <span className="text-[11.5px] text-ink-faint">
                  Una sola medición · la curva aparece con la 2.ª
                </span>
              </div>
            </section>
          ) : null}

          {/* Tus planes · vigente + anteriores */}
          {history.plans.length > 0 ? (
            <section
              className="kc-enter-item"
              style={{ "--kc-i": 2 } as CSSProperties}
            >
              <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Tus planes
              </p>
              {activePlan ? (
                <div
                  className="rounded-2xl p-4 text-white"
                  style={{
                    background: "linear-gradient(150deg, var(--accent-deep), var(--accent-bright))",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/60">
                      Vigente{activePlanVersion != null ? ` · v${activePlanVersion}` : ""}
                    </p>
                    {activePlan.active ? (
                      <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-white">
                        <span className="size-1.5 rounded-full bg-white" />
                        activo
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 font-display-sans text-[17px] font-semibold">
                    {activePlan.title}
                  </p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-white/75">
                    {activePlan.totalCalories != null
                      ? `${activePlan.totalCalories.toLocaleString("es-PE")} kcal`
                      : "—"}{" "}
                    · {fmtFullDate(activePlan.startDate)}
                  </p>
                </div>
              ) : null}

              {oldPlans.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowOldPlans((v) => !v)}
                    className="mt-2.5 flex w-full items-center justify-center gap-1 py-1 font-display-sans text-[12px] font-semibold text-accent-bright"
                  >
                    {showOldPlans
                      ? "Ocultar planes anteriores"
                      : `Ver ${oldPlans.length} ${oldPlans.length === 1 ? "plan anterior" : "planes anteriores"}`}
                    <ChevronDown
                      className={`size-3.5 transition-transform ${showOldPlans ? "rotate-180" : ""}`}
                      strokeWidth={2.2}
                    />
                  </button>
                  {showOldPlans ? (
                    <ul className="mt-2 space-y-2">
                      {oldPlans.map((p) => (
                        <li
                          key={p.id}
                          className="rounded-xl border border-border bg-surface p-3"
                        >
                          <p className="text-sm font-medium text-ink">{p.title}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
                            {p.totalCalories != null
                              ? `${p.totalCalories.toLocaleString("es-PE")} kcal`
                              : "—"}{" "}
                            · {fmtFullDate(p.startDate)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </>
              ) : null}
            </section>
          ) : null}

          {/* Consultas · timeline */}
          {history.consultations.length > 0 ? (
            <section
              className="kc-enter-item"
              style={{ "--kc-i": 3 } as CSSProperties}
            >
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Consultas
              </p>
              <ul className="flex flex-col">
                {consults.map((c, i) => {
                  const isLast = i === consults.length - 1;
                  const modality = c.type
                    ? (CONSULT_TYPE_LABEL[c.type] ?? c.type)
                    : null;
                  const isVirtual = c.type === "virtual";
                  return (
                    <li key={c.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={`mt-1 size-[9px] shrink-0 rounded-full ${
                            i === 0 ? "bg-accent-bright" : "bg-border"
                          }`}
                        />
                        {!isLast ? (
                          <span className="w-px flex-1 bg-border" />
                        ) : null}
                      </div>
                      <div className={isLast ? "flex-1" : "flex-1 pb-4"}>
                        <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] text-ink-muted">
                            {fmtFullDate(c.date)}
                          </span>
                          <span
                            className={`rounded font-mono text-[8px] px-1.5 py-0.5 ${
                              isVirtual
                                ? "bg-accent-bright/15 text-accent-bright"
                                : "bg-border text-ink-muted"
                            }`}
                          >
                            {c.isFirst ? "Primera" : "Control"}
                            {modality ? ` · ${modality}` : ""}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {history.consultations.length > 3 ? (
                <button
                  type="button"
                  onClick={() => setShowAllConsults((v) => !v)}
                  className="mt-1.5 flex w-full items-center justify-center gap-1 py-1 font-display-sans text-[12px] font-semibold text-accent-bright"
                >
                  {showAllConsults
                    ? "Ver menos"
                    : `Ver ${history.consultations.length - 3} consultas más`}
                  <ChevronDown
                    className={`size-3.5 transition-transform ${showAllConsults ? "rotate-180" : ""}`}
                    strokeWidth={2.2}
                  />
                </button>
              ) : null}
            </section>
          ) : null}

          {/* Tus reportes semanales */}
          {history.reportes.length > 0 ? (
            <section
              className="kc-enter-item"
              style={{ "--kc-i": 4 } as CSSProperties}
            >
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Tus reportes semanales
              </p>
              <ul className="space-y-2">
                {reportes.map((r) => {
                  const open = openReporte === r.id;
                  const entries = Object.entries(r.responses);
                  // Cumplimiento: "precision_dieta" es lo más cercano a un % de
                  // adherencia. No es un % numérico en BD → se muestra como
                  // etiqueta cualitativa, no se inventa una cifra.
                  const adherencia = r.responses["Precisión del plan"] ?? null;
                  return (
                    <li
                      key={r.id}
                      className="rounded-xl border border-border bg-surface px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <ClipboardList
                              className="size-3 shrink-0 text-accent-bright"
                              aria-hidden="true"
                            />
                            <span className="font-mono text-[10px] text-ink">
                              {fmtFullDate(r.fecha)}
                            </span>
                          </div>
                          {r.symptoms.length > 0 ? (
                            <p className="mt-1 font-mono text-[9px] text-ink-faint">
                              {r.symptoms.slice(0, 3).join(" · ")}
                            </p>
                          ) : null}
                        </div>
                        <div className="shrink-0 text-right">
                          {adherencia != null ? (
                            <>
                              <p className="font-display text-[17px] font-extrabold capitalize leading-none text-accent-bright">
                                {adherencia}
                              </p>
                              <p className="font-mono text-[8px] uppercase text-ink-faint">
                                cumpl.
                              </p>
                            </>
                          ) : r.peso != null ? (
                            <>
                              <p className="font-display text-[17px] font-extrabold leading-none text-ink">
                                {r.peso}
                              </p>
                              <p className="font-mono text-[8px] uppercase text-ink-faint">
                                kg
                              </p>
                            </>
                          ) : null}
                        </div>
                      </div>
                      {entries.length > 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setOpenReporte(open ? null : r.id)}
                            className="mt-2 font-display-sans text-[11.5px] font-semibold text-accent-bright"
                          >
                            {open ? "Ocultar ↑" : "Ver respuestas completas →"}
                          </button>
                          {open ? (
                            <dl className="mt-2 space-y-1.5 border-t border-border pt-2">
                              {entries.map(([k, v]) => (
                                <div
                                  key={k}
                                  className="flex justify-between gap-3 text-[11.5px]"
                                >
                                  <dt className="text-ink-faint">{k}</dt>
                                  <dd className="text-right capitalize text-ink">
                                    {v}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : null}
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {history.reportes.length > 2 ? (
                <button
                  type="button"
                  onClick={() => setShowAllReportes((v) => !v)}
                  className="mt-1.5 flex w-full items-center justify-center gap-1 py-1 font-display-sans text-[12px] font-semibold text-accent-bright"
                >
                  {showAllReportes
                    ? "Ver menos"
                    : `Ver ${history.reportes.length - 2} reportes más`}
                  <ChevronDown
                    className={`size-3.5 transition-transform ${showAllReportes ? "rotate-180" : ""}`}
                    strokeWidth={2.2}
                  />
                </button>
              ) : null}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

// Chart de peso para "Mi historial": curva + área + punto final destacado.
// Reusa sparkPaths (mismo helper que MeasurementsSection).
function HistoryWeightChart({
  measurements,
}: {
  measurements: PortalMeasurement[];
}) {
  const series = measurements.map((m) => m.weightKg);
  const paths = sparkPaths(series, 320, 80);
  if (!paths) return null;
  // Punto final (último peso). sparkPaths usa padX=6, top=10, bottom=h-14.
  const max = Math.max(...series);
  const min = Math.min(...series);
  const span = max - min || 1;
  const lastVal = series[series.length - 1]!;
  const endX = 320 - 6;
  const endY = 80 - 14 - ((lastVal - min) / span) * (80 - 14 - 10);
  return (
    <svg
      viewBox="0 0 320 80"
      preserveAspectRatio="none"
      className="block h-16 w-full"
      aria-hidden="true"
    >
      <path d={paths.area} fill="var(--accent-glow)" />
      <path
        className="kc-draw"
        d={paths.line}
        fill="none"
        stroke="var(--accent-bright)"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={endX}
        cy={Math.round(endY * 10) / 10}
        r={4}
        fill="var(--accent-bright)"
        stroke="var(--surface)"
        strokeWidth={2}
      />
    </svg>
  );
}

function HistStat({
  label,
  value,
  unit,
  divider,
}: {
  label: string;
  value: string;
  unit: string;
  // Divisores izquierda/derecha (celda central del grid 3-col), como el mockup.
  divider?: boolean;
}) {
  return (
    <div
      className={`text-center ${
        divider ? "border-x border-border" : ""
      }`}
    >
      <p className="font-display text-lg font-extrabold leading-none text-ink">
        {value}
        {unit ? (
          <span className="ml-0.5 text-[9px] font-normal text-ink-faint">
            {unit}
          </span>
        ) : null}
      </p>
      <p className="mt-1 font-mono text-[8px] uppercase tracking-wide text-ink-faint">
        {label}
      </p>
    </div>
  );
}

const NAV: { id: Section; icon: typeof Home; label: string }[] = [
  { id: "home", icon: Home, label: "Inicio" },
  { id: "plan", icon: UtensilsCrossed, label: "Plan" },
  { id: "measurements", icon: Activity, label: "Progreso" },
  { id: "agenda", icon: CalendarDays, label: "Agenda" },
  { id: "chat", icon: MessageCircle, label: "Chat" },
  { id: "history", icon: History, label: "Historial" },
  { id: "profile", icon: User, label: "Perfil" },
];

function BottomNav({
  active,
  onChange,
}: {
  active: Section;
  onChange: (s: Section) => void;
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-border bg-surface-soft px-2 pb-6 pt-3">
      <div className="flex items-center justify-around">
        {NAV.map(({ id, icon: Icon, label }) => {
          const on = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-label={label}
              aria-current={on ? "page" : undefined}
              className="flex flex-1 flex-col items-center gap-1 py-1"
            >
              <Icon
                className={`h-5 w-5 ${on ? "text-accent-bright" : "text-ink-faint"}`}
                strokeWidth={on ? 2.1 : 1.7}
              />
              <span
                className={`font-mono text-[8px] uppercase tracking-[0.08em] ${
                  on ? "text-accent-bright" : "text-ink-faint"
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
