// Inicialización de Sentry para el runtime de Node (Server Components, Server
// Actions, route handlers). Se importa desde instrumentation.ts.
// Si NEXT_PUBLIC_SENTRY_DSN no está seteada, NO inicializa (no rompe).
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    tracesSampleRate: 0.1,
    // No enviamos PII por defecto (sin email/datos sensibles).
    sendDefaultPii: false,
    environment: process.env.NODE_ENV,
  });
}
