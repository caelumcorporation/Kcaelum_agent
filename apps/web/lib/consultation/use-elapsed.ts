"use client";

// Cronómetro de consulta compartido entre el badge flotante del sidebar
// (active-consultation-badge) y el workspace de la consulta. Antes cada uno
// tenía su propio tick (rAF vs setInterval) y su propio fmtTime/niveles
// duplicados; esto unifica la lógica en un solo lugar.

import { useEffect, useState } from "react";

// Tick con requestAnimationFrame throttle a 1 seg (mejor para batería que
// setInterval; recalcula desde Date.now() al reanudar tras pausa del tab).
//
// Si la consulta ya está cerrada (`completedAt` definido), congela el reloj
// en el delta `completedAt - startedAt` y NO arranca el loop. Fix del bug
// "el reloj sigue corriendo aunque la consulta cerró".
export function useElapsed(
  startedAt: string | null | undefined,
  completedAt?: string | null | undefined,
): number {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    if (Number.isNaN(start)) return;

    // Consulta ya finalizada: dejar el reloj congelado en el delta final.
    if (completedAt) {
      const end = new Date(completedAt).getTime();
      if (!Number.isNaN(end)) {
        setElapsed(Math.max(0, Math.floor((end - start) / 1000)));
      }
      return;
    }

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last >= 1000) {
        setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [startedAt, completedAt]);

  return elapsed;
}

// Formatea segundos como MM:SS (o H:MM:SS si pasa de una hora).
export function formatElapsed(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export type ConsultationLevel = "green" | "amber" | "red";

// 3 niveles por duración (spec mockup 1-timer-flotante):
//   0–30 min  verde botánico · 30–60 min  ámbar · +60 min  rojo.
export function consultationLevel(elapsedSeconds: number): ConsultationLevel {
  const min = elapsedSeconds / 60;
  if (min >= 60) return "red";
  if (min >= 30) return "amber";
  return "green";
}
