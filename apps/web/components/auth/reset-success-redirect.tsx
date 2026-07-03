"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Countdown del estado "contraseña actualizada" en /reset-password. Muestra
// "Redirigiendo en N…" con barra de progreso y empuja al panel al llegar a 0.
export function ResetSuccessRedirect({
  seconds = 2,
  to = "/dashboard?welcome=password-updated",
}: {
  seconds?: number;
  to?: string;
}) {
  const router = useRouter();
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) {
      router.push(to);
      return;
    }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, router, to]);

  const pct = Math.round(((seconds - left) / seconds) * 100);

  return (
    <div className="mt-6 flex items-center justify-center gap-3 font-mono text-xs text-ink-muted">
      <span className="inline-block h-1 w-28 overflow-hidden rounded-full bg-surface-soft">
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </span>
      Redirigiendo en {Math.max(0, left)}…
    </div>
  );
}
