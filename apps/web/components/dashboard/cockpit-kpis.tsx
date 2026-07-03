"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { useCountUp } from "@/lib/motion/use-count-up";
import { cn } from "@/lib/utils";

// Indicador de delta con flecha ↑/↓ (verde sube, rojo baja). Da a las tres
// KPIs un elemento gráfico mínimo además del sparkline de adherencia.
function DeltaIndicator({
  delta,
  className,
}: {
  delta: string;
  className?: string;
}) {
  const down = delta.trim().startsWith("-");
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-mono text-[11px]",
        className ?? (down ? "text-destructive" : "text-accent"),
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {delta}
    </span>
  );
}

// Fila de KPIs del cockpit (Dashboard) — sistema KCAELUM v8, handoff §06.
// Cifras en Big Shoulders con count-up (~1.2s, ease-out cúbico) y la tarjeta
// de adherencia es el "momento que brilla": lienzo oscuro fijo + sparkline que
// se dibuja (stroke-dashoffset). Hover lift en las tres. Respeta
// prefers-reduced-motion vía useCountUp + las utilidades de globals.css.

type Props = {
  pacientes: number;
  ingresos: number; // PEN, entero
  adherencia: number | null; // 0-100
  sparkline: number[]; // tendencia semanal de adherencia, antigua → reciente
  pacientesDelta?: string | null; // "+3 sem."
  ingresosDelta?: string | null; // "+12%"
  adherenciaDelta?: string | null; // "+4"
};

const money = (n: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    maximumFractionDigits: 0,
  }).format(n);

// Construye el path de la línea y del área a partir de la serie, normalizando
// al viewBox 160×56. Devuelve null si no hay puntos suficientes para una línea.
function sparkPaths(values: number[]): { line: string; area: string } | null {
  if (values.length < 2) return null;
  const w = 160;
  const h = 56;
  const padX = 4;
  const top = 8;
  const bottom = 48;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const stepX = (w - padX * 2) / (values.length - 1);
  const pts = values.map((v, i) => {
    const x = padX + i * stepX;
    const y = bottom - ((v - min) / span) * (bottom - top);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`)
    .join(" ");
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const area = `${line} L${last[0]},${h} L${first[0]},${h} Z`;
  return { line, area };
}

function KpiCard({
  label,
  value,
  delta,
  index,
}: {
  label: string;
  value: number;
  delta?: string | null;
  index: number;
}) {
  const animated = useCountUp(value);
  return (
    <div
      className="kc-enter-item kc-card-lift rounded-card border border-border bg-surface px-6 py-5"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
        {label}
      </p>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="font-display text-[40px] font-extrabold leading-[0.85] text-ink">
          {animated.toLocaleString("es-PE")}
        </span>
        {delta ? <DeltaIndicator delta={delta} /> : null}
      </div>
    </div>
  );
}

export function CockpitKpis({
  pacientes,
  ingresos,
  adherencia,
  sparkline,
  pacientesDelta,
  ingresosDelta,
  adherenciaDelta,
}: Props) {
  const ingresosAnim = useCountUp(ingresos);
  const adherAnim = useCountUp(adherencia ?? 0);
  const paths = adherencia != null ? sparkPaths(sparkline) : null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr]">
      <KpiCard
        label="Pacientes activos"
        value={pacientes}
        delta={pacientesDelta}
        index={0}
      />

      <div
        className="kc-enter-item kc-card-lift rounded-card border border-border bg-surface px-6 py-5"
        style={{ "--kc-i": 1 } as React.CSSProperties}
      >
        <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
          Ingresos del mes
        </p>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="font-display text-[40px] font-extrabold leading-[0.85] text-ink">
            {money(ingresosAnim)}
          </span>
          {ingresosDelta ? <DeltaIndicator delta={ingresosDelta} /> : null}
        </div>
      </div>

      {/* Momento oscuro · adherencia con sparkline que se dibuja */}
      <div
        className="kc-enter-item kc-card-lift flex items-center gap-5 rounded-card px-6 py-5"
        style={
          {
            "--kc-i": 2,
            background: "#14120e",
          } as React.CSSProperties
        }
      >
        <div>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6b6358]">
            Adherencia media
          </p>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-display text-[40px] font-extrabold leading-[0.85] text-[#efe9dc]">
              {adherencia != null ? adherAnim : "—"}
              {adherencia != null ? (
                <span className="text-[18px] text-[#6b6358]">%</span>
              ) : null}
            </span>
            {adherencia != null && adherenciaDelta ? (
              <span className="font-mono text-[11px] text-[#4fb58c]">
                {adherenciaDelta}
              </span>
            ) : null}
          </div>
        </div>
        {paths ? (
          <svg
            viewBox="0 0 160 56"
            preserveAspectRatio="none"
            className="block h-14 flex-1"
            aria-hidden="true"
          >
            <path d={paths.area} fill="rgba(79,181,140,0.13)" />
            <path
              className="kc-draw"
              d={paths.line}
              fill="none"
              stroke="#4fb58c"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </div>
    </div>
  );
}
