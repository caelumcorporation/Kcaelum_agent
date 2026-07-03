"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { NewAppointmentModal } from "@/components/dashboard/new-appointment-modal";

// Vista calendario semanal de Citas (mockup nutri1 · "Citas · semana").
// Grid 7 días × horas con navegación ‹/›, toggle Mes/Semana/Día y citas
// coloreadas por estado. Recibe las citas ya serializadas por el Server
// Component (datos reales). El día de hoy se resalta.

export type CalAppt = {
  id: string;
  at: string; // ISO
  minutes: number;
  name: string;
  status: string;
  patientId: string | null;
};

type View = "mes" | "semana" | "dia";

const DAY_LABELS = ["L", "M", "M", "J", "V", "S", "D"];
const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const START_HOUR = 8;
const END_HOUR = 21;
const HOUR_PX = 46;

const STATUS_STYLE: Record<string, string> = {
  scheduled: "bg-warn-tint border-warn text-warn-ink",
  confirmed: "bg-accent/10 border-accent/40 text-accent",
  completed: "bg-surface-soft border-border text-ink-muted",
  canceled: "bg-surface-soft border-border text-ink-faint line-through",
  no_show: "bg-surface-soft border-border text-ink-faint line-through",
};

function startOfWeek(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const day = (x.getDay() + 6) % 7; // lunes = 0
  x.setDate(x.getDate() - day);
  return x;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const fmtTime = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const pad2 = (n: number) => String(n).padStart(2, "0");

export function AppointmentsCalendar({
  appointments,
  patients,
}: {
  appointments: CalAppt[];
  patients: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("semana");
  const [anchor, setAnchor] = useState(() => new Date());

  // Slot seleccionado al hacer click en una celda vacía → abre el modal con la
  // fecha y hora pre-rellenadas.
  const [slot, setSlot] = useState<{ date: string; time: string } | null>(null);

  function openSlot(day: Date, hour: number) {
    setSlot({
      date: `${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}`,
      time: `${pad2(hour)}:00`,
    });
  }

  const weekStart = useMemo(() => startOfWeek(anchor), [anchor]);
  const days = useMemo(
    () =>
      Array.from({ length: view === "dia" ? 1 : 7 }, (_, i) => {
        const d = new Date(view === "dia" ? anchor : weekStart);
        if (view !== "dia") d.setDate(weekStart.getDate() + i);
        d.setHours(0, 0, 0, 0);
        return d;
      }),
    [weekStart, view, anchor],
  );

  const today = new Date();
  const parsed = useMemo(
    () => appointments.map((a) => ({ ...a, date: new Date(a.at) })),
    [appointments],
  );

  const rangeLabel = useMemo(() => {
    const fmt = (d: Date) =>
      d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
    if (view === "dia") return anchor.toLocaleDateString("es-PE", { day: "numeric", month: "long" });
    const end = new Date(weekStart);
    end.setDate(weekStart.getDate() + 6);
    return `${fmt(weekStart)} – ${fmt(end)}`;
  }, [weekStart, view, anchor]);

  function shift(dir: number) {
    const d = new Date(anchor);
    const step = view === "dia" ? 1 : view === "semana" ? 7 : 30;
    d.setDate(d.getDate() + dir * step);
    setAnchor(d);
  }

  const hours = Array.from(
    { length: END_HOUR - START_HOUR },
    (_, i) => START_HOUR + i,
  );

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border p-0.5">
          {(["mes", "semana", "dia"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "rounded-md px-3 py-1 font-sans text-[12.5px] capitalize transition-colors",
                view === v
                  ? "bg-accent text-white"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {v === "dia" ? "Día" : v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => shift(-1)}
            className="grid size-7 place-items-center rounded-md border border-border text-ink-muted hover:text-ink"
            aria-label="Anterior"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="min-w-[120px] text-center font-display-sans text-sm font-semibold text-ink">
            {rangeLabel}
          </span>
          <button
            type="button"
            onClick={() => shift(1)}
            className="grid size-7 place-items-center rounded-md border border-border text-ink-muted hover:text-ink"
            aria-label="Siguiente"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(new Date())}
            className="rounded-md border border-border px-2.5 py-1 font-sans text-[12px] text-ink-muted hover:text-ink"
          >
            Hoy
          </button>
        </div>
      </div>

      {view === "mes" ? (
        <MonthGrid anchor={anchor} parsed={parsed} today={today} />
      ) : (
        <div className="overflow-x-auto">
          <div className="flex min-w-[640px]">
            {/* Gutter de horas */}
            <div className="w-12 flex-none pt-8">
              {hours.map((h) => (
                <div
                  key={h}
                  style={{ height: HOUR_PX }}
                  className="text-right pr-2 font-mono text-[10px] text-ink-faint"
                >
                  {h}:00
                </div>
              ))}
            </div>

            {/* Columnas por día */}
            {days.map((day, di) => {
              const isToday = sameDay(day, today);
              const dow = (day.getDay() + 6) % 7;
              const dayAppts = parsed.filter((a) => sameDay(a.date, day));
              return (
                <div key={di} className="flex-1 border-l border-border">
                  <div
                    className={cn(
                      "h-8 text-center font-mono text-[10px] uppercase tracking-[0.08em]",
                      isToday ? "text-accent" : "text-ink-faint",
                    )}
                  >
                    {DAY_NAMES[dow]} {day.getDate()}
                  </div>
                  <div
                    className={cn(
                      "relative",
                      isToday && "bg-accent/[0.03]",
                    )}
                    style={{ height: hours.length * HOUR_PX }}
                  >
                    {hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => openSlot(day, h)}
                        style={{ height: HOUR_PX }}
                        className="block w-full cursor-pointer border-b border-border/60 transition-colors hover:bg-surface-soft"
                        title={`Crear consulta · ${DAY_NAMES[dow]} ${day.getDate()} · ${pad2(h)}:00`}
                        aria-label={`Crear consulta el ${DAY_NAMES[dow]} ${day.getDate()} a las ${pad2(h)}:00`}
                      />
                    ))}
                    {dayAppts.map((a) => {
                      const top =
                        (a.date.getHours() - START_HOUR + a.date.getMinutes() / 60) *
                        HOUR_PX;
                      const h = Math.max(28, (a.minutes / 60) * HOUR_PX - 2);
                      if (top < 0 || top > hours.length * HOUR_PX) return null;
                      const goToPatient = a.patientId
                        ? () => router.push(`/dashboard/patients/${a.patientId}`)
                        : undefined;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={goToPatient}
                          className={cn(
                            "absolute left-1 right-1 overflow-hidden rounded-md border px-1.5 py-1 text-left",
                            goToPatient && "cursor-pointer",
                            STATUS_STYLE[a.status] ?? STATUS_STYLE.scheduled,
                          )}
                          style={{ top, height: h }}
                          title={`${fmtTime(a.date)} · ${a.name}`}
                        >
                          <div className="font-mono text-[10px] leading-tight">
                            {fmtTime(a.date)}
                          </div>
                          <div className="truncate font-display-sans text-[11px] font-semibold leading-tight">
                            {a.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {slot ? (
        <NewAppointmentModal
          key={`${slot.date}T${slot.time}`}
          patients={patients}
          open
          onOpenChange={(o) => {
            if (!o) setSlot(null);
          }}
          defaultDate={slot.date}
          defaultTime={slot.time}
          hideTrigger
        />
      ) : null}
    </div>
  );
}

function MonthGrid({
  anchor,
  parsed,
  today,
}: {
  anchor: Date;
  parsed: (CalAppt & { date: Date })[];
  today: Date;
}) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });
  return (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
        Horario de atención · Lun–Vie · 08:00–18:00 · Zona horaria: America/Lima
      </p>
      <div className="grid grid-cols-7 gap-px">
        {DAY_LABELS.map((d, i) => (
          <div
            key={i}
            className="pb-1 text-center font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint"
          >
            {DAY_NAMES[i]}
          </div>
        ))}
        {cells.map((d, i) => {
          const inMonth = d.getMonth() === anchor.getMonth();
          const count = parsed.filter((a) => sameDay(a.date, d)).length;
          const isToday = sameDay(d, today);
          const isWeekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div
              key={i}
              className={cn(
                "min-h-[64px] rounded-md border border-border p-1.5",
                !inMonth && "opacity-40",
                // Fin de semana con fondo tenue para diferenciarlo (E6).
                isWeekend && !isToday && "bg-surface-soft",
                isToday && "border-accent bg-accent/[0.04]",
              )}
            >
              <div className="font-mono text-[10px] text-ink-muted">
                {d.getDate()}
              </div>
              {count > 0 ? (
                <div className="mt-1 inline-flex items-center rounded-full bg-accent/10 px-1.5 py-0.5 font-mono text-[9px] text-accent">
                  {count} {count === 1 ? "cita" : "citas"}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
