import * as Sentry from "@sentry/nextjs";

// Next.js carga este archivo al arrancar el servidor. Cargamos el init de
// Sentry según el runtime. onRequestError captura errores 500 de Server
// Components / Server Actions / route handlers (sin datos sensibles).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
