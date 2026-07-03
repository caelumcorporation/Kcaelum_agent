"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

import { useHotkey, isEditableTarget } from "@/lib/hooks/use-hotkey";

// ── Atajos de teclado KCAELUM v8 ──
// Listener global de atajos + modal de ayuda (tecla "?"). Las secuencias estilo
// Gmail (G + letra, N + letra) usan un buffer corto. Los atajos del flujo de
// consulta NO se manejan aquí: los implementa el Lote 1 dentro del workspace.

const SEQUENCE_WINDOW_MS = 800;

// Secuencia "G + letra" → navegar. "N + letra" → crear.
const GO_TO: Record<string, string> = {
  p: "/dashboard/patients",
  f: "/dashboard/finances",
  a: "/dashboard/appointments",
  n: "/dashboard",
  s: "/dashboard/settings",
  l: "/dashboard/plans",
  o: "/dashboard/foods",
  r: "/dashboard/recipes",
  t: "/dashboard/templates",
  "1": "/dashboard/inbox",
};
const NEW: Record<string, string> = {
  p: "/dashboard/patients/new",
  c: "/dashboard/appointments",
};

type Row = { keys: string[]; label: string };
type Group = { title: string; rows: Row[] };

const GROUPS: Group[] = [
  {
    title: "Navegación",
    rows: [
      { keys: ["⌘", "K"], label: "Buscar globalmente" },
      { keys: ["G", "P"], label: "Ir a Pacientes" },
      { keys: ["G", "F"], label: "Ir a Finanzas" },
      { keys: ["G", "A"], label: "Ir a Agenda" },
      { keys: ["G", "N"], label: "Ir a Inicio" },
      { keys: ["G", "L"], label: "Ir a Planes" },
      { keys: ["G", "O"], label: "Ir a Alimentos" },
      { keys: ["G", "R"], label: "Ir a Recetas" },
      { keys: ["G", "T"], label: "Ir a Plantillas" },
      { keys: ["G", "1"], label: "Ir a Alertas" },
      { keys: ["G", "S"], label: "Ir a Configuración" },
    ],
  },
  {
    title: "Acciones",
    rows: [
      { keys: ["N", "P"], label: "Nuevo paciente" },
      { keys: ["N", "C"], label: "Nueva cita" },
    ],
  },
  {
    title: "Navegación interna",
    rows: [
      { keys: ["↑", "↓"], label: "Mover entre items" },
      { keys: ["⏎"], label: "Seleccionar" },
      { keys: ["Esc"], label: "Cerrar modal" },
    ],
  },
  {
    title: "Dentro de la consulta",
    rows: [
      { keys: ["⌘", "/"], label: "Disponibles dentro de la consulta" },
      { keys: ["⌘", "S"], label: "Guardar consulta" },
      { keys: ["⌘", "⏎"], label: "Avanzar / finalizar bloque" },
    ],
  },
];

export function KeyboardShortcuts() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const prefixRef = React.useRef<{ key: string; at: number } | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Abrir con "?" (Shift + /) y con evento desde el botón del sidebar.
  useHotkey("?", () => setOpen((o) => !o), { enabled: !open });
  React.useEffect(() => {
    const openModal = () => setOpen(true);
    window.addEventListener("kcaelum:open-shortcuts", openModal);
    return () =>
      window.removeEventListener("kcaelum:open-shortcuts", openModal);
  }, []);

  // Secuencias G+letra / N+letra. now() vía performance.now (sin Date para SSR).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (isEditableTarget(e.target)) return;
      const key = e.key.toLowerCase();
      const now = performance.now();
      const prefix = prefixRef.current;

      if (prefix && now - prefix.at <= SEQUENCE_WINDOW_MS) {
        prefixRef.current = null;
        const table = prefix.key === "g" ? GO_TO : NEW;
        const dest = table[key];
        if (dest) {
          e.preventDefault();
          router.push(dest);
        }
        return;
      }

      if (key === "g" || key === "n") {
        prefixRef.current = { key, at: now };
      } else {
        prefixRef.current = null;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  // Cerrar con Escape.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={() => setOpen(false)}
        className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px]"
        style={{ animation: "kc-up 0.18s ease both" }}
      />
      <div
        className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-[0_20px_60px_rgba(26,23,20,.28)]"
        style={{ animation: "kc-up 0.22s cubic-bezier(0.22,1,0.36,1) both" }}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
              Atajos
            </p>
            <h2
              id="shortcuts-title"
              className="mt-1 font-display-sans text-xl font-semibold text-ink"
            >
              Atajos de teclado
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="text-ink-faint transition-colors hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                {group.title}
              </p>
              <ul className="space-y-1.5">
                {group.rows.map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm text-ink-muted">{row.label}</span>
                    <span className="flex flex-none items-center gap-1">
                      {row.keys.map((k, i) => (
                        <kbd
                          key={i}
                          className="grid h-6 min-w-[1.5rem] place-items-center rounded-md border border-border bg-cream px-1.5 font-mono text-[11px] text-ink shadow-[0_1px_0_var(--border-strong)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-5 border-t border-border pt-4 font-mono text-[11px] text-ink-faint">
          Pulsa{" "}
          <kbd className="rounded border border-border bg-cream px-1 text-ink">
            ?
          </kbd>{" "}
          en cualquier momento para ver esta ayuda.
        </p>
      </div>
    </div>,
    document.body,
  );
}
