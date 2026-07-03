import type { Metadata } from "next";
import {
  Big_Shoulders,
  Inter_Tight,
  Geist,
  Geist_Mono,
} from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { SentryDevBanner } from "@/components/dev/sentry-dev-banner";

// Toda la app depende de la sesión Supabase (cookies). Evitamos que Next
// intente prerenderizar en build, lo cual revienta porque cookies() solo
// existe en request-time.
export const dynamic = "force-dynamic";

// ── Tipografía KCAELUM v8 ──
// Big Shoulders: headlines de impacto y números display.
// Inter Tight: subtítulos / títulos de sección.
// Geist: body. Geist Mono: data, eyebrows, tablas.
const bigShoulders = Big_Shoulders({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "700", "800", "900"],
  display: "swap",
});
const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-display-sans",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
  display: "swap",
  // Solo se usa en labels/eyebrows pequeños (no es LCP): no lo precargamos.
  preload: false,
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default:
      "KCAELUM NUTRITION — Tu consulta nutricional, amplificada",
    template: "%s · KCAELUM NUTRITION",
  },
  description:
    "SaaS para nutricionistas en Perú y LATAM: planes generados con IA en 30 segundos, atención por WhatsApp y cobros por Yape, Plin y Culqi.",
  applicationName: "KCAELUM NUTRITION",
  keywords: [
    "nutrición",
    "nutricionista",
    "Perú",
    "LATAM",
    "plan alimenticio",
    "WhatsApp",
    "Yape",
    "Culqi",
    "IA nutrición",
  ],
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: "KCAELUM NUTRITION",
    title: "KCAELUM NUTRITION — Tu consulta nutricional, amplificada",
    description:
      "Planes generados con IA, atención por WhatsApp y cobros locales. Hecho en Perú para nutricionistas de LATAM.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "KCAELUM NUTRITION",
    description:
      "Tu consultorio nutricional con un equipo de IA. WhatsApp + Yape + planes en 30 segundos.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${bigShoulders.variable} ${interTight.variable} ${geist.variable} ${geistMono.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ToastProvider>{children}</ToastProvider>
        <SentryDevBanner />
      </body>
    </html>
  );
}
