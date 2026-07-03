"use client";

import { useMemo, useState } from "react";
import {
  CreditCard,
  FileText,
  MessageCircle,
  Ruler,
  Salad,
  Search,
  StickyNote,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type TimelineEventType =
  | "nota"
  | "consulta"
  | "medicion"
  | "plan"
  | "whatsapp"
  | "pago";

export type TimelineEvent = {
  id: string;
  type: TimelineEventType;
  title: string;
  detail?: string | null;
  at: string; // ISO
};

export type NoteItem = {
  id: string;
  body: string;
  author_name: string | null;
  created_at: string;
};

const TYPE_META: Record<
  TimelineEventType,
  { label: string; icon: typeof StickyNote; color: string }
> = {
  nota: { label: "Notas", icon: StickyNote, color: "var(--accent)" },
  consulta: { label: "Consultas", icon: FileText, color: "#7c5cff" },
  medicion: { label: "Mediciones", icon: Ruler, color: "#0ea5e9" },
  plan: { label: "Planes", icon: Salad, color: "#16a34a" },
  whatsapp: { label: "WhatsApp", icon: MessageCircle, color: "#25D366" },
  pago: { label: "Pagos", icon: CreditCard, color: "#d97706" },
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotesTimeline({
  events,
}: {
  events: TimelineEvent[];
}) {
  const allTypes = Object.keys(TYPE_META) as TimelineEventType[];
  const [active, setActive] = useState<Set<TimelineEventType>>(
    new Set(allTypes),
  );
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return events
      .filter((e) => active.has(e.type))
      .filter(
        (e) =>
          !needle ||
          e.title.toLowerCase().includes(needle) ||
          (e.detail ?? "").toLowerCase().includes(needle),
      )
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [events, active, q]);

  function toggle(t: TimelineEventType) {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      {/* Timeline unificado */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-1">
          <h2 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
            Historial del paciente
          </h2>
          <p className="text-sm text-ink-muted">
            Cronología completa de consultas, mediciones, planes y mensajes.
          </p>
        </div>
        <div className="mb-4 mt-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="kc-eyebrow">Eventos</h3>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar en el historial"
              className="rounded-lg border border-[color:var(--border-strong)] bg-surface py-1.5 pl-8 pr-3 text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="mb-5 flex flex-wrap gap-1.5">
          {/* "Todo": activa o limpia todos los filtros de una. */}
          <button
            type="button"
            onClick={() =>
              setActive((prev) =>
                prev.size === allTypes.length
                  ? new Set()
                  : new Set(allTypes),
              )
            }
            className={cn(
              "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              active.size === allTypes.length
                ? "border-foreground bg-foreground text-surface"
                : "border-[color:var(--border-strong)] text-ink-muted hover:border-foreground",
            )}
          >
            Todo
          </button>
          {allTypes.map((t) => {
            const meta = TYPE_META[t];
            const on = active.has(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggle(t)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                  on
                    ? "border-accent bg-accent-glow text-ink"
                    : "border-[color:var(--border-strong)] text-ink-muted hover:border-foreground",
                )}
              >
                <span
                  className="inline-block size-2 rounded-full"
                  style={{ background: meta.color }}
                  aria-hidden="true"
                />
                {meta.label}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Sin eventos para los filtros seleccionados.
          </p>
        ) : (
          <ol className="space-y-0">
            {filtered.map((e, i) => {
              const meta = TYPE_META[e.type];
              const Icon = meta.icon;
              return (
                <li key={e.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-surface"
                      style={{ color: meta.color }}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    {i < filtered.length - 1 ? (
                      <span className="my-1 w-px flex-1 bg-border" />
                    ) : null}
                  </div>
                  <div className="pb-5">
                    <p className="text-sm font-medium text-ink">{e.title}</p>
                    {e.detail ? (
                      <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-muted">
                        {e.detail}
                      </p>
                    ) : null}
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                      {fmt(e.at)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
