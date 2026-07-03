"use client";

import Link from "next/link";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";

// Botón de acceso al wizard de importación completa desde Almendra.
// NO se inserta en ninguna página existente (bloqueadas por paralelismo de
// lotes): agrégalo manualmente al PageHeader del perfil del paciente cuando
// mergee el Lote 1.
export function ImportFromAlmendraFullButton({
  patientId,
}: {
  patientId: string;
}) {
  return (
    <Link href={`/dashboard/patients/${patientId}/import-from-almendra`}>
      <Button variant="outline" size="sm">
        <Download className="size-4" aria-hidden="true" />
        Importar de Almendra
      </Button>
    </Link>
  );
}
