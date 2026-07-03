import Link from "next/link";
import { Video } from "lucide-react";

// Agenda de hoy del cockpit (mockup `dashboard`). La primera cita próxima se
// resalta con badge "Ahora" y, si es virtual, botón "Unirse". El resto se lista
// con su hora en Big Shoulders y un badge según modalidad/tipo.

export type AgendaItem = {
  id: string;
  time: string; // "10:00"
  patientId: string | null;
  patientName: string;
  detail: string; // "Control mensual · virtual"
  modality: "online" | "in_person";
  meetingUrl: string | null;
  isNow: boolean;
  badge: { label: string; tone: "presencial" | "revisar" | "nueva" } | null;
};

const badgeTone: Record<string, string> = {
  presencial: "bg-surface-soft border border-border text-ink-muted",
  revisar: "bg-accent/10 text-accent",
  nueva: "bg-[#f5e8c8] text-[#6b4d0f]",
};

function rowHref(patientId: string | null) {
  return patientId ? `/dashboard/patients/${patientId}` : "/dashboard/appointments";
}

export function AgendaHoy({ items }: { items: AgendaItem[] }) {
  return (
    <section className="rounded-card border border-border bg-surface p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
          Agenda de hoy · {items.length} {items.length === 1 ? "cita" : "citas"}
        </span>
        <Link
          href="/dashboard/appointments"
          className="font-sans text-[12.5px] text-ink-muted transition-colors hover:text-ink"
        >
          Ver calendario →
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-sm text-ink-muted">
          No tienes citas para hoy. Tu agenda está despejada.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((it) =>
            it.isNow ? (
              <div
                key={it.id}
                className="flex items-center gap-4 rounded-panel border border-accent/25 bg-accent/[0.06] px-4 py-3.5"
              >
                <div className="w-[52px] flex-none text-center">
                  <div className="font-display text-[22px] font-extrabold leading-[0.9] text-accent">
                    {it.time}
                  </div>
                  <div className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-accent">
                    Ahora
                  </div>
                </div>
                <div className="h-[34px] w-px bg-accent/20" />
                <div className="flex-1">
                  <div className="font-display-sans text-[15px] font-semibold text-ink">
                    {it.patientName}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                    {it.detail}
                  </div>
                </div>
                {it.modality === "online" && it.meetingUrl ? (
                  <a
                    href={it.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 font-sans text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <Video className="size-3.5" aria-hidden="true" /> Unirse
                  </a>
                ) : (
                  <Link
                    href={rowHref(it.patientId)}
                    className="inline-flex items-center rounded-lg border border-border-strong px-3.5 py-2 font-sans text-[12.5px] font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
                  >
                    Ver ficha
                  </Link>
                )}
              </div>
            ) : (
              <Link
                key={it.id}
                href={rowHref(it.patientId)}
                className="kc-card-lift flex items-center gap-4 rounded-panel border border-transparent px-4 py-3 hover:bg-surface-soft"
              >
                <div className="w-[52px] flex-none text-center">
                  <div className="font-display text-[20px] font-bold leading-[0.9] text-ink-muted">
                    {it.time}
                  </div>
                </div>
                <div className="h-[30px] w-px bg-border" />
                <div className="flex-1">
                  <div className="font-display-sans text-[14.5px] font-semibold text-ink">
                    {it.patientName}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-ink-faint">
                    {it.detail}
                  </div>
                </div>
                {it.badge ? (
                  <span
                    className={`rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] ${badgeTone[it.badge.tone]}`}
                  >
                    {it.badge.label}
                  </span>
                ) : null}
              </Link>
            ),
          )}
        </div>
      )}
    </section>
  );
}
