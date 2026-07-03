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

import { ImportWizard } from "./wizard";
import type { PatientCurrent } from "./wizard-shared";

type Params = Promise<{ id: string }>;

export default async function ImportFromAlmendraFullPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Trae los valores actuales para el diff de datos personales / objetivos.
  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, gender, birth_date, civil_status, document_number, document_type, occupation, whatsapp_number, email, goal, target_weight_kg",
    )
    .eq("id", id)
    .maybeSingle();

  if (!patient) notFound();

  const current = patient as PatientCurrent & { id: string };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
        <PageHeader
          eyebrow="Importar de Almendra"
          title="Migrar paciente completo"
          sub={`Copia cada sección de Almendra y pégala aquí para migrar a ${current.full_name ?? "este paciente"}. Puedes saltar las secciones que no tengas.`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cómo funciona</CardTitle>
          <CardDescription>
            En Almendra, abre cada sección del paciente, selecciona todo
            (Ctrl+A), copia (Ctrl+C) y pégalo en el área correspondiente. Nada se
            guarda hasta que confirmas cada sección.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-1.5 text-sm text-ink-muted">
            <li>1. Abre la sección en Almendra y cópiala completa.</li>
            <li>2. Pégala en la sección equivalente y pulsa «Previsualizar».</li>
            <li>3. Revisa el detalle de parseo y confirma.</li>
            <li>4. Repite con las demás; salta las que no apliquen.</li>
          </ol>
        </CardContent>
      </Card>

      <ImportWizard patientId={id} current={current} />
    </div>
  );
}
