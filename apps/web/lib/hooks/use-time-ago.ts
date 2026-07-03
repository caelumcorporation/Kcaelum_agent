"use client";

import { useEffect, useState } from "react";

/** Formatea la distancia entre `date` y ahora: "hace 2s", "hace 30s", "hace 5m". */
export function formatTimeAgo(date: Date, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  if (seconds < 5) return "recién";
  if (seconds < 60) return `hace ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  return `hace ${days}d`;
}

/**
 * Etiqueta "hace X" viva: se refresca cada `intervalMs` (default 15s) para que el
 * texto envejezca solo sin re-render del padre. Devuelve "" si `date` es null.
 */
export function useTimeAgo(
  date: Date | null,
  intervalMs: number = 15_000,
): string {
  const [, tick] = useState(0);

  useEffect(() => {
    if (!date) return;
    const t = setInterval(() => tick((n) => n + 1), intervalMs);
    return () => clearInterval(t);
  }, [date, intervalMs]);

  return date ? formatTimeAgo(date) : "";
}
