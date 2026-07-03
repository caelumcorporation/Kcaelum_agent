"use client";

import { useEffect } from "react";

// Advierte al usuario antes de abandonar la página si hay cambios sin guardar.
// El navegador muestra su diálogo nativo de confirmación cuando hasChanges=true.
export function useUnsavedChanges(hasChanges: boolean) {
  useEffect(() => {
    if (!hasChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasChanges]);
}
