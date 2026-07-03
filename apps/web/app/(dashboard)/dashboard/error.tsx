"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

// Estado de error de las pantallas del dashboard (catálogo de estados del
// mockup). Boundary que captura errores de render/datos y ofrece reintentar.
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // El logging real (Sentry) se conecta en lib/observability.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <div className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </div>
      <p className="kc-eyebrow mb-2">Algo salió mal</p>
      <h2 className="font-display-sans text-xl font-semibold text-ink">
        No pudimos cargar esta pantalla
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
        Ocurrió un error al obtener tus datos. Puedes reintentar; si persiste,
        recarga la página.
      </p>
      <Button onClick={() => reset()} className="mt-6">
        Reintentar
      </Button>
    </div>
  );
}
