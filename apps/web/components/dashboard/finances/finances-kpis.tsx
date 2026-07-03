"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

import { useCountUp } from "@/lib/motion/use-count-up";
import type { IncomeBar } from "@/components/dashboard/finances/income-chart";

// KCAELUM v8 (handoff §06) — bloque superior de Finanzas: hero oscuro con los
// ingresos del mes en Big Shoulders + count-up y barras mensuales que crecen al
// montar, más tres KPIs con cifras animadas. Solo recibe datos reales ya
// calculados por el Server Component; nada se inventa.

type Props = {
  incomeThisMonth: number; // PEN, entero
  consultsCharged: number;
  pendingTotal: number; // PEN, entero
  pendingCount: number;
  avgTicket: number; // PEN, entero
  monthLabel: string; // p. ej. "Junio 2026"
  /** Delta % de ingresos vs. mes anterior, o null si no hay base de comparación */
  incomeDeltaPct: number | null;
  /** Serie mensual (12 meses) para el mini-gráfico del hero */
  series: IncomeBar[];
};

const money = (n: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    maximumFractionDigits: 0,
  }).format(n);

const compact = (n: number) =>
  new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 }).format(n);

export function FinancesKpis({
  incomeThisMonth,
  consultsCharged,
  pendingTotal,
  pendingCount,
  avgTicket,
  monthLabel,
  incomeDeltaPct,
  series,
}: Props) {
  const incomeAnim = useCountUp(incomeThisMonth);

  return (
    <div className="space-y-4">
      {/* ── Hero oscuro · ingresos del mes ── */}
      <div
        className="kc-enter-item rounded-2xl px-8 pb-6 pt-7"
        style={{ "--kc-i": 0, background: "#14120e" } as React.CSSProperties}
      >
        <p className="mb-3.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9c9588]">
          Ingresos · {monthLabel}
        </p>
        <div className="flex items-end gap-7">
          <span className="font-display text-[72px] font-black leading-[0.76] text-[#efe9dc] sm:text-[80px]">
            {money(incomeAnim)}
          </span>
          {incomeDeltaPct != null ? (
            <span className="pb-2.5">
              <span
                className="flex items-center gap-1 font-display text-[26px] font-extrabold leading-[0.9]"
                style={{ color: incomeDeltaPct >= 0 ? "#4fb58c" : "#d98a7a" }}
              >
                {incomeDeltaPct >= 0 ? (
                  <ArrowUpRight className="size-5" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="size-5" aria-hidden="true" />
                )}
                {incomeDeltaPct >= 0 ? "+" : ""}
                {incomeDeltaPct}%
              </span>
              <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.1em] text-[#6b6358]">
                vs. mes anterior
              </span>
            </span>
          ) : null}
        </div>

        <HeroBars series={series} />
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard label="Ticket promedio" value={avgTicket} prefix="S/ " index={1} />
        <KpiCard label="Consultas pagadas" value={consultsCharged} index={2} />
        <PendingCard total={pendingTotal} count={pendingCount} index={3} />
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  prefix,
  index,
}: {
  label: string;
  value: number;
  prefix?: string;
  index: number;
}) {
  const animated = useCountUp(value);
  return (
    <div
      className="kc-enter-item kc-card-lift rounded-2xl border border-border bg-surface px-6 py-5"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      <p className="mb-2.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
        {label}
      </p>
      <span className="font-display text-[38px] font-extrabold leading-[0.85] text-ink">
        {prefix}
        {compact(animated)}
      </span>
    </div>
  );
}

function PendingCard({
  total,
  count,
  index,
}: {
  total: number;
  count: number;
  index: number;
}) {
  const animated = useCountUp(total);
  return (
    <div
      className="kc-enter-item kc-card-lift rounded-card border px-6 py-5"
      style={
        {
          "--kc-i": index,
          background: "var(--warn-tint)",
          borderColor: "var(--warn)",
        } as React.CSSProperties
      }
    >
      <p className="mb-2.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-warn">
        Por cobrar
      </p>
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[38px] font-extrabold leading-[0.85] text-warn-ink">
          S/ {compact(animated)}
        </span>
        {count > 0 ? (
          <span className="font-mono text-[11px] text-warn">
            {count} {count === 1 ? "paciente" : "pacientes"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

// Barras mensuales del hero: crecen desde abajo al montar (transition de
// height + transform-origin bottom). El último mes se resalta en verde.
function HeroBars({ series }: { series: IncomeBar[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const max = Math.max(1, ...series.map((b) => b.amount));
  const lastIdx = series.length - 1;

  return (
    <div className="mt-5 flex h-[120px] items-end gap-3.5 pt-2">
      {series.map((bar, i) => {
        const pct = bar.amount > 0 ? (bar.amount / max) * 100 : 0;
        const isLast = i === lastIdx;
        return (
          <div
            key={bar.fullLabel}
            className="flex h-full flex-1 flex-col items-center justify-end gap-2"
          >
            <div
              className="w-full max-w-[54px] origin-bottom rounded-t-md"
              style={{
                height: `${mounted ? Math.max(pct, bar.amount > 0 ? 3 : 0) : 0}%`,
                background: isLast
                  ? "linear-gradient(180deg,#4fb58c,#2a6b53)"
                  : "#2a2620",
                transition: "height .7s cubic-bezier(0.22,1,0.36,1)",
                transitionDelay: `${0.3 + i * 0.04}s`,
              }}
              role="img"
              aria-label={`${bar.fullLabel}: ${money(bar.amount)}`}
            />
            <span
              className="font-mono text-[10px]"
              // #6b6358 era casi invisible sobre el hero oscuro (E7): se sube a
              // un tono más claro para que el eje de meses se lea.
              style={{ color: isLast ? "#4fb58c" : "#9c9588" }}
            >
              {bar.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
