import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  transpilePackages: [
    "@plataforma-nutri/types",
    "@plataforma-nutri/agents",
    "@plataforma-nutri/integrations-daily-coach",
  ],
  // @react-pdf/renderer y sharp no son bundleables; corren como deps externas
  // en el server (sharp usa binarios nativos).
  serverExternalPackages: ["@react-pdf/renderer", "sharp"],
  // El límite por defecto de Server Actions en Next 15 es 1 MB: una foto de
  // celular (2-8 MB) lo excede y el framework rechaza la request ANTES de
  // ejecutar el action (Bug #19: "no se puede subir imagen"). Lo subimos como
  // red de seguridad; además la galería comprime en el cliente antes de enviar.
  experimental: {
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
  // Permite servir imágenes firmadas de Supabase Storage vía next/image.
  // Las signed URLs expiran, por eso en el cliente se usan con `unoptimized`.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
    ],
  },
};

// Wrappear con Sentry para inyectar el SDK en el bundle del cliente + subir
// source maps en build (requiere SENTRY_AUTH_TOKEN). Sin esto, el SDK no se
// carga en el navegador aunque exista `sentry.client.config.ts`.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
});
