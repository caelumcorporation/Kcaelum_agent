import { ArrowDown, ArrowUp, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

export type FfqRow = {
  groupName: string;
  frequency: string | null;
  servingsPerUnit: number | null;
};

const FREQUENCY_LABEL: Record<string, string> = {
  diario: "Diario",
  semanal: "Semanal",
  quincenal: "Quincenal",
  mensual: "Mensual",
  rara_vez: "Rara vez",
  nunca: "Nunca",
};

// Peso ordinal de cada frecuencia (mayor = más consumo). Sirve para marcar
// grupos sobre/sub-consumidos relativo a la mediana del propio paciente.
const FREQUENCY_RANK: Record<string, number> = {
  diario: 5,
  semanal: 4,
  quincenal: 3,
  mensual: 2,
  rara_vez: 1,
  nunca: 0,
};

type Consumption = "over" | "under" | "normal" | "none";

// Clasifica cada grupo respecto a la mediana de frecuencias del paciente:
// netamente por encima → sobre-consumido; netamente por debajo → sub-consumido.
function classify(rows: FfqRow[]): Map<number, Consumption> {
  const out = new Map<number, Consumption>();
  const ranks = rows
    .map((r) => (r.frequency ? FREQUENCY_RANK[r.frequency] : undefined))
    .filter((n): n is number => typeof n === "number");

  if (ranks.length === 0) {
    rows.forEach((_, i) => out.set(i, "none"));
    return out;
  }

  const sorted = [...ranks].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
      : (sorted[mid] ?? 0);

  rows.forEach((r, i) => {
    if (!r.frequency || FREQUENCY_RANK[r.frequency] === undefined) {
      out.set(i, "none");
      return;
    }
    const rank = FREQUENCY_RANK[r.frequency] ?? 0;
    if (rank >= median + 1.5) out.set(i, "over");
    else if (rank <= median - 1.5) out.set(i, "under");
    else out.set(i, "normal");
  });
  return out;
}

export function FfqView({ rows }: { rows: FfqRow[] }) {
  const answered = rows.filter((r) => r.frequency);

  if (rows.length === 0 || answered.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="kc-eyebrow mb-2">Frecuencia de consumo (FFQ)</h2>
        <p className="text-sm text-ink-muted">
          El paciente aún no ha respondido el formulario de frecuencia de
          consumo. Aparecerá aquí cuando complete ese paso de su cuestionario.
        </p>
      </div>
    );
  }

  const consumption = classify(rows);

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="kc-eyebrow">Frecuencia de consumo (FFQ)</h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
          {answered.length} de {rows.length} grupos
        </span>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-soft text-left">
              <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                Grupo
              </th>
              <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                Frecuencia
              </th>
              <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                Porciones
              </th>
              <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                Consumo
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r, i) => {
              const c = consumption.get(i) ?? "none";
              return (
                <tr key={`${r.groupName}-${i}`}>
                  <td className="px-3 py-2.5 font-medium text-ink">
                    {r.groupName}
                  </td>
                  <td className="px-3 py-2.5 text-ink-muted">
                    {r.frequency
                      ? (FREQUENCY_LABEL[r.frequency] ?? r.frequency)
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px] text-ink-muted">
                    {r.servingsPerUnit != null
                      ? Number(r.servingsPerUnit)
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <ConsumptionBadge consumption={c} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 font-mono text-[10px] leading-relaxed text-ink-faint">
        El consumo se calcula relativo al patrón del propio paciente: los grupos
        muy por encima de su mediana se marcan como sobre-consumidos y los muy
        por debajo como sub-consumidos. Es un apoyo, no un diagnóstico.
      </p>
    </div>
  );
}

function ConsumptionBadge({ consumption }: { consumption: Consumption }) {
  if (consumption === "over") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        <ArrowUp className="size-3" /> Sobre-consumido
      </span>
    );
  }
  if (consumption === "under") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-accent-glow px-2 py-0.5 text-[11px] font-medium text-accent">
        <ArrowDown className="size-3" /> Sub-consumido
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-surface-soft px-2 py-0.5 text-[11px] text-ink-muted",
      )}
    >
      <Minus className="size-3" />
      {consumption === "none" ? "Sin dato" : "Normal"}
    </span>
  );
}
