"use client";

import { useCallback, useRef, useState } from "react";

import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { cn } from "@/lib/utils";

type Props = {
  /** Persiste con debounce. Recibe el FormData del form, devuelve la marca. */
  autosaveAction: (formData: FormData) => Promise<{ savedAt: string }>;
  /** Acción de submit explícito (fallback sin JS). Opcional. */
  action?: (formData: FormData) => void | Promise<void>;
  debounceMs?: number;
  className?: string;
  /** Clase del contenedor del indicador (por defecto alineado a la derecha). */
  footerClassName?: string;
  children: React.ReactNode;
};

/**
 * Envoltorio cliente que dota de autoguardado a un form cuyos campos vienen
 * server-rendered como `children` (inputs con `name` + `defaultValue`). Serializa
 * el form en cada cambio y persiste con debounce, mostrando un `<AutosaveIndicator>`
 * al pie. Evita tener que extraer todo el markup de campos a un client component.
 */
export function AutosaveForm({
  autosaveAction,
  action,
  debounceMs = 800,
  className,
  footerClassName,
  children,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [snapshot, setSnapshot] = useState<Record<string, string>>({});

  const serialize = useCallback(() => {
    const el = formRef.current;
    if (!el) return;
    const fd = new FormData(el);
    const obj: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v !== "string") continue;
      // Concatena claves repetidas (chips/checkbox múltiples) para detectar
      // cualquier cambio, no solo el del último valor del grupo.
      obj[k] = obj[k] !== undefined ? `${obj[k]}${v}` : v;
    }
    setSnapshot(obj);
  }, []);

  const { state, lastSavedAt, flush } = useAutosave({
    value: snapshot,
    debounceMs,
    onSave: async () => {
      const el = formRef.current;
      if (!el) return;
      await autosaveAction(new FormData(el));
    },
  });

  return (
    <form
      ref={formRef}
      action={action}
      onChange={serialize}
      className={className}
    >
      {children}
      <div
        className={cn(
          "flex items-center justify-end pt-1",
          footerClassName,
        )}
      >
        <AutosaveIndicator
          state={state}
          lastSavedAt={lastSavedAt}
          onRetry={() => void flush()}
        />
      </div>
    </form>
  );
}
