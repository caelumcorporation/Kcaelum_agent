"use client";

import * as React from "react";
import { X } from "lucide-react";

// ── Banner de error en desarrollo (estilo Sentry) ──
// Solo se renderiza cuando NODE_ENV === "development". En producción nunca
// aparece: el error se enviaría a Sentry en silencio. Escucha los eventos
// globales "error" y "unhandledrejection" y muestra el último capturado.

interface CapturedError {
  message: string;
  file: string | null;
  line: number | null;
}

function formatLocation(error: CapturedError): string | null {
  if (!error.file) return null;
  const file = error.file.split(/[\\/]/).pop() ?? error.file;
  return error.line != null ? `${file}:${error.line}` : file;
}

export function SentryDevBanner() {
  const [captured, setCaptured] = React.useState<CapturedError | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    // Guarda extra: no montamos los listeners fuera de desarrollo ni en SSR.
    if (process.env.NODE_ENV !== "development") return;
    if (typeof window === "undefined") return;

    const onError = (event: ErrorEvent) => {
      setDismissed(false);
      setCaptured({
        message: event.message || "Error desconocido",
        file: event.filename || null,
        line: typeof event.lineno === "number" ? event.lineno : null,
      });
    };

    const onRejection = (event: PromiseRejectionEvent) => {
      const reason: unknown = event.reason;
      const message =
        reason instanceof Error
          ? `${reason.name}: ${reason.message}`
          : typeof reason === "string"
            ? reason
            : "Promesa rechazada sin motivo";
      setDismissed(false);
      setCaptured({ message, file: null, line: null });
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  // Degrada a nada: sin error capturado, en producción, o tras cerrar.
  if (process.env.NODE_ENV !== "development") return null;
  if (!captured || dismissed) return null;

  const location = formatLocation(captured);

  return (
    <div
      role="alert"
      className="fixed inset-x-0 bottom-0 z-[110] flex items-center gap-[14px] bg-[#1A1714] px-[22px] py-[13px] text-[#EFE9DC]"
    >
      <span className="flex-none rounded-[4px] bg-[#B3261E] px-2 py-[3px] font-mono text-[9px] uppercase tracking-[.16em] text-white">
        DEV
      </span>
      <span className="flex-1 font-sans text-[13px]">
        Se capturó un error en esta sesión:{" "}
        <span className="font-mono text-[#F0A0A0]">{captured.message}</span>
        {location ? (
          <>
            {" "}
            en <span className="font-mono text-[rgba(239,233,220,.7)]">{location}</span>
          </>
        ) : null}
      </span>
      <a
        href="#"
        className="flex-none whitespace-nowrap font-sans text-[12.5px] font-medium text-[#7BC4A6] no-underline hover:underline"
      >
        Ver issue →
      </a>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Cerrar banner"
        className="flex-none text-[rgba(239,233,220,.5)] transition-colors hover:text-[#EFE9DC]"
      >
        <X className="h-[15px] w-[15px]" aria-hidden="true" />
      </button>
    </div>
  );
}
