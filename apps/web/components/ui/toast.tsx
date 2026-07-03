"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  XCircle,
  Info,
  AlertTriangle,
  X,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

// ── Sistema de toasts KCAELUM v8 ──
// 4 variantes con borde izquierdo coloreado, ícono circular, título display-sans
// y subtítulo en body. Contenedor flotante en la esquina inferior derecha con
// auto-dismiss y cierre manual.

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastOptions {
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastItem extends ToastOptions {
  id: number;
}

/** Atajo por variante: title obligatorio, description opcional. */
type ToastShortcut = (title: string, description?: string) => void;

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
  success: ToastShortcut;
  error: ToastShortcut;
  info: ToastShortcut;
  warning: ToastShortcut;
}

// Estética por variante: borde izquierdo, color del ícono y fondo del círculo.
const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; iconColor: string; iconBg: string; icon: LucideIcon }
> = {
  success: {
    border: "#1F4E3D",
    iconColor: "#1F4E3D",
    iconBg: "rgba(31,78,61,.1)",
    icon: CheckCircle2,
  },
  error: {
    border: "#B3261E",
    iconColor: "#B3261E",
    iconBg: "rgba(179,38,30,.1)",
    icon: XCircle,
  },
  info: {
    border: "#5C6BC0",
    iconColor: "#5C6BC0",
    iconBg: "rgba(92,107,192,.12)",
    icon: Info,
  },
  warning: {
    border: "var(--warn)",
    iconColor: "var(--warn)",
    iconBg: "var(--warn-tint)",
    icon: AlertTriangle,
  },
};

const AUTO_DISMISS_MS = 5000;

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast debe usarse dentro de <ToastProvider>.");
  }
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const idRef = React.useRef(0);

  const dismiss = React.useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback((options: ToastOptions) => {
    idRef.current += 1;
    const id = idRef.current;
    setToasts((prev) => [...prev, { ...options, id }]);
  }, []);

  // Atajos por variante para call sites: toast.success("Guardado").
  const value = React.useMemo<ToastContextValue>(
    () => ({
      toast,
      success: (title, description) =>
        toast({ variant: "success", title, description }),
      error: (title, description) =>
        toast({ variant: "error", title, description }),
      info: (title, description) =>
        toast({ variant: "info", title, description }),
      warning: (title, description) =>
        toast({ variant: "warning", title, description }),
    }),
    [toast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  const [mounted, setMounted] = React.useState(false);

  // El portal solo existe en el cliente: evitamos tocar document en SSR.
  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(320px,calc(100vw-2.5rem))] flex-col gap-[10px]"
      role="region"
      aria-label="Notificaciones"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body,
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const styles = VARIANT_STYLES[toast.variant];
  const Icon = styles.icon;

  // Auto-dismiss tras ~5s. El timer se limpia si el toast se desmonta antes.
  React.useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      role="status"
      className="pointer-events-auto flex items-start gap-3 rounded-[10px] border border-[#E5DECE] bg-white px-4 py-[14px] shadow-[0_8px_24px_rgba(26,23,20,.14)]"
      style={{
        borderLeft: `4px solid ${styles.border}`,
        // Entrada suave reutilizando el keyframe global kc-up (globals.css).
        animation: "kc-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both",
      }}
    >
      <span
        className="grid h-6 w-6 flex-none place-items-center rounded-full"
        style={{ background: styles.iconBg, color: styles.iconColor }}
      >
        <Icon className="h-[15px] w-[15px]" aria-hidden="true" />
      </span>
      <div className="flex-1">
        <div className="font-display-sans text-sm font-semibold text-[#1A1714]">
          {toast.title}
        </div>
        {toast.description ? (
          <div className="mt-0.5 font-sans text-[12.5px] text-[#5C503F]">
            {toast.description}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Cerrar notificación"
        className={cn(
          "flex-none text-[#9A8F76] transition-colors hover:text-[#1A1714]",
        )}
      >
        <X className="h-[15px] w-[15px]" aria-hidden="true" />
      </button>
    </div>
  );
}
