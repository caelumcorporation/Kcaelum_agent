import Link from "next/link";
import { cookies } from "next/headers";
import { Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { PlanCreateModal } from "@/components/dashboard/plan-create-modal";
import { PlanPreviewButton } from "@/components/dashboard/plans/plan-preview-button";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export default async function PlansIndexPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: plans } = await supabase
    .from("meal_plans")
    .select(
      "id, patient_id, title, total_calories, target_carbs_g, target_protein_g, target_fat_g, format, start_date, active, generated_by_ai, created_at, patients(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  const { data: patientsRaw } = await supabase
    .from("patients")
    .select("id, full_name")
    .order("full_name");

  const patients = (patientsRaw ?? []).map((p) => ({
    id: p.id,
    name: p.full_name,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Planes"
        title="Planes"
        sub="Todos los planes alimenticios generados, ordenados del más reciente al más antiguo."
        actions={<PlanCreateModal patients={patients} />}
      />

      {(!plans || plans.length === 0) && (
        <EmptyState
          icon={Sparkles}
          title="Aún no hay planes"
          description="Crea uno desde la ficha de cualquier paciente o parte de una plantilla para no empezar de cero."
          cta={
            <Link
              href="/dashboard/templates"
              className={cn(buttonVariants({ variant: "secondary" }))}
            >
              Ver plantillas
            </Link>
          }
        />
      )}

      {plans && plans.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p, i) => {
            const patient = p.patients as { full_name?: string } | null;
            return (
              <div
                key={p.id}
                className="relative"
                style={{ "--kc-i": Math.min(i, 11) } as React.CSSProperties}
              >
                <div className="absolute right-3 top-3 z-10">
                  <PlanPreviewButton planId={p.id} />
                </div>
                <Link
                  href={`/dashboard/patients/${p.patient_id}/plans/${p.id}`}
                  className="kc-enter-item kc-card-lift flex flex-col rounded-xl border border-border bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-2 pr-10">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                      {patient?.full_name ?? "—"}
                    </span>
                    <Badge variant={p.active ? "accent" : "muted"} size="sm">
                      {p.active ? "Vigente" : "Anterior"}
                    </Badge>
                  </div>
                <div className="mt-2 flex items-center gap-2">
                  <h3 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
                    {p.title}
                  </h3>
                  {p.generated_by_ai && (
                    <Badge variant="accent" size="sm">
                      IA
                    </Badge>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">
                  {(p.total_calories ?? 0).toLocaleString("es-PE")} kcal ·{" "}
                  {formatPlanFormat(p.format)} · {formatDate(p.start_date)}
                </p>
                  <div className="mt-3 flex gap-1.5">
                    <MacroBox label="C" value={p.target_carbs_g} />
                    <MacroBox label="P" value={p.target_protein_g} />
                    <MacroBox label="G" value={p.target_fat_g} />
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MacroBox({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="flex-1 rounded-md bg-surface-soft p-1.5 text-center">
      <span className="block font-display text-sm font-extrabold leading-none text-ink">
        {value != null ? value : "—"}
      </span>
      <span className="mt-0.5 block font-mono text-[7px] uppercase text-ink-faint">
        {label}
      </span>
    </span>
  );
}

const PLAN_FORMAT_LABEL: Record<string, string> = {
  flexible: "flexible",
  strict: "por intercambios",
  intercambios: "intercambios",
  carb_cycling: "carb cycling",
  equivalencias: "equivalencias",
};

function formatPlanFormat(format: string | null): string {
  if (!format) return "flexible";
  return PLAN_FORMAT_LABEL[format] ?? format;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
