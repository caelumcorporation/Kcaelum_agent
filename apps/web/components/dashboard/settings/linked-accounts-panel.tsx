import { cookies } from "next/headers";
import { CalendarDays, CreditCard, Link2, Trash2, Video } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/server";

import { disconnectOAuth } from "@/app/(dashboard)/dashboard/settings/oauth-actions";
import { updateVideoApp } from "@/app/(dashboard)/dashboard/settings/branding-actions";

// ── LinkedAccountsPanel ─────────────────────────────────────────────────
// Server Component AUTOCONTENIDO para la pestaña "Apps vinculadas".
// Incluye el selector de app de video por defecto (existente) + las 3
// cards de cuentas OAuth reales (Google Calendar, Zoom, PayPal).
//
// Tolerante a migración 0055 no aplicada → muestra MigrationNote.

type Provider = "google" | "zoom" | "paypal";

type Connection = {
  provider: string;
  external_account_email: string | null;
  scopes: string[] | null;
};

const PROVIDER_META: Record<
  Provider,
  { label: string; description: string; icon: typeof Video }
> = {
  google: {
    label: "Google Calendar",
    description: "Crea eventos en tu calendario para las citas reservadas.",
    icon: CalendarDays,
  },
  zoom: {
    label: "Zoom",
    description: "Genera enlaces de reunión para tus consultas virtuales.",
    icon: Video,
  },
  paypal: {
    label: "PayPal",
    description: "Cobra consultas con enlaces de pago de PayPal.",
    icon: CreditCard,
  },
};

const PROVIDER_ORDER: Provider[] = ["google", "zoom", "paypal"];

export async function LinkedAccountsPanel({
  defaultVideoApp,
}: {
  defaultVideoApp: string;
}) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Tolerante: si la tabla no existe (migración 0055 pendiente) → nota.
  const { data, error } = await supabase
    .from("professional_oauth_connections")
    .select("provider, external_account_email, scopes")
    .eq("professional_id", user!.id);

  const migrationMissing = Boolean(error);
  const connections = new Map<string, Connection>();
  if (Array.isArray(data)) {
    for (const row of data as Connection[]) {
      connections.set(row.provider, row);
    }
  }

  return (
    <div className="space-y-8">
      {/* Selector de app de video por defecto (no requiere OAuth) */}
      <Panel
        eyebrow="Videollamadas"
        title="App de videollamada por defecto"
        sub="Se usará al crear consultas virtuales mientras no vincules una cuenta."
      >
        <form action={updateVideoApp} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="default_video_app">App de videollamada</Label>
            <Select
              id="default_video_app"
              name="default_video_app"
              defaultValue={defaultVideoApp}
              className="max-w-xs"
            >
              <option value="meet">Google Meet</option>
              <option value="zoom">Zoom</option>
              <option value="whereby">Whereby</option>
              <option value="jitsi">Jitsi</option>
            </Select>
          </div>
          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" variant="primary">
              Guardar
            </Button>
          </div>
        </form>
      </Panel>

      {/* Cards de cuentas OAuth */}
      <Panel
        eyebrow="Integraciones"
        title="Cuentas vinculadas"
        sub="Conecta Google, Zoom y PayPal para automatizar calendario, reuniones y cobros."
        index={1}
      >
        {migrationMissing ? (
          <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
            Las cuentas vinculadas estarán disponibles tras aplicar la migración
            (<code className="font-mono">0055</code>).
          </p>
        ) : (
          <ul className="space-y-3">
            {PROVIDER_ORDER.map((provider) => {
              const meta = PROVIDER_META[provider];
              const conn = connections.get(provider) ?? null;
              const Icon = meta.icon;
              return (
                <li
                  key={provider}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-ink"
                      aria-hidden="true"
                    >
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {meta.label}
                      </p>
                      {conn ? (
                        <>
                          <p className="text-xs text-accent">
                            Conectado
                            {conn.external_account_email
                              ? ` · ${conn.external_account_email}`
                              : ""}
                          </p>
                          {conn.scopes && conn.scopes.length > 0 ? (
                            <p className="mt-1 font-mono text-[11px] text-ink-faint">
                              {conn.scopes.join(" · ")}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <p className="text-xs text-ink-muted">
                          {meta.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {conn ? (
                      <form action={disconnectOAuth}>
                        <input type="hidden" name="provider" value={provider} />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="gap-1.5"
                        >
                          <Trash2 className="size-3.5" />
                          Desconectar
                        </Button>
                      </form>
                    ) : (
                      <a
                        href={`/api/auth/${provider}/connect`}
                        className={cn(
                          buttonVariants({ variant: "secondary", size: "sm" }),
                          "gap-1.5",
                        )}
                      >
                        <Link2 className="size-3.5" />
                        Vincular cuenta
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

// ── Panel local (mismo estilo que el page.tsx) ──────────────────────────
function Panel({
  eyebrow,
  title,
  sub,
  index = 0,
  children,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  index?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="kc-enter-item space-y-5 rounded-xl border border-border bg-card p-6"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      <header>
        <p className="kc-eyebrow mb-2">{eyebrow}</p>
        <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
          {title}
        </h2>
        {sub ? <p className="mt-1 text-sm text-ink-muted">{sub}</p> : null}
      </header>
      {children}
    </section>
  );
}
