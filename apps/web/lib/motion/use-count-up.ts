"use client";

import { useEffect, useRef, useState } from "react";

// Count-up del handoff §06 — anima una cifra de 0 → target con ease-out
// cúbico (~1.2s). Safety: rAF pausa en tab oculto y hay un setTimeout de
// garantía que fija el valor final. Respeta prefers-reduced-motion mostrando
// el valor final de una.
export function useCountUp(
  target: number,
  { durationMs = 1200, decimals = 0 }: { durationMs?: number; decimals?: number } = {},
): number {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const factor = 10 ** decimals;
    const round = (n: number) => Math.round(n * factor) / factor;

    if (reduce || durationMs <= 0) {
      setValue(round(target));
      return;
    }

    const start =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setValue(round(target * easeOutCubic(t)));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    // Garantía: aunque el rAF se pause (tab oculto), fija el final.
    const guard = setTimeout(() => setValue(round(target)), durationMs + 300);

    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      clearTimeout(guard);
    };
  }, [target, durationMs, decimals]);

  return value;
}
