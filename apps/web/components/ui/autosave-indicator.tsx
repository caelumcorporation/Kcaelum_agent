"use client";

import { Check, CircleAlert, Dot, Loader2 } from "lucide-react";

import type { AutosaveState } from "@/lib/hooks/autosave-core";
import { useTimeAgo } from "@/lib/hooks/use-time-ago";
import { cn } from "@/lib/utils";

type Props = {
  state: AutosaveState;
  lastSavedAt?: Date | null;
  /** Reintenta el guardado al hacer clic en el estado de error. */
  onRetry?: () => void;
  className?: string;
};

/**
 * Píldora discreta de estado del autoguardado (Notion / Linear). Mono, chico,
 * sin borde. Pensado para la esquina superior derecha de un card de form.
 *
 *   idle    → nada
 *   dirty   → "Sin guardar"            (ámbar)
 *   saving  → "Guardando…"             (tenue, spinner)
 *   saved   → "Guardado · hace 2s"     (verde, time-ago vivo)
 *   error   → "Error al guardar · reintentar" (rojo, clickable)
 */
export function AutosaveIndicator({
  state,
  lastSavedAt,
  onRetry,
  className,
}: Props) {
  const ago = useTimeAgo(lastSavedAt ?? null);

  const base =
    "inline-flex items-center gap-1 font-mono text-[10px] leading-none";

  if (state === "idle") return null;

  if (state === "dirty") {
    return (
      <span className={cn(base, "text-warn", className)}>
        <Dot className="-mx-1 size-3.5" aria-hidden="true" />
        Sin guardar
      </span>
    );
  }

  if (state === "saving") {
    return (
      <span className={cn(base, "text-ink-faint", className)}>
        <Loader2 className="size-2.5 animate-spin" aria-hidden="true" />
        Guardando…
      </span>
    );
  }

  if (state === "saved") {
    return (
      <span className={cn(base, "text-accent", className)}>
        <Check className="size-2.5" aria-hidden="true" />
        Guardado{ago ? ` · ${ago}` : ""}
      </span>
    );
  }

  // error
  return (
    <button
      type="button"
      onClick={onRetry}
      className={cn(
        base,
        "text-destructive transition-opacity hover:opacity-80",
        !onRetry && "cursor-default",
        className,
      )}
    >
      <CircleAlert className="size-2.5" aria-hidden="true" />
      Error al guardar{onRetry ? " · reintentar" : ""}
    </button>
  );
}
