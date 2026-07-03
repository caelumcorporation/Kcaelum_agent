"use client";

import { Search } from "lucide-react";

/**
 * Campo "Buscar" de la topbar. Abre el CommandPalette ya montado en el layout
 * vía un CustomEvent (el palette escucha `open-command-palette`).
 */
export function SearchPill() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
      className="hidden h-9 w-60 items-center gap-2.5 rounded-xl border border-border bg-surface-soft px-3 text-ink-muted transition-colors duration-150 hover:border-[color:var(--border-strong)] hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:inline-flex lg:w-72"
      aria-label="Buscar pacientes, planes y más"
    >
      <Search className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
      <span className="flex-1 text-left text-[13px] text-ink-muted">
        Buscar pacientes, planes…
      </span>
    </button>
  );
}
