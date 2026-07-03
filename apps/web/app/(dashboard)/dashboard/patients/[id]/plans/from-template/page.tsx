import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, FileStack } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { createPlanFromTemplate } from "@/app/(dashboard)/dashboard/templates/actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string }>;

export default async function PlanFromTemplatePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("id", id)
    .maybeSingle();
  if (!patient) notFound();

  const { data: templates } = await supabase
    .from("plan_templates")
    .select("id, title, total_calories, format, times_used, created_at")
    .order("times_used", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="kc-enter-item" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <Link
          href={`/dashboard/patients/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
          Usar plantilla para {patient.full_name}
        </h1>
        <p className="mt-2 text-ink-muted">
          Elige una de tus plantillas y se va a aplicar como plan nuevo a este
          paciente, con la fecha de hoy.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {(!templates || templates.length === 0) && (
        <div className="kc-enter-item rounded-lg border border-dashed border-border bg-surface-soft p-12 text-center" style={{ "--kc-i": 1 } as React.CSSProperties}>
          <FileStack
            className="mx-auto size-8 text-ink-faint"
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-semibold text-ink">
            Aún no tienes plantillas
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Desde cualquier plan guardado, &quot;Guardar como plantilla&quot;
            te permite reutilizarlo.
          </p>
        </div>
      )}

      {templates && templates.length > 0 && (
        <ul className="space-y-3">
          {templates.map((t, i) => (
            <li
              key={t.id}
              className="kc-enter-item kc-card-lift flex items-baseline justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              style={{ "--kc-i": i + 1 } as React.CSSProperties}
            >
              <div>
                <p className="font-display-sans font-medium text-ink">{t.title}</p>
                <p className="mt-0.5 font-mono text-xs text-ink-faint">
                  {t.total_calories ?? "—"} kcal · {t.format ?? "flexible"}{" "}
                  {(t.times_used ?? 0) > 0 && `· usada ${t.times_used}×`}
                </p>
              </div>
              <form
                action={async () => {
                  "use server";
                  await createPlanFromTemplate(id, t.id);
                }}
              >
                <Button type="submit" size="sm">
                  Aplicar
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
