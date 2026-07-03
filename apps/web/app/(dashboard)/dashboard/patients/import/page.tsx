import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { ImportWizard } from "@/components/dashboard/patients/import-wizard";

export const metadata = {
  title: "Importar pacientes · KCAELUM Nutrition",
};

export default function ImportPatientsPage() {
  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/patients"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a pacientes
      </Link>

      <PageHeader
        eyebrow="Importar"
        title="Importar pacientes"
        sub="Trae tus pacientes desde Almendra, Fitia, Nutrium o un CSV/Excel genérico. Mapea las columnas y confirma."
      />

      <ImportWizard />
    </div>
  );
}
