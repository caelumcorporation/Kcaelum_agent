import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Widget "Mejores del mes": top 3 pacientes por adherencia del mes. Componente
// puro (Server-rendered) que recibe props ya calculadas en el page. Avatar con
// iniciales (sin imágenes) + barra de progreso del % de adherencia.

export type BestPatient = {
  id: string;
  name: string;
  adherence: number;
  spark?: number[];
};

// Deriva 1-2 iniciales del nombre completo (primera palabra + última si hay).
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]!.charAt(0);
  if (parts.length === 1) return first.toUpperCase();
  const last = parts[parts.length - 1]!.charAt(0);
  return `${first}${last}`.toUpperCase();
}

export function BestPatientsMonth({ patients }: { patients: BestPatient[] }) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Mejores del mes</CardTitle>
        <CardDescription>
          Tus pacientes con mayor adherencia este mes.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {patients.length === 0 ? (
          <p className="py-6 text-sm text-ink-muted">
            Aún sin actividad este mes.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {patients.map((p, i) => (
              <li key={p.id}>
                <Link
                  href={`/dashboard/patients/${p.id}`}
                  className="kc-card-lift flex items-center gap-3 rounded-panel border border-border px-3.5 py-3 hover:bg-surface-soft"
                >
                  <span
                    className="grid size-10 flex-none place-items-center rounded-xl bg-accent-glow font-display-sans text-[13px] font-semibold text-accent"
                    aria-hidden="true"
                  >
                    {initials(p.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-display-sans text-[14px] font-semibold text-ink">
                        {i + 1}. {p.name}
                      </span>
                      <span className="flex-none font-mono text-[12px] font-medium text-accent">
                        {p.adherence}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-soft">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${p.adherence}%` }}
                      />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
