"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type SettingsTab = {
  key: string;
  label: string;
  panel: ReactNode;
};

// Tabs de Configuración (KCAELUM v8). A diferencia de los tabs de paciente,
// el tab activo vive en el query param `?tab=` para que los server actions
// puedan redirigir de vuelta al panel correcto tras guardar.
export function SettingsTabs({
  tabs,
  defaultKey,
}: {
  tabs: SettingsTab[];
  defaultKey?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const fallback = defaultKey ?? tabs[0]?.key ?? "";
  const fromUrl = searchParams.get("tab");
  const active = tabs.some((t) => t.key === fromUrl)
    ? (fromUrl as string)
    : fallback;
  const activeTab = tabs.find((t) => t.key === active) ?? tabs[0];

  const select = useCallback(
    (key: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", key);
      // Limpia los flags de feedback al cambiar de tab.
      params.delete("ok");
      params.delete("saved");
      params.delete("error");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => select(t.key)}
            className={cn(
              "relative -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              active === t.key
                ? "border-accent text-ink"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="pt-8">{activeTab?.panel}</div>
    </div>
  );
}
