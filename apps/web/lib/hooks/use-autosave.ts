"use client";

import { useEffect, useRef, useState } from "react";

import {
  AutosaveController,
  type AutosaveSnapshot,
  type AutosaveState,
} from "./autosave-core";

export type { AutosaveState };

export type UseAutosaveOptions<TValue> = {
  /** Valor actual del form (objeto, string, número, lo que sea). */
  value: TValue;
  /** Función que persiste. Recibe el value, devuelve promise. */
  onSave: (value: TValue) => Promise<void>;
  /** ms de debounce entre cambio y guardado. Default 800. */
  debounceMs?: number;
  /** Comparador para decidir si value cambió. Default JSON.stringify. */
  isEqual?: (a: TValue, b: TValue) => boolean;
  /** Si false, no guarda al desmontar. Default true. */
  flushOnUnmount?: boolean;
};

export type UseAutosaveResult = {
  state: AutosaveState;
  /** Marca de tiempo del último guardado exitoso. */
  lastSavedAt: Date | null;
  /** Fuerza save inmediato. Útil para "antes de cerrar". */
  flush: () => Promise<void>;
  /** Error del último save, si lo hubo. */
  error: Error | null;
};

/**
 * Autoguardado universal con debounce + indicador de estado.
 *
 * Persiste `value` cada `debounceMs` de inactividad llamando `onSave(value)`.
 * Expone `state` ("idle" | "dirty" | "saving" | "saved" | "error") para pintar
 * un `<AutosaveIndicator>`, y `flush()` para forzar el guardado antes de cerrar.
 *
 * La lógica vive en `AutosaveController` (sin React) para poder testearla; este
 * hook solo conecta el ciclo de vida de React.
 */
export function useAutosave<TValue>({
  value,
  onSave,
  debounceMs = 800,
  isEqual,
  flushOnUnmount = true,
}: UseAutosaveOptions<TValue>): UseAutosaveResult {
  const [snapshot, setSnapshot] = useState<AutosaveSnapshot>({
    state: "idle",
    lastSavedAt: null,
    error: null,
  });

  // Refs estables para callbacks que cambian de identidad entre renders.
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const controllerRef = useRef<AutosaveController<TValue> | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = new AutosaveController<TValue>(value, {
      onSave: (v) => onSaveRef.current(v),
      debounceMs,
      isEqual,
      onSnapshot: setSnapshot,
    });
  }

  const flushOnUnmountRef = useRef(flushOnUnmount);
  flushOnUnmountRef.current = flushOnUnmount;

  // Empuja cada cambio de value al controlador.
  useEffect(() => {
    controllerRef.current?.setValue(value);
  }, [value]);

  // Al desmontar: guarda lo pendiente (si flushOnUnmount) y limpia timers.
  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      if (!controller) return;
      if (flushOnUnmountRef.current) void controller.flush();
      controller.dispose();
    };
  }, []);

  const flush = useRef(() => controllerRef.current?.flush() ?? Promise.resolve())
    .current;

  return {
    state: snapshot.state,
    lastSavedAt: snapshot.lastSavedAt,
    error: snapshot.error,
    flush,
  };
}
