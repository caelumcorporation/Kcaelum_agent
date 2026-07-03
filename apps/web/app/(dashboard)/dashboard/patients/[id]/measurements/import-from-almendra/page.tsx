import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

import { ImportForm } from "./import-form";

type Params = Promise<{ id: string }>;

export default async function ImportFromAlmendraPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("id", id)
    .maybeSingle();

  if (!patient) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}/measurements`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a mediciones
        </Link>
        <PageHeader
          eyebrow="Importar"
          title="Importar mediciones desde Almendra"
          sub={`Migra el histórico de mediciones de ${patient.full_name} pegando la tabla copiada desde Almendra.`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cómo copiar la tabla desde Almendra</CardTitle>
          <CardDescription>
            Almendra no exporta a archivo, pero puedes copiar la tabla
            directamente desde la ficha del paciente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 text-sm text-ink-muted">
            <li className="flex gap-2">
              <span className="font-mono text-xs text-accent">1.</span>
              <span>
                Abre tu paciente en Almendra → ficha completa → baja hasta la
                tabla de mediciones.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-xs text-accent">2.</span>
              <span>
                Haz click en cualquier celda de la tabla, luego{" "}
                <kbd className="rounded border border-border bg-surface-soft px-1.5 py-0.5 font-mono text-xs">
                  Ctrl+A
                </kbd>{" "}
                para seleccionar toda la tabla, luego{" "}
                <kbd className="rounded border border-border bg-surface-soft px-1.5 py-0.5 font-mono text-xs">
                  Ctrl+C
                </kbd>
                .
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-mono text-xs text-accent">3.</span>
              <span>
                Pega abajo con{" "}
                <kbd className="rounded border border-border bg-surface-soft px-1.5 py-0.5 font-mono text-xs">
                  Ctrl+V
                </kbd>{" "}
                y haz click en <strong className="text-ink">Previsualizar</strong>
                . Verás qué se va a importar antes de confirmar.
              </span>
            </li>
          </ol>
        </CardContent>
      </Card>

      <ImportForm patientId={id} patientName={patient.full_name} />
    </div>
  );
}
