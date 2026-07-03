"use client";

import Link from "next/link";
import { Upload } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Botón de acceso a la importación de mediciones desde Almendra. Está listo
// para insertarse en la página de mediciones del paciente; se mantiene como
// componente aparte para no tocar measurements/page.tsx mientras el Lote 1
// trabaja sobre ese archivo en otra rama.
export function ImportFromAlmendraButton({
  patientId,
}: {
  patientId: string;
}) {
  return (
    <Link
      href={`/dashboard/patients/${patientId}/measurements/import-from-almendra`}
      className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
    >
      <Upload className="size-4" aria-hidden="true" />
      Importar desde Almendra
    </Link>
  );
}
