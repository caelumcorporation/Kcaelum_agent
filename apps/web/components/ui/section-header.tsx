import { cn } from "@/lib/utils";

// Encabezado de sección unificado v8: eyebrow mono (opcional) + título display
// + regla horizontal que llena el ancho. Reemplaza los headers sueltos que
// usaban font-display-sans xl sin regla (consulta, plan-builder…).
export function SectionHeader({
  title,
  eyebrow,
  right,
  className,
}: {
  title: string;
  eyebrow?: string;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5", className)}>
      {eyebrow ? <p className="kc-eyebrow mb-1.5">{eyebrow}</p> : null}
      <div className="flex items-center gap-4">
        <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
          {title}
        </h2>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
    </div>
  );
}
