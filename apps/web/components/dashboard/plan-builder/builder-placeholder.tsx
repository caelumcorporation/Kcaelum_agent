// Panel placeholder reutilizable para los builders aún no implementados.
// Cada builder real (flexible / estricto / texto / ia) reemplaza su uso por la
// UI definitiva en su lote correspondiente.

import { Construction } from "lucide-react";

export function BuilderPlaceholder({
  title,
  description,
  lote,
}: {
  title: string;
  description: string;
  lote: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface p-8 text-center">
      <Construction
        className="mx-auto size-6 text-ink-faint"
        aria-hidden="true"
      />
      <h3 className="mt-3 text-base font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
        {description}
      </p>
      <p className="mt-3 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
        {lote}
      </p>
    </div>
  );
}
