import { AlertTriangle } from "lucide-react";

import type { MissingMigration } from "@/lib/db/check-migrations";

export function MigrationBanner({ missing }: { missing: MissingMigration[] }) {
  if (missing.length === 0) return null;

  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3"
    >
      <AlertTriangle
        className="mt-0.5 size-4 shrink-0 text-amber-600"
        aria-hidden="true"
      />
      <div className="text-sm text-ink">
        <p className="font-medium">
          {missing.length === 1
            ? "Hay una migración pendiente."
            : `Hay ${missing.length} migraciones pendientes.`}{" "}
          Algunas funciones pueden no estar disponibles.
        </p>
        <p className="mt-1 font-mono text-[11px] text-ink-muted">
          {missing.map((m) => `${m.migration} · ${m.label}`).join("  ·  ")}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Aplícalas en Supabase → SQL Editor en orden correlativo.
        </p>
      </div>
    </div>
  );
}
