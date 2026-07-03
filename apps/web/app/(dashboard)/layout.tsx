import Link from "next/link";
import nextDynamic from "next/dynamic";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Fraunces, DM_Serif_Display } from "next/font/google";

import { signOut } from "@/app/(auth)/login/actions";
import {
  finalizeConsultation,
  pauseConsultation,
} from "@/app/(dashboard)/dashboard/consultations/actions";
import { completeProfessionalOnboarding } from "@/app/(dashboard)/onboarding-actions";
import { ActiveConsultationBanner } from "@/components/dashboard/active-consultation-banner";
import { MigrationBanner } from "@/components/dashboard/migration-banner";
import { QuickFab } from "@/components/dashboard/quick-fab";
import { SearchPill } from "@/components/dashboard/search-pill";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { KeyboardShortcuts } from "@/components/dashboard/keyboard-shortcuts";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";

// Lazy: cmdk (command palette) solo se necesita tras Cmd+K, y el welcome
// wizard solo en el primer onboarding. Se separan del JS inicial del dashboard.
const CommandPalette = nextDynamic(() =>
  import("@/components/dashboard/command-palette").then((m) => m.CommandPalette),
);
const WelcomeWizard = nextDynamic(() =>
  import("@/components/dashboard/welcome-wizard").then((m) => m.WelcomeWizard),
);
import { Button } from "@/components/ui/button";
import { ALERT_TYPES } from "@/lib/alerts/types";
import { accentStyle } from "@/lib/branding";
import { verifyRequiredColumns } from "@/lib/db/check-migrations";
import { getSetupStatus } from "@/lib/onboarding/professional-setup";
import { getProfessional } from "@/lib/queries/professional";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";

// El gating de migraciones (<MigrationBanner />) debe reflejar el estado real
// de Supabase en cada request, sin esperar a un redeploy. Forzamos render
// dinámico y desactivamos el cache de datos del segmento.
export const dynamic = "force-dynamic";
export const revalidate = 0;

// Fuentes display alternativas para personalización per-nutri (migración 0028).
// Big Shoulders ya es la global; estas dos cubren las otras opciones de
// `display_font` (editorial-new cae a fraunces como fallback serif).
// Fuentes display opcionales: solo se aplican si el nutri elige `display_font`
// = fraunces/editorial-new/dm-serif. Como son condicionales, no las
// precargamos (evita 2 preloads que la mayoría de cuentas no usa).
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["400", "600", "700", "900"],
  display: "swap",
  preload: false,
});
const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  variable: "--font-dm-serif",
  weight: ["400"],
  display: "swap",
  preload: false,
});

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Perfil + branding en una sola query cacheada por request (ver
  // lib/queries/professional). `branding` apunta al mismo objeto.
  const professional = await getProfessional(user.id);
  const branding = professional;

  const displayName =
    professional?.full_name ??
    (user.user_metadata?.full_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Tu cuenta";

  const initial = displayName.trim().charAt(0).toUpperCase() || "K";

  // Conteo de alertas no leídas para el badge del sidebar (tabla agent_actions,
  // generadas por el Daily Coach). Debe usar la MISMA condición que la vista
  // /dashboard/inbox (filtra por action_type IN ALERT_TYPES); si no, el badge
  // cuenta acciones que el inbox no lista y queda descuadrado (B4). Tolerante a
  // error si la tabla no existe aún.
  let alertCount = 0;
  const { count: alertCountRaw } = await supabase
    .from("agent_actions")
    .select("id", { count: "exact", head: true })
    .in("action_type", ALERT_TYPES)
    .is("seen_at", null);
  if (typeof alertCountRaw === "number") alertCount = alertCountRaw;

  const missingMigrations = await verifyRequiredColumns(supabase);
  const setupStatus = await getSetupStatus(supabase, user.id);
  const showWizard = setupStatus.onboardedAt === null;

  // Lista ligera de pacientes para el FAB de mensaje rápido.
  const { data: fabPatientsRaw } = await supabase
    .from("patients")
    .select("id, full_name, whatsapp_number, phone")
    .eq("active", true)
    .order("full_name", { ascending: true })
    .limit(500);
  const fabPatients = (fabPatientsRaw ?? []).map((p) => ({
    id: p.id,
    name: p.full_name,
    phone: p.whatsapp_number ?? p.phone ?? null,
  }));

  // Consulta activa (in_progress) del profesional → alimenta el badge flotante
  // del sidebar y el banner de "consulta abierta hace +2h".
  const { data: activeConsultationRaw } = await supabase
    .from("consultations")
    .select("id, patient_id, started_at, patients(full_name)")
    .eq("professional_id", user.id)
    .eq("status", "in_progress")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const activeConsultation =
    activeConsultationRaw && activeConsultationRaw.started_at
      ? {
          id: activeConsultationRaw.id as string,
          patientId: activeConsultationRaw.patient_id as string,
          patientName:
            (
              activeConsultationRaw.patients as {
                full_name?: string | null;
              } | null
            )?.full_name ?? "Paciente",
          startedAt: activeConsultationRaw.started_at as string,
        }
      : null;

  const pauseActiveConsultation = activeConsultation
    ? pauseConsultation.bind(
        null,
        activeConsultation.id,
        activeConsultation.patientId,
      )
    : undefined;
  const finalizeActiveConsultation = activeConsultation
    ? finalizeConsultation.bind(
        null,
        activeConsultation.id,
        activeConsultation.patientId,
      )
    : undefined;

  const isDark = branding?.app_theme === "dark";
  const wordmark = branding?.brand_name?.trim() || "Kcaelum";

  // Override de --font-display según display_font.
  const fontVarClass =
    branding?.display_font === "fraunces" ||
    branding?.display_font === "editorial-new"
      ? fraunces.variable
      : branding?.display_font === "dm-serif"
        ? dmSerif.variable
        : "";
  const fontStyle: Record<string, string> =
    branding?.display_font === "fraunces" ||
    branding?.display_font === "editorial-new"
      ? { "--font-display": "var(--font-fraunces)" }
      : branding?.display_font === "dm-serif"
        ? { "--font-display": "var(--font-dm-serif)" }
        : {};

  const wrapperStyle = {
    ...accentStyle(branding?.accent_color),
    ...fontStyle,
  } as React.CSSProperties;

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-cream",
        isDark && "dark",
        fontVarClass,
      )}
      style={wrapperStyle}
    >
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard"
            className="font-display text-2xl font-extrabold uppercase tracking-[-0.01em] text-ink"
          >
            {wordmark}
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <SearchPill />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-ink">{displayName}</p>
              {professional && (
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                  Plan {professional.subscription_plan} ·{" "}
                  {professional.subscription_status}
                </p>
              )}
            </div>
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent font-display text-base font-bold italic text-white">
              {initial}
            </span>
            <Link
              href="/dashboard/settings/security"
              className="hidden text-sm text-ink-muted transition-colors hover:text-ink sm:block"
            >
              Seguridad
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="secondary" size="sm">
                Cerrar sesión
              </Button>
            </form>
          </div>
        </div>
      </header>
      <div className="flex w-full flex-1">
        {/* Sidebar fijo, pegado al borde izquierdo del viewport (desktop).
            Sticky bajo el header (h-16); solo scrollea <main>. */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 overflow-y-auto border-r border-border bg-surface md:block">
          <SidebarNav
            alertCount={alertCount}
            activeConsultation={activeConsultation}
            pauseConsultationAction={pauseActiveConsultation}
            finalizeConsultationAction={finalizeActiveConsultation}
          />
        </aside>
        {/* Columna de contenido: el max-width se aplica solo aquí, no al shell. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="md:hidden">
            <div className="overflow-x-auto border-b border-border bg-surface">
              <SidebarNav alertCount={alertCount} />
            </div>
          </div>
          <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <MigrationBanner missing={missingMigrations} />
            {activeConsultation && finalizeActiveConsultation ? (
              <ActiveConsultationBanner
                consultation={{
                  id: activeConsultation.id,
                  patientName: activeConsultation.patientName,
                  startedAt: activeConsultation.startedAt,
                }}
                finalizeAction={finalizeActiveConsultation}
              />
            ) : null}
            <ConfirmProvider>{children}</ConfirmProvider>
          </main>
        </div>
      </div>
      <KeyboardShortcuts />
      {showWizard ? (
        <WelcomeWizard
          status={setupStatus}
          finish={completeProfessionalOnboarding}
        />
      ) : null}
      <QuickFab patients={fabPatients} />
      <CommandPalette />
    </div>
  );
}
