import Link from "next/link";
import { cookies } from "next/headers";
import { FileStack, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { TemplateCreateModal } from "@/components/dashboard/template-create-modal";
import { createClient } from "@/lib/supabase/server";

import { deleteTemplate } from "./actions";

type SearchParams = Promise<{ sort?: string }>;

const SORT_OPTIONS = {
  recent: { column: "created_at", ascending: false, label: "Más recientes" },
  oldest: { column: "created_at", ascending: true, label: "Más antiguas" },
  used: { column: "times_used", ascending: false, label: "Más usadas" },
  title: { column: "title", ascending: true, label: "Título (A–Z)" },
} as const;

type SortKey = keyof typeof SORT_OPTIONS;

function resolveSort(value: string | undefined): SortKey {
  if (value && value in SORT_OPTIONS) return value as SortKey;
  return "recent";
}

export default async function PlanTemplatesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { sort } = await searchParams;
  const sortKey = resolveSort(sort);
  const order = SORT_OPTIONS[sortKey];

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: templates } = await supabase
    .from("plan_templates")
    .select(
      "id, title, total_calories, format, times_used, is_public, created_at",
    )
    .order(order.column, { ascending: order.ascending });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Plantillas"
        title="Plantillas de plan"
        sub='Planes que guardaste como plantilla. Aplícalas a cualquier paciente desde su ficha (botón "Usar plantilla").'
        actions={
          <>
            {templates && templates.length > 0 ? (
              <div className="hidden items-center gap-1 rounded-lg border border-border bg-surface p-1 sm:flex">
                {(Object.keys(SORT_OPTIONS) as SortKey[]).map((key) => {
                  const active = key === sortKey;
                  return (
                    <Link
                      key={key}
                      href={
                        key === "recent"
                          ? "/dashboard/templates"
                          : `/dashboard/templates?sort=${key}`
                      }
                      className={
                        active
                          ? "rounded-md bg-accent-glow px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-accent"
                          : "rounded-md px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted hover:text-ink"
                      }
                    >
                      {SORT_OPTIONS[key].label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
            <TemplateCreateModal />
          </>
        }
      />

      {(!templates || templates.length === 0) && (
        <EmptyState
          icon={FileStack}
          title="Aún no tienes plantillas"
          description="Guarda cualquier plan como plantilla para reutilizarlo después. También puedes crear una desde cero con «+ Nueva plantilla»."
          cta={<TemplateCreateModal />}
        />
      )}

      {templates && templates.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t, i) => (
            <div
              key={t.id}
              className="kc-enter-item kc-card-lift flex flex-col rounded-xl border border-border bg-surface p-5"
              style={{ "--kc-i": Math.min(i, 11) } as React.CSSProperties}
            >
              <div className="flex items-start justify-between gap-2">
                <Badge variant="outline" size="sm">
                  {t.format ?? "flexible"}
                </Badge>
                <Badge variant={t.is_public ? "accent" : "muted"} size="sm">
                  {t.is_public ? "Público" : "Privado"}
                </Badge>
              </div>
              <span className="mt-2 block font-mono text-[10px] text-ink-faint">
                {t.times_used ?? 0}× usada
              </span>
              <h3 className="mt-3 font-display-sans text-lg font-semibold tracking-tight text-ink">
                {t.title}
              </h3>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-display text-2xl font-extrabold leading-none text-ink">
                  {t.total_calories != null
                    ? t.total_calories.toLocaleString("es-PE")
                    : "—"}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                  kcal
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <span className="font-mono text-[11px] text-ink-muted">
                  {formatDate(t.created_at)}
                </span>
                <form
                  action={async () => {
                    "use server";
                    await deleteTemplate(t.id);
                  }}
                  className="inline"
                >
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    aria-label="Eliminar plantilla"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-ink-muted">
        Para aplicar una plantilla a un paciente concreto, ve a su ficha desde{" "}
        <Link href="/dashboard/patients" className="underline">Pacientes</Link>.
      </p>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
