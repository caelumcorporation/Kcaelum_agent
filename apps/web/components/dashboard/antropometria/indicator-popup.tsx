"use client";

// Tooltip educativo de un indicador derivado: envuelve su label con un trigger
// (underline punteado + cursor-help) y abre una tarjeta flotante con la fórmula,
// las medidas base usadas, la referencia académica, el significado clínico y los
// rangos por sexo. Headless (sin dependencias): hover/foco en desktop y tap en
// mobile; cierra al hacer click fuera o con Escape. Posiciona con portal.

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import {
  BASE_VALUE_LABELS,
  getFormulaInfo,
} from "@/lib/anthropometry/formula-info";
import type { IndicatorKey } from "@/lib/anthropometry/indicator-meta";

const GAP = 8;

type Props = {
  indicatorKey: IndicatorKey;
  /** Sexo del paciente para mostrar el rango de referencia que aplica. */
  sex?: "M" | "F" | null;
  /** Valores base del row más reciente (peso, talla, % grasa…) para la mini-tabla. */
  baseValues?: Partial<Record<string, number | null>>;
  /** El label del indicador (lo que se subraya y dispara el popup). */
  children: React.ReactNode;
};

function fmtBase(key: string, v: number | null | undefined): string {
  if (v == null) return "—";
  const unit = key.endsWith("_kg")
    ? " kg"
    : key.endsWith("_cm")
      ? " cm"
      : key === "body_fat_percent"
        ? "%"
        : key === "age"
          ? " años"
          : "";
  return `${v}${unit}`;
}

export function IndicatorPopup({
  indicatorKey,
  sex,
  baseValues,
  children,
}: Props) {
  const info = getFormulaInfo(indicatorKey);
  const [open, setOpen] = React.useState(false);
  const [coords, setCoords] = React.useState<{ left: number; top: number } | null>(
    null,
  );
  const triggerRef = React.useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const place = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setCoords({ left: r.left, top: r.bottom + GAP });
  }, []);

  const show = React.useCallback(() => {
    place();
    setOpen(true);
  }, [place]);
  const hide = React.useCallback(() => setOpen(false), []);
  const toggle = React.useCallback(() => {
    if (open) {
      setOpen(false);
    } else {
      show();
    }
  }, [open, show]);

  // Cierre por click-fuera o Escape (sobre todo para el flujo tap en mobile).
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!triggerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Sin ficha: renderiza el label tal cual, sin afordancia de tooltip.
  if (!info) return <>{children}</>;

  const ranges = info.referenceRanges;
  const rangeForSex =
    ranges && sex ? (sex === "M" ? ranges.male : ranges.female) : null;

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        role="button"
        aria-label={`Detalle de ${info.label}`}
        className="cursor-help underline decoration-dotted decoration-ink-faint/60 underline-offset-2 outline-none focus-visible:decoration-accent"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        {children}
      </span>
      {mounted && open && coords
        ? createPortal(
            <div
              role="tooltip"
              className={cn(
                "fixed z-[120] w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-surface p-3.5 text-left shadow-[0_10px_30px_rgba(26,23,20,.18)]",
              )}
              style={{ left: coords.left, top: coords.top }}
              onMouseEnter={() => setOpen(true)}
              onMouseLeave={hide}
            >
              <h4 className="text-sm font-semibold text-ink">{info.label}</h4>

              <p className="mt-2 rounded-md bg-surface-soft px-2.5 py-1.5 font-mono text-[11px] leading-snug text-ink">
                {info.formula}
              </p>

              {info.requires.length > 0 && baseValues ? (
                <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                  {info.requires
                    .filter((k) => k in (baseValues ?? {}))
                    .map((k) => (
                      <div key={k} className="flex gap-1">
                        <dt className="text-ink-faint">
                          {BASE_VALUE_LABELS[k] ?? k}:
                        </dt>
                        <dd className="font-mono text-ink-muted">
                          {fmtBase(k, baseValues[k])}
                        </dd>
                      </div>
                    ))}
                </dl>
              ) : null}

              <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                {info.clinicalMeaning}
              </p>

              {rangeForSex ? (
                <p className="mt-2 border-t border-border pt-2 font-mono text-[10px] leading-snug text-ink-muted">
                  {rangeForSex}
                </p>
              ) : null}

              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                {info.reference}
              </p>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
