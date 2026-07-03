import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// ── EmptyState KCAELUM v8 ──
// Estado vacío amigable: icono grande en círculo cream, título display-sans,
// descripción en body y zona opcional de CTAs. Centrado vertical dentro de una
// card sutil con padding generoso.

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  /** Botones / enlaces de acción. Se centran bajo la descripción. */
  cta?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  cta,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-surface-soft px-6 py-14 text-center",
        className,
      )}
    >
      {Icon ? (
        <span className="grid size-14 place-items-center rounded-full bg-cream text-ink-faint ring-1 ring-border">
          <Icon className="size-6" aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="font-display-sans text-lg font-semibold text-ink">
        {title}
      </h3>
      {description ? (
        <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
          {description}
        </p>
      ) : null}
      {cta ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {cta}
        </div>
      ) : null}
    </div>
  );
}
