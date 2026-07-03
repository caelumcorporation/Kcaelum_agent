"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Pause, Square } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  consultationLevel,
  formatElapsed,
  useElapsed,
  type ConsultationLevel,
} from "@/lib/consultation/use-elapsed";

export type ActiveConsultation = {
  id: string;
  patientId: string;
  patientName: string;
  startedAt: string;
};

type LevelStyle = {
  border: string;
  text: string;
  ring: string;
};

// Estilos del anillo por nivel de duración (verde/ámbar/rojo). El cálculo del
// nivel vive en lib/consultation/use-elapsed (compartido con el workspace).
const LEVEL_STYLE: Record<ConsultationLevel, LevelStyle> = {
  green: { border: "#1F4E3D", text: "#1A1714", ring: "kc-ring-g 2.2s ease-in-out infinite" },
  amber: { border: "var(--warn)", text: "var(--warn-ink)", ring: "kc-ring-y 2.2s ease-in-out infinite" },
  red: { border: "#B3261E", text: "#B3261E", ring: "kc-ring-r 1.8s ease-in-out infinite" },
};

function truncate(name: string, max: number): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export function ActiveConsultationBadge({
  consultation,
  collapsed = false,
  pauseAction,
  finalizeAction,
}: {
  consultation: ActiveConsultation;
  collapsed?: boolean;
  pauseAction: () => void;
  finalizeAction: () => void;
}) {
  const router = useRouter();
  const elapsed = useElapsed(consultation.startedAt);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Cerrar el popover al click fuera o ESC.
  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const level = LEVEL_STYLE[consultationLevel(elapsed)];
  const minutes = Math.floor(elapsed / 60);
  const href = `/dashboard/consultations/${consultation.id}`;
  const size = collapsed ? 44 : 56;
  const fontSize = collapsed ? 12 : elapsed >= 3600 ? 15 : 16;

  const goTo = () => {
    setMenuOpen(false);
    router.push(href);
  };

  // Click izquierdo en el cronómetro → abre/cierra el popover de acciones. El
  // círculo con el tiempo sigue visible siempre; solo aparece/desaparece el menú.
  const circle = (
    <div
      role="button"
      tabIndex={0}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      onClick={() => setMenuOpen((o) => !o)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setMenuOpen((o) => !o);
        }
      }}
      style={{
        width: size,
        height: size,
        animation: level.ring,
        borderColor: level.border,
      }}
      className="grid cursor-pointer place-items-center rounded-full border-2 bg-white"
    >
      <span
        className="font-display"
        style={{ fontWeight: 700, fontSize, color: level.text, letterSpacing: "-0.01em" }}
      >
        {formatElapsed(elapsed)}
      </span>
    </div>
  );

  return (
    <div ref={rootRef} className="relative">
      {collapsed ? (
        <div className="group relative flex justify-center py-1">
          {circle}
          {/* Tooltip al hover (sidebar colapsado) */}
          <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-3 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-2 font-mono text-[10px] leading-relaxed text-cream opacity-0 shadow-xl transition-opacity duration-150 group-hover:translate-y-0 group-hover:opacity-100">
            Consulta con {consultation.patientName} — {minutes} min
            <br />
            <span className="text-accent-bright">click para opciones</span>
          </div>
        </div>
      ) : (
        <div className="group relative flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface-soft px-2 py-4">
          {/* Tooltip al hover */}
          <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-3 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-2 font-mono text-[10px] leading-relaxed text-cream opacity-0 shadow-xl transition-opacity duration-150 group-hover:translate-y-0 group-hover:opacity-100">
            Consulta con {consultation.patientName} — {minutes} min
            <br />
            <span className="text-accent-bright">click para opciones</span>
          </div>
          {circle}
          <span className="font-mono text-[10px] text-ink-muted">
            {truncate(consultation.patientName, 12)}
          </span>
        </div>
      )}

      {/* Popover de acciones (se abre con click izquierdo en el cronómetro) */}
      {menuOpen ? (
        <div
          className={cn(
            "absolute z-50 w-52 overflow-hidden rounded-xl border border-border bg-surface shadow-[0_12px_28px_-12px_rgba(26,23,20,0.35)]",
            collapsed ? "bottom-0 left-full ml-2" : "bottom-full left-1/2 mb-2 -translate-x-1/2",
          )}
        >
          <div className="border-b border-border/60 px-3.5 py-2.5">
            <div className="text-[12.5px] font-semibold text-ink">
              {consultation.patientName}
            </div>
            <div className="font-mono text-[9.5px] text-ink-faint">
              en curso · {formatElapsed(elapsed)}
            </div>
          </div>
          <button
            type="button"
            onClick={goTo}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[12.5px] text-ink hover:bg-surface-soft"
          >
            <ChevronRight className="size-3.5 text-accent" aria-hidden="true" />
            Ir a la consulta
          </button>
          <form action={pauseAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[12.5px] text-ink-muted hover:bg-surface-soft"
            >
              <Pause className="size-3.5" aria-hidden="true" />
              Pausar consulta
            </button>
          </form>
          <form action={finalizeAction} className="border-t border-border/60">
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[12.5px] text-destructive hover:bg-surface-soft"
            >
              <Square className="size-3.5" aria-hidden="true" />
              Finalizar
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
