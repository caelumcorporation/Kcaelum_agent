import Link from "next/link";
import dynamic from "next/dynamic";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Mail,
  MessageCircle,
  Plus,
  QrCode as QrCodeIcon,
} from "lucide-react";

import { CopyLinkButton } from "@/components/onboarding/copy-link-button";
// Lazy: qrcode.react solo se necesita cuando se muestra el QR del link.
const QrCode = dynamic(() =>
  import("@/components/onboarding/qr-code").then((m) => m.QrCode),
);
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

import { generateOnboardingLink } from "./actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string; created?: string }>;

type TemplateRow = {
  id: string;
  name: string;
  kind: string | null;
  sections: unknown;
  is_default: boolean | null;
};

type ResponseRow = {
  id: string;
  template_id: string | null;
  access_token: string;
  status: "sent" | "in_progress" | "completed" | "expired";
  steps_completed: number;
  total_steps: number;
  last_activity_at: string | null;
  sent_at: string;
};

const KIND_META: Record<string, string> = {
  first_consultation: "Primera consulta",
  follow_up: "Seguimiento",
  custom: "Personalizado",
};

function sectionCount(sections: unknown): number {
  return Array.isArray(sections) ? sections.length : 0;
}

function estimatedMinutes(sections: unknown): number {
  if (!Array.isArray(sections)) return 0;
  let total = 0;
  for (const s of sections) {
    if (
      typeof s === "object" &&
      s !== null &&
      "estimated_minutes" in s &&
      typeof (s as { estimated_minutes: unknown }).estimated_minutes === "number"
    ) {
      total += (s as { estimated_minutes: number }).estimated_minutes;
    }
  }
  return total;
}

function statusLabel(status: ResponseRow["status"]): string {
  switch (status) {
    case "sent":
      return "Enviado";
    case "in_progress":
      return "En progreso";
    case "completed":
      return "Completado";
    case "expired":
      return "Expirado";
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export default async function PatientOnboardingPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error: errorParam, created } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, whatsapp_number, email")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      full_name: string;
      whatsapp_number: string | null;
      email: string | null;
    }>();

  if (!patient) notFound();

  const { data: professional } = await supabase
    .from("professionals")
    .select("id, public_slug, full_name")
    .eq("id", user.id)
    .maybeSingle<{
      id: string;
      public_slug: string | null;
      full_name: string | null;
    }>();

  const { data: templatesData } = await supabase
    .from("questionnaire_templates")
    .select("id, name, kind, sections, is_default")
    .eq("professional_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  const templates = (templatesData ?? []) as TemplateRow[];

  // Última respuesta de onboarding del paciente (la más reciente).
  const { data: latestData } = await supabase
    .from("onboarding_responses")
    .select(
      "id, template_id, access_token, status, steps_completed, total_steps, last_activity_at, sent_at",
    )
    .eq("patient_id", id)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle<ResponseRow>();

  const latest = latestData ?? null;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const slugSegment = professional?.public_slug?.trim() || user.id;

  const link = latest
    ? `${appUrl}/p/${slugSegment}/onboarding/${latest.access_token}`
    : null;

  // Mensajes pre-armados para compartir.
  const shareText = `Hola ${patient.full_name.split(" ")[0] ?? ""}, antes de tu consulta completa este breve cuestionario cuando puedas: ${link ?? ""}`;
  const whatsappHref = link
    ? `https://wa.me/${(patient.whatsapp_number ?? "").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(shareText)}`
    : "#";
  const emailHref = link
    ? `mailto:${patient.email ?? ""}?subject=${encodeURIComponent("Cuestionario para tu consulta")}&body=${encodeURIComponent(shareText)}`
    : "#";
  // QR generado en cliente con qrcode.react (sin servicios externos).

  const progressPct =
    latest && latest.total_steps > 0
      ? Math.round((latest.steps_completed / latest.total_steps) * 100)
      : 0;

  const activeTemplateId = latest?.template_id ?? templates[0]?.id ?? null;

  return (
    <div className="space-y-8">
      <Link
        href={`/dashboard/patients/${id}`}
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" /> Volver a la ficha
      </Link>

      <PageHeader
        eyebrow="Onboarding"
        title={`Compartir cuestionario con ${patient.full_name}`}
        sub="El paciente recibe un link, llena los datos a su ritmo y todo queda listo para su consulta."
      />

      {errorParam ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {errorParam}
        </p>
      ) : null}
      {created ? (
        <p className="rounded-lg border border-accent/30 bg-accent-glow px-4 py-3 text-sm text-accent">
          Enlace generado. Cópialo o compártelo con el paciente.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* ── Columna principal: plantillas + generar ──────────────── */}
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="kc-eyebrow">Tipo de cuestionario</p>
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted transition-colors hover:text-accent"
              >
                <Plus className="size-3" /> Crear plantilla
              </Link>
            </div>

            {templates.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Aún no tienes plantillas de cuestionario. Créalas desde{" "}
                <Link
                  href="/dashboard/settings"
                  className="text-accent underline-offset-2 hover:underline"
                >
                  Ajustes
                </Link>
                .
              </p>
            ) : (
              <form action={generateOnboardingLink.bind(null, id)}>
                <fieldset className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {templates.map((t, i) => {
                    const checked = activeTemplateId
                      ? t.id === activeTemplateId
                      : i === 0;
                    const mins = estimatedMinutes(t.sections);
                    return (
                      <label
                        key={t.id}
                        className="group relative cursor-pointer rounded-[10px] border border-border bg-surface-soft p-4 transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-glow"
                      >
                        <input
                          type="radio"
                          name="template_id"
                          value={t.id}
                          defaultChecked={checked}
                          className="sr-only"
                        />
                        <span className="flex items-center justify-between">
                          <span className="font-sans text-[13px] font-semibold text-ink">
                            {t.name}
                          </span>
                          {t.is_default ? (
                            <Badge variant="muted" size="sm">
                              Default
                            </Badge>
                          ) : null}
                        </span>
                        <span className="mt-1.5 block font-mono text-[10px] leading-relaxed text-ink-faint">
                          {KIND_META[t.kind ?? ""] ?? "Cuestionario"} ·{" "}
                          {sectionCount(t.sections)} pasos
                          {mins ? ` · ~${mins} min` : ""}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>

                <div className="mt-5">
                  <Button type="submit">Generar enlace nuevo</Button>
                </div>
              </form>
            )}
          </section>

          {/* ── Link + share (solo si hay un link generado) ────────── */}
          {link ? (
            <section className="rounded-xl border border-border bg-surface p-6">
              <p className="kc-eyebrow mb-4">Enlace del paciente</p>
              <div className="flex items-center gap-3 rounded-[10px] border border-border bg-surface-soft px-4 py-3">
                <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-ink">
                  {link}
                </span>
                <CopyLinkButton value={link} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 rounded-[10px] border border-border bg-surface-soft px-2 py-3.5 transition-colors hover:border-accent"
                >
                  <MessageCircle className="size-4 text-ink-muted" />
                  <span className="font-sans text-[11px] font-medium text-ink">
                    WhatsApp
                  </span>
                </a>
                <a
                  href={emailHref}
                  className="flex flex-col items-center gap-1.5 rounded-[10px] border border-border bg-surface-soft px-2 py-3.5 transition-colors hover:border-accent"
                >
                  <Mail className="size-4 text-ink-muted" />
                  <span className="font-sans text-[11px] font-medium text-ink">
                    Email
                  </span>
                </a>
                <div className="flex flex-col items-center gap-1.5 rounded-[10px] border border-border bg-surface-soft px-2 py-3.5">
                  <QrCodeIcon className="size-4 text-ink-muted" />
                  <span className="font-sans text-[11px] font-medium text-ink">
                    QR
                  </span>
                </div>
              </div>

              {link ? (
                <div className="mt-5 flex justify-center">
                  <QrCode value={link} size={160} />
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* ── Columna lateral: estado ──────────────────────────────── */}
        <aside>
          {latest ? (
            <div className="rounded-xl border border-border bg-surface-soft p-6">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                Estado · enviado {formatDate(latest.sent_at)}
              </p>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="font-display text-[22px] font-extrabold leading-none tracking-tight text-ink">
                  {latest.steps_completed} de {latest.total_steps} pasos
                </h2>
                <Badge
                  variant={
                    latest.status === "completed"
                      ? "solid"
                      : latest.status === "in_progress"
                        ? "accent"
                        : "muted"
                  }
                  size="sm"
                >
                  {statusLabel(latest.status)}
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-ink-muted">
                Última actividad: {formatDate(latest.last_activity_at)}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[color:var(--border-strong)]">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface-soft p-6 text-center">
              <p className="kc-eyebrow mb-2">Sin enviar</p>
              <p className="text-sm text-ink-muted">
                Genera un enlace para que el paciente complete su cuestionario
                antes de la consulta.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
