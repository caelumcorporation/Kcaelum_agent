"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  ClipboardPaste,
  Circle,
  SkipForward,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ── Modelo de estado compartido del wizard ──

export type SectionKey =
  | "personal"
  | "measurements"
  | "goals"
  | "health"
  | "preferences"
  | "plan";

export type SectionStatus = "pending" | "pasted" | "confirmed" | "skipped";

// Valores actuales del paciente (para el diff de datos personales / objetivos).
export type PatientCurrent = {
  full_name: string | null;
  gender: string | null;
  birth_date: string | null;
  civil_status: string | null;
  document_number: string | null;
  document_type: string | null;
  occupation: string | null;
  whatsapp_number: string | null;
  email: string | null;
  goal: string | null;
  target_weight_kg: number | null;
};

const STATUS_META: Record<
  SectionStatus,
  { label: string; variant: "muted" | "warn" | "accent" | "outline" }
> = {
  pending: { label: "Pendiente", variant: "muted" },
  pasted: { label: "Pegado", variant: "warn" },
  confirmed: { label: "Confirmado", variant: "accent" },
  skipped: { label: "Saltado", variant: "outline" },
};

export function StatusBadge({ status }: { status: SectionStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge variant={meta.variant} size="sm">
      {status === "confirmed" && <Check className="size-3" aria-hidden="true" />}
      {status === "skipped" && (
        <SkipForward className="size-3" aria-hidden="true" />
      )}
      {meta.label}
    </Badge>
  );
}

// Cáscara tipo acordeón de cada sección: header con número + título + estado +
// botón "Saltar", cuerpo colapsable. Varias secciones pueden estar abiertas a
// la vez para que el nutri vea el progreso global.
export function SectionShell({
  index,
  title,
  description,
  status,
  isOpen,
  onToggle,
  onSkip,
  children,
}: {
  index: number;
  title: string;
  description: string;
  status: SectionStatus;
  isOpen: boolean;
  onToggle: () => void;
  onSkip: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-5 py-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span
            className={cn(
              "flex size-7 flex-none items-center justify-center rounded-full font-mono text-xs",
              status === "confirmed"
                ? "bg-accent text-white"
                : status === "skipped"
                  ? "bg-surface-soft text-ink-muted"
                  : "border border-border text-ink-muted",
            )}
            aria-hidden="true"
          >
            {status === "confirmed" ? (
              <Check className="size-4" />
            ) : status === "skipped" ? (
              <Circle className="size-3" />
            ) : (
              index
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate font-display-sans text-base font-semibold tracking-tight text-ink">
                {title}
              </span>
              <StatusBadge status={status} />
            </span>
            <span className="mt-0.5 block truncate text-xs text-ink-muted">
              {description}
            </span>
          </span>
        </button>

        <div className="flex flex-none items-center gap-2">
          {status !== "confirmed" && (
            <button
              type="button"
              onClick={onSkip}
              className="hidden items-center gap-1 text-xs text-ink-muted transition-colors hover:text-ink sm:inline-flex"
            >
              <SkipForward className="size-3.5" aria-hidden="true" />
              Saltar
            </button>
          )}
          <button
            type="button"
            onClick={onToggle}
            aria-label={isOpen ? "Contraer sección" : "Expandir sección"}
            className="rounded-md p-1 text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-200",
                isOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-border px-5 py-5">{children}</div>
      )}
    </section>
  );
}

// Bloque colapsible "Ver detalle de parseo": muestra el JSON resultante +
// warnings + líneas ignoradas. Crítico para depurar formatos exóticos.
export function ParseDetail({
  data,
  warnings,
  ignoredLines,
}: {
  data: unknown;
  warnings: string[];
  ignoredLines: string[];
}) {
  return (
    <details className="rounded-lg border border-border bg-surface-soft px-4 py-3">
      <summary className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
        <ChevronDown className="size-3.5" aria-hidden="true" />
        Ver detalle de parseo
      </summary>
      <div className="mt-3 space-y-3">
        {warnings.length > 0 && (
          <div>
            <p className="kc-eyebrow mb-1">Advertencias</p>
            <ul className="space-y-1 text-xs text-[#6B4D0F]">
              {warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </div>
        )}
        {ignoredLines.length > 0 && (
          <div>
            <p className="kc-eyebrow mb-1">
              Líneas ignoradas ({ignoredLines.length})
            </p>
            <ul className="space-y-0.5 font-mono text-[11px] text-ink-muted">
              {ignoredLines.slice(0, 12).map((l, i) => (
                <li key={i} className="truncate">
                  {l}
                </li>
              ))}
              {ignoredLines.length > 12 && (
                <li className="opacity-70">
                  …y {ignoredLines.length - 12} más.
                </li>
              )}
            </ul>
          </div>
        )}
        <div>
          <p className="kc-eyebrow mb-1">JSON parseado</p>
          <pre className="overflow-x-auto rounded-md border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-ink">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      </div>
    </details>
  );
}

// Caja de error inline reutilizable.
export function InlineError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
    >
      <span aria-hidden="true">⚠</span>
      <span>{message}</span>
    </div>
  );
}

// Icono de "pegar" para los placeholders (re-export por comodidad).
export { ClipboardPaste };
