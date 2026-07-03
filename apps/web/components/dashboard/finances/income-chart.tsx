"use client";

import { useEffect, useState } from "react";

// KCAELUM v8 — gráfico de barras de ingresos por mes (últimos 12 meses).
// Implementación CSS/SVG propia para no agregar dependencias (recharts no está
// instalado y un gráfico de barras simple rinde igual con barras accent).
// Recibe el agregado ya calculado por el Server Component.

export type IncomeBar = {
  /** Etiqueta corta del mes, p. ej. "ene" */
  label: string;
  /** Etiqueta accesible, p. ej. "enero 2026" */
  fullLabel: string;
  /** Monto total cobrado (paid) en ese mes */
  amount: number;
};

function formatSoles(value: number): string {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function IncomeChart({ data }: { data: IncomeBar[] }) {
  const isEmpty = data.every((d) => d.amount === 0);
  const max = Math.max(1, ...data.map((d) => d.amount));
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="kc-card-lift rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <p className="kc-eyebrow">Ingresos por mes · últimos 12 meses</p>
        {isEmpty ? (
          <p className="font-mono text-[10px] text-ink-faint">
            Aún sin datos · registra tu primer pago
          </p>
        ) : null}
      </div>
      <div className="flex h-56 items-end gap-2">
        {data.map((bar, i) => {
          const heightPct = bar.amount > 0 ? (bar.amount / max) * 100 : 0;
          return (
            <div
              key={bar.fullLabel}
              className="group flex flex-1 flex-col items-center justify-end gap-2"
            >
              <div className="relative flex w-full flex-1 items-end justify-center">
                <div
                  className="w-full max-w-[40px] origin-bottom rounded-t-md"
                  style={{
                    height: `${mounted ? Math.max(heightPct, bar.amount > 0 ? 4 : 0) : 0}%`,
                    backgroundColor: "#1F4E3D",
                    transition: "height .7s cubic-bezier(0.22,1,0.36,1)",
                    transitionDelay: `${i * 0.03}s`,
                  }}
                  role="img"
                  aria-label={`${bar.fullLabel}: ${formatSoles(bar.amount)}`}
                />
                <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 font-mono text-[10px] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  {formatSoles(bar.amount)}
                </span>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
