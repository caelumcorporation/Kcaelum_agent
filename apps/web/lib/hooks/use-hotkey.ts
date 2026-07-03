"use client";

import { useEffect, useRef } from "react";

// Detecta si el foco está en un campo editable: en ese caso los atajos de una
// sola tecla no deben dispararse (el usuario está escribiendo).
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Atajo de una sola tecla (sin modificadores). Ignora repeticiones por tecla
 * mantenida y eventos originados en campos editables.
 *
 *   useHotkey("?", () => setOpen(true));
 */
export function useHotkey(
  key: string,
  callback: () => void,
  options: { enabled?: boolean } = {},
): void {
  const { enabled = true } = options;
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      e.preventDefault();
      cbRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, enabled]);
}

export { isEditableTarget };
