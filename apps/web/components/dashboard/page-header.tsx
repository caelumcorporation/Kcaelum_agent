import type { ReactNode } from "react";

// Header estándar de página del dashboard (sistema KCAELUM v8):
// eyebrow mono uppercase + h1 Inter Tight 600 + sub opcional + slot de acciones.
export function PageHeader({
  eyebrow,
  title,
  sub,
  actions,
}: {
  eyebrow?: string;
  title: string;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="kc-eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
          {title}
        </h1>
        {sub ? <p className="mt-2 text-sm text-ink-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
