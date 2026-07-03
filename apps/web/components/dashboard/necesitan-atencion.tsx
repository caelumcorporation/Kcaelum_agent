import Link from "next/link";
import { ChevronRight } from "lucide-react";

// Widget "Necesitan tu atención" del cockpit (mockup `dashboard`). Alertas
// priorizadas con dot de color por tipo (rojo adherencia con pulso · tan para
// plan que vence / cobro) y chevron. Botón "Ver todas las alertas".

export type AttentionItem = {
  id: string;
  href: string;
  title: string;
  detail: React.ReactNode;
  tone: "danger" | "warn";
};

export function NecesitanAtencion({
  items,
  total,
}: {
  items: AttentionItem[];
  total: number;
}) {
  return (
    <section className="flex flex-col rounded-card border border-border bg-surface p-6">
      <div className="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
        Necesitan tu atención
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-sm text-ink-muted">
          Todo en orden. Nadie con adherencia baja ni mediciones atrasadas.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((it) => (
            <Link
              key={it.id}
              href={it.href}
              className={`kc-card-lift flex items-start gap-3 rounded-panel border border-border px-3.5 py-3 hover:bg-surface-soft ${
                it.tone === "danger" ? "bg-destructive/[0.03]" : ""
              }`}
            >
              <span
                className={`mt-[5px] size-2 flex-none rounded-full ${
                  it.tone === "danger"
                    ? "kc-risk-pulse bg-destructive"
                    : "bg-warn"
                }`}
                aria-hidden="true"
              />
              <div className="flex-1">
                <div className="font-display-sans text-[14px] font-semibold text-ink">
                  {it.title}
                </div>
                <div className="mt-0.5 text-[12px] leading-[1.4] text-ink-muted">
                  {it.detail}
                </div>
              </div>
              <ChevronRight
                className="mt-0.5 size-4 flex-none text-ink-faint"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      )}

      {total > 0 ? (
        <Link
          href="/dashboard/inbox"
          className="mt-3.5 rounded-lg border border-border-strong bg-surface py-2.5 text-center font-sans text-[12.5px] font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
        >
          Ver todas las alertas
        </Link>
      ) : null}
    </section>
  );
}
