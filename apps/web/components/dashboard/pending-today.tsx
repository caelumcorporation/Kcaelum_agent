import { CalendarClock } from "lucide-react";

import { CopyOpenButton } from "@/components/whatsapp/copy-open-button";
import { logWhatsAppSend } from "@/lib/whatsapp/actions";
import type { ReminderItem } from "@/lib/whatsapp/reminders";
import { cn } from "@/lib/utils";

// Widget "Pendientes de hoy": recordatorios de citas en las próximas 24h, con
// el mensaje pre-armado listo para copiar y abrir WhatsApp.
export function PendingToday({ reminders }: { reminders: ReminderItem[] }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <PendingHeader count={reminders.length} />

      {reminders.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No hay citas en las próximas 24 horas.
        </p>
      ) : (
        <ul>
          {reminders.map((r, i) => (
            <li
              key={r.appointmentId}
              className={cn(
                "flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between",
                i > 0 && "border-t border-dashed border-border",
                i === 0 && "pt-0",
              )}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {r.patientName}
                </p>
                <p className="font-mono text-[11px] capitalize text-ink-muted">
                  {r.whenLabel}
                </p>
              </div>
              <CopyOpenButton
                phone={r.phone}
                message={r.message}
                patientId={r.patientId}
                templateKind="reminder"
                logAction={logWhatsAppSend}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Cabecera compartida con la versión de carga: título + pill contador.
function PendingHeader({ count }: { count: number | null }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <CalendarClock className="size-4 text-accent" aria-hidden="true" />
        <h2 className="kc-eyebrow">Pendientes de hoy</h2>
      </div>
      {count != null && count > 0 ? (
        <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] text-accent">
          {count}
        </span>
      ) : null}
    </div>
  );
}

// Estado de carga: 3 filas placeholder. Úsalo como fallback de <Suspense> al
// cargar el widget de forma diferida.
export function PendingTodaySkeleton() {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <PendingHeader count={null} />
      <ul className="space-y-[18px]" aria-hidden="true">
        {[55, 48, 60].map((w, i) => (
          <li key={i} className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <div
                className="h-3 animate-pulse rounded bg-[color:var(--border-strong)]"
                style={{ width: `${w}%` }}
              />
              <div
                className="mt-2 h-2.5 animate-pulse rounded bg-border"
                style={{ width: `${Math.min(w + 18, 80)}%` }}
              />
            </div>
            <div className="h-[30px] w-24 animate-pulse rounded-lg bg-border" />
          </li>
        ))}
      </ul>
    </section>
  );
}
