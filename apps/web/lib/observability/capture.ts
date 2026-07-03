import * as Sentry from "@sentry/nextjs";

// Captura un error en Sentry si hay DSN; si no, cae a console.error.
// Para usar en catch de Server Actions críticas. No envía email/datos
// sensibles — solo userId, ruta y acción si se proveen.
export function captureError(
  error: unknown,
  context?: { userId?: string; route?: string; action?: string },
): void {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    Sentry.captureException(error, {
      tags: { route: context?.route, action: context?.action },
      user: context?.userId ? { id: context.userId } : undefined,
    });
  } else {
    console.error("[error]", context ?? {}, error);
  }
}
