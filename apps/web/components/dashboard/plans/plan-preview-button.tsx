"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Eye } from "lucide-react";

// El modal (con su fetch + render) solo se carga cuando el nutri abre la vista
// previa, no en el render inicial de la lista de planes.
const PlanPreviewModal = dynamic(() =>
  import("@/components/dashboard/plans/plan-preview-modal").then(
    (m) => m.PlanPreviewModal,
  ),
);

// Botón "ojo" reutilizable que abre el modal de vista previa de un plan. Se
// monta junto a cada card/fila de plan. Como controla su propio estado, se
// puede colocar como hermano de un <Link> sin anidar elementos interactivos.
export function PlanPreviewButton({
  planId,
  className,
  label = false,
}: {
  planId: string;
  className?: string;
  label?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Vista previa del plan"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={
          className ??
          "inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-foreground"
        }
      >
        <Eye className="size-4" aria-hidden="true" />
        {label ? "Vista previa" : null}
      </button>
      {open ? (
        <PlanPreviewModal planId={planId} open={open} onOpenChange={setOpen} />
      ) : null}
    </>
  );
}
