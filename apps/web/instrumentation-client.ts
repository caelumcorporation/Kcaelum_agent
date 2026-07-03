// Next 15 carga este archivo en el navegador. Reexporta el init del cliente.
import "./sentry.client.config";

import * as Sentry from "@sentry/nextjs";

// Captura errores de navegación del App Router.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
