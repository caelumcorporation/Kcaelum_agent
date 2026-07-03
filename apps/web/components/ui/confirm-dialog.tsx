"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

// ── ConfirmDialog KCAELUM v8 ──
// API imperativa: `const confirm = useConfirm()` devuelve una función que abre
// un modal y resuelve a Promise<boolean>. Reemplaza window.confirm sin acoplar
// el markup a cada call site:
//
//   if (!(await confirm({ title: "¿Eliminar?", variant: "danger" }))) return;
//
// Variante "danger" → botón destructivo rojo. "warning" → botón primario.

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm debe usarse dentro de <ConfirmProvider>.");
  }
  return ctx;
}

interface PendingState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = React.useState<PendingState | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const confirm = React.useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...options, resolve });
    });
  }, []);

  const close = React.useCallback(
    (value: boolean) => {
      setPending((p) => {
        p?.resolve(value);
        return null;
      });
    },
    [],
  );

  // Cierre con Escape (cancela) mientras el diálogo está abierto.
  React.useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, close]);

  const isDanger = pending?.variant === "danger";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {mounted && pending
        ? createPortal(
            <div
              className="fixed inset-0 z-[110] flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
            >
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => close(false)}
                className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px]"
                style={{ animation: "kc-up 0.18s ease both" }}
              />
              <div
                className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-[0_20px_60px_rgba(26,23,20,.28)]"
                style={{
                  animation: "kc-up 0.22s cubic-bezier(0.22,1,0.36,1) both",
                }}
              >
                <div className="flex items-start gap-3">
                  {isDanger ? (
                    <span className="grid size-10 flex-none place-items-center rounded-full bg-destructive/10 text-destructive">
                      <AlertTriangle className="size-5" aria-hidden="true" />
                    </span>
                  ) : null}
                  <div className="flex-1">
                    <h2
                      id="confirm-title"
                      className="font-display-sans text-lg font-semibold text-ink"
                    >
                      {pending.title}
                    </h2>
                    {pending.description ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                        {pending.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => close(false)}
                    autoFocus
                  >
                    {pending.cancelLabel ?? "Cancelar"}
                  </Button>
                  <Button
                    variant={isDanger ? "destructive" : "primary"}
                    onClick={() => close(true)}
                  >
                    {pending.confirmLabel ?? "Confirmar"}
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </ConfirmContext.Provider>
  );
}
