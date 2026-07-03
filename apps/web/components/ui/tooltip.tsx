"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

// ── Tooltip KCAELUM v8 ──
// Headless (sin dependencias): envuelve un trigger y muestra una burbuja al
// hacer hover o foco, con delay de 500ms. Posición arriba por defecto y
// fallback abajo si no hay espacio. Estilo: fondo ink, texto cream, mono 11px.

const SHOW_DELAY_MS = 500;
const GAP = 8; // separación entre trigger y burbuja

type Side = "top" | "bottom";

interface TooltipProps {
  /** Texto a mostrar. Si está vacío, el tooltip no se renderiza. */
  content: React.ReactNode;
  children: React.ReactElement;
  /** Lado preferido; cae al opuesto si no entra en viewport. */
  side?: Side;
  className?: string;
}

export function Tooltip({
  content,
  children,
  side = "top",
  className,
}: TooltipProps) {
  const [open, setOpen] = React.useState(false);
  const [coords, setCoords] = React.useState<{
    left: number;
    top: number;
    side: Side;
  } | null>(null);
  const triggerRef = React.useRef<HTMLSpanElement>(null);
  const timerRef = React.useRef<number | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const clearTimer = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const computePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const wantsTop = side === "top";
    const spaceAbove = rect.top;
    // Si pide arriba pero no hay ~40px de aire, cae abajo (y viceversa).
    const resolved: Side =
      wantsTop && spaceAbove < 44
        ? "bottom"
        : !wantsTop && window.innerHeight - rect.bottom < 44
          ? "top"
          : side;
    const left = rect.left + rect.width / 2;
    const top = resolved === "top" ? rect.top - GAP : rect.bottom + GAP;
    setCoords({ left, top, side: resolved });
  }, [side]);

  const show = React.useCallback(() => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      computePosition();
      setOpen(true);
    }, SHOW_DELAY_MS);
  }, [clearTimer, computePosition]);

  const hide = React.useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  React.useEffect(() => clearTimer, [clearTimer]);

  if (!content) return children;

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {mounted && open && coords
        ? createPortal(
            <span
              role="tooltip"
              className={cn(
                "pointer-events-none fixed z-[120] -translate-x-1/2 whitespace-nowrap rounded-md bg-[#1A1714] px-[10px] py-[6px] font-mono text-[11px] leading-none text-[#F5EFE4] shadow-[0_6px_18px_rgba(26,23,20,.22)]",
                className,
              )}
              style={{
                left: coords.left,
                top: coords.top,
                transform:
                  coords.side === "top"
                    ? "translate(-50%, -100%)"
                    : "translate(-50%, 0)",
              }}
            >
              {content}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}
