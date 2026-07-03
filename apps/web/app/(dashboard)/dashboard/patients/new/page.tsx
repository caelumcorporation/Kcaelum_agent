import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PatientCreateForm } from "@/components/dashboard/patient-create-form";
import { PageHeader } from "@/components/dashboard/page-header";

type SearchParams = Promise<{ error?: string }>;

export default async function NewPatientPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/patients"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a pacientes
        </Link>
        <PageHeader
          eyebrow="Nuevo paciente"
          title="Nuevo paciente"
          sub="Registra solo lo mínimo. Al crearlo, eliges cómo seguir: enviarle el cuestionario, programar consulta o completar su ficha."
        />
      </div>

      <PatientCreateForm serverError={error} />
    </div>
  );
}
