// Resumen del día del builder de intercambios: medidor de arco de adecuación
// (con banda de tolerancia ±10%) + barras de macros. Portado del mockup v6 al
// sistema de la app. Componente puro: recibe los totales del día y los targets.

import type { PlanTargetsV2 } from "./types";
import type { MacroCategory } from "./builder-intercambios";

// Tolerancia de adecuación (±10% respecto al target).
export const TOL = 0.1;

// Colores de identidad por categoría (chips/puntos). Paleta del mockup v6.
export const CATEGORY_COLORS: Record<MacroCategory, string> = {
  protein: "#A8443B",
  carb: "#C68B3C",
  fat: "#B9962E",
  fruit: "#7A4E86",
  vegetable: "#3F7A4E",
};

// Colores de adecuación: en meta / por debajo / por encima.
const ADQ = { ok: "#3F7A4E", low: "#C68B3C", high: "#A8443B" } as const;

export function adequacyColor(ratio: number): string {
  if (ratio >= 1 - TOL && ratio <= 1 + TOL) return ADQ.ok;
  return ratio < 1 - TOL ? ADQ.low : ADQ.high;
}

function fmt(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}

// ---- Geometría del arco (idéntica al mockup) --------------------------------
const GCX = 270;
const GCY = 600;
const GR = 540;
const GAL = 115.3;
const GAR = 64.7;

function gaugePoint(frac: number): { x: number; y: number } {
  const a = ((GAL - frac * (GAL - GAR)) * Math.PI) / 180;
  return { x: GCX + GR * Math.cos(a), y: GCY - GR * Math.sin(a) };
}

function arcPath(f0: number, f1: number): string {
  const p0 = gaugePoint(f0);
  const p1 = gaugePoint(f1);
  return `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${GR} ${GR} 0 0 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
}

function Gauge({ kcal, target }: { kcal: number; target: number }) {
  const ratio = target > 0 ? kcal / target : 0;
  const col = adequacyColor(ratio);
  const vmin = target * 0.75;
  const vmax = target * 1.25;
  const fr = (v: number) => clamp((v - vmin) / (vmax - vmin), 0, 1);
  const cur = fr(kcal);
  const loB = target * (1 - TOL);
  const hiB = target * (1 + TOL);
  const pL = gaugePoint(fr(loB));
  const pH = gaugePoint(fr(hiB));
  const pC = gaugePoint(cur);

  const tick = (p: { x: number; y: number }) => {
    const nx = (p.x - GCX) / GR;
    const ny = (p.y - GCY) / GR;
    return (
      <line
        x1={(p.x - 9 * nx).toFixed(1)}
        y1={(p.y - 9 * ny).toFixed(1)}
        x2={(p.x + 9 * nx).toFixed(1)}
        y2={(p.y + 9 * ny).toFixed(1)}
        stroke="#C9BFA8"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    );
  };

  return (
    <svg
      viewBox="0 0 540 166"
      role="img"
      aria-label={`Adecuación de energía ${Math.round(ratio * 100)}% de la meta`}
      className="mx-auto mt-1 block w-full max-w-[540px]"
    >
      <path
        d={arcPath(0, 1)}
        fill="none"
        stroke="#E5DECE"
        strokeWidth={11}
        strokeLinecap="round"
      />
      <path
        d={arcPath(0, cur)}
        fill="none"
        stroke={col}
        strokeWidth={11}
        strokeLinecap="round"
      />
      {tick(pL)}
      {tick(pH)}
      <circle
        cx={pC.x.toFixed(1)}
        cy={pC.y.toFixed(1)}
        r={8}
        fill={col}
        stroke="#FFFFFF"
        strokeWidth={3}
      />
      <text
        x={pL.x.toFixed(1)}
        y={(pL.y + 26).toFixed(1)}
        fill="#5C503F"
        fontFamily="var(--font-mono, monospace)"
        fontSize={13}
        textAnchor="middle"
      >
        {fmt(loB)}
      </text>
      <text
        x={pH.x.toFixed(1)}
        y={(pH.y + 26).toFixed(1)}
        fill="#5C503F"
        fontFamily="var(--font-mono, monospace)"
        fontSize={13}
        textAnchor="middle"
      >
        {fmt(hiB)}
      </text>
    </svg>
  );
}

function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number | null;
  color: string;
}) {
  const ratio = target && target > 0 ? value / target : 0;
  const barColor = target ? adequacyColor(ratio) : "#C9BFA8";
  const width = target && target > 0 ? clamp((value / target) * 100, 0, 100) : 0;
  return (
    <div>
      <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wide text-ink-muted">
        <i
          className="inline-block size-[9px] rounded-sm"
          style={{ background: color }}
          aria-hidden="true"
        />
        {label}
      </div>
      <div className="mt-1 font-display text-[23px] font-bold leading-none text-ink">
        {Math.round(value)}
        <span className="ml-1 text-sm font-medium text-ink-faint">
          / {target != null ? Math.round(target) : "—"} g
        </span>
      </div>
      <div
        className="mt-2 h-[7px] overflow-hidden rounded-full"
        style={{ background: "var(--bg-soft)" }}
      >
        <span
          className="block h-full rounded-full transition-[width] duration-300"
          style={{ width: `${width.toFixed(0)}%`, background: barColor }}
        />
      </div>
    </div>
  );
}

export function IntercambiosSummary({
  totals,
  targets,
}: {
  totals: { kcal: number; p: number; c: number; f: number };
  targets: PlanTargetsV2;
}) {
  const targetKcal = targets.kcal;
  const ratio = targetKcal && targetKcal > 0 ? totals.kcal / targetKcal : null;
  const col = ratio != null ? adequacyColor(ratio) : "var(--ink-faint, #7c7058)";
  const pct = ratio != null ? Math.round(ratio * 100) : null;
  const estado =
    ratio == null
      ? null
      : ratio >= 1 - TOL && ratio <= 1 + TOL
        ? "En meta"
        : ratio < 1 - TOL
          ? "Por debajo"
          : "Por encima";

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
        <span>
          Resumen del día
          {targetKcal ? ` · meta ${fmt(targetKcal)} kcal · ±10%` : ""}
        </span>
        {estado && (
          <span style={{ color: col }}>
            {estado} · {pct}%
          </span>
        )}
      </div>

      <div className="text-center">
        <div className="mt-2 font-display font-extrabold leading-none">
          <span className="text-[50px]" style={{ color: col }}>
            {fmt(totals.kcal)}
          </span>
          {targetKcal ? (
            <span className="text-[28px] text-ink-faint"> / {fmt(targetKcal)}</span>
          ) : null}
        </div>
        <div className="mt-1.5 font-mono text-[11px] uppercase tracking-wide text-ink-faint">
          kcal del plan
        </div>
        {targetKcal ? <Gauge kcal={totals.kcal} target={targetKcal} /> : null}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-5 border-t border-border pt-5">
        <MacroBar
          label="Proteína"
          value={totals.p}
          target={targets.protein_g}
          color={CATEGORY_COLORS.protein}
        />
        <MacroBar
          label="Carbos"
          value={totals.c}
          target={targets.carbs_g}
          color={CATEGORY_COLORS.carb}
        />
        <MacroBar
          label="Grasa"
          value={totals.f}
          target={targets.fat_g}
          color={CATEGORY_COLORS.fat}
        />
      </div>
    </div>
  );
}
