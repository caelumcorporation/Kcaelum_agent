"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type PatientTab = {
  key: string;
  label: string;
  count?: number;
  /** Tooltip explicativo cuando el contador está en 0 (G2). */
  zeroHint?: string;
  panel: ReactNode;
};

// Tabs horizontales de la ficha de paciente (KCAELUM v8): border-bottom accent
// en el activo. Los paneles se renderizan en el servidor y se muestran/ocultan
// en cliente.
export function PatientTabs({
  tabs,
  defaultKey,
}: {
  tabs: PatientTab[];
  defaultKey?: string;
}) {
  const [active, setActive] = useState<string>(
    defaultKey ?? tabs[0]?.key ?? "",
  );
  const activeTab = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div>
      {/* v3: sticky bajo el header global (h-16, 64px) + breadcrumb sticky (~40px). */}
      <div className="sticky top-[6.5rem] z-30 -mx-4 flex flex-wrap gap-1 border-b border-border bg-[color:var(--bg)] px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActive(t.key)}
            title={t.count === 0 && t.zeroHint ? t.zeroHint : undefined}
            className={cn(
              "relative -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              active === t.key
                ? "border-accent text-ink"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            {t.label}
            {typeof t.count === "number" ? (
              <span className="ml-1.5 font-mono text-[11px] text-ink-faint">
                {t.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="pt-6">{activeTab?.panel}</div>
    </div>
  );
}
