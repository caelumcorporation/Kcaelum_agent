import Link from "next/link";
import { cookies } from "next/headers";
import { AlertTriangle, Bell, CheckCheck, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { ALERT_TYPES } from "@/lib/alerts/types";

import { markAlertSeen, markAllAlertsSeen } from "./actions";

const ALERT_LABEL: Record<string, { label: string; tone: "danger" | "warn" }> = {
  alert_tca: { label: "TCA", tone: "danger" },
  alert_clinical: { label: "Clínica", tone: "warn" },
  alert_suplemento_prohibido: { label: "Suplemento", tone: "warn" },
  alert_plan_change_request: { label: "Cambio de plan", tone: "warn" },
};

type SearchParams = Promise<{ view?: string }>;

export default async function InboxPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { view } = await searchParams;
  const showSeen = view === "all";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let query = supabase
    .from("agent_actions")
    .select(
      "id, action_type, payload, created_at, seen_at, patient_id, patients(full_name)",
    )
    .in("action_type", ALERT_TYPES)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!showSeen) {
    query = query.is("seen_at", null);
  }

  const { data: alerts } = await query;

  const { count: pendingCount } = await supabase
    .from("agent_actions")
    .select("id", { count: "exact", head: true })
    .in("action_type", ALERT_TYPES)
    .is("seen_at", null);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Alertas"
        title="Bandeja de alertas"
        sub="Alertas que el Daily Coach genera para tu revisión."
        actions={
          <div className="flex items-center gap-3">
            <Link
              href={showSeen ? "/dashboard/inbox" : "/dashboard/inbox?view=all"}
              className="text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline"
            >
              {showSeen ? "Solo pendientes" : "Ver todas"}
            </Link>
            {(pendingCount ?? 0) > 0 && !showSeen && (
              <form action={markAllAlertsSeen}>
                <Button type="submit" variant="secondary" size="sm">
                  <CheckCheck aria-hidden="true" />
                  Marcar todas como vistas
                </Button>
              </form>
            )}
          </div>
        }
      />

      {(pendingCount ?? 0) > 0 && (
        <p className="-mt-2 text-sm text-ink-muted">
          <span className="font-medium text-ink">
            {pendingCount} pendiente{pendingCount === 1 ? "" : "s"}.
          </span>
        </p>
      )}

      {(!alerts || alerts.length === 0) && (
        <EmptyState
          icon={showSeen ? Bell : CheckCheck}
          title={
            showSeen
              ? "Sin alertas registradas"
              : "No hay alertas pendientes · todo bajo control"
          }
          description="Las alertas del Daily Coach (síntomas clínicos, sospecha TCA, suplementos prohibidos, pedidos de cambio de plan) aparecen aquí."
        />
      )}

      {alerts && alerts.length > 0 && (
        <ul className="space-y-3">
          {alerts.map((a) => {
            const meta = ALERT_LABEL[a.action_type] ?? {
              label: a.action_type,
              tone: "warn" as const,
            };
            const patientName =
              (a.patients as { full_name?: string } | null)?.full_name ?? "—";
            const payload = (a.payload ?? {}) as Record<string, unknown>;
            const message =
              typeof payload.message === "string" ? payload.message : null;
            const detail =
              typeof payload.symptom === "string"
                ? payload.symptom
                : typeof payload.supplement_name === "string"
                  ? payload.supplement_name
                  : typeof payload.request_summary === "string"
                    ? payload.request_summary
                    : null;
            const seen = a.seen_at != null;

            return (
              <li
                key={a.id}
                className={cn(
                  "rounded-lg border bg-surface p-4",
                  seen
                    ? "border-border opacity-70"
                    : meta.tone === "danger"
                      ? "border-destructive/40"
                      : "border-accent/40",
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "inline-flex size-8 shrink-0 items-center justify-center rounded-md",
                      meta.tone === "danger"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-accent-glow text-accent",
                    )}
                  >
                    {meta.tone === "danger" ? (
                      <ShieldAlert className="size-4" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="size-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-semibold text-ink">
                        {meta.label}
                        {detail && (
                          <span className="ml-2 font-normal text-ink-muted">
                            · {detail}
                          </span>
                        )}
                      </p>
                      <span className="font-mono text-xs text-ink-faint">
                        {formatDateTime(a.created_at)}
                      </span>
                    </div>
                    {message && (
                      <p className="mt-1 text-sm leading-relaxed text-ink">
                        {message}
                      </p>
                    )}
                    <div className="mt-2 flex items-baseline justify-between gap-3">
                      <Link
                        href={`/dashboard/patients/${a.patient_id}`}
                        className="text-xs font-medium text-ink underline-offset-4 hover:underline"
                      >
                        Paciente: {patientName}
                      </Link>
                      {!seen && (
                        <form
                          action={async () => {
                            "use server";
                            await markAlertSeen(a.id);
                          }}
                          className="inline"
                        >
                          <Button type="submit" variant="ghost" size="sm">
                            Marcar visto
                          </Button>
                        </form>
                      )}
                      {seen && a.seen_at && (
                        <span className="font-mono text-xs text-ink-faint">
                          Visto {formatDateTime(a.seen_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
