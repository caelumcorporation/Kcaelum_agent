import Link from "next/link";

import { cn } from "@/lib/utils";

// Grid de antropometría del Resumen (mockup `ficha`): mini-cards PESO / ALTURA /
// CINTURA / CADERA / ICC / ICT / BRAZO / %GRASA, calculadas desde la última
// medición. Los índices (ICC=cintura/cadera, ICT=cintura/altura) se derivan.

type Props = {
  patientId: string;
  measuredAt: string | null;
  weightKg: number | null;
  heightCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  bodyFatPercent: number | null;
};

function Cell({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  const empty = value === "—";
  return (
    <div className="rounded-xl border border-border bg-surface-soft px-3 py-2.5">
      <div className="text-[11px] font-medium text-ink-muted">{label}</div>
      <div
        className={cn(
          "mt-1 font-display text-[20px] font-extrabold leading-none",
          empty ? "text-ink-faint/60" : "text-ink",
        )}
      >
        {value}
        {unit && !empty ? (
          <span className="ml-0.5 font-mono text-[9px] font-normal text-ink-muted">
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const fmt = (n: number | null, d = 0) => (n != null ? n.toFixed(d) : "—");

export function AntropometriaSnapshot({
  patientId,
  measuredAt,
  weightKg,
  heightCm,
  waistCm,
  hipCm,
  armCm,
  bodyFatPercent,
}: Props) {
  const icc = waistCm != null && hipCm != null && hipCm > 0 ? waistCm / hipCm : null;
  const ict =
    waistCm != null && heightCm != null && heightCm > 0
      ? waistCm / heightCm
      : null;

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
          Antropometría{measuredAt ? ` · ${measuredAt}` : ""}
        </h2>
        <Link
          href={`/dashboard/patients/${patientId}/measurements`}
          className="font-sans text-[12px] text-ink-muted transition-colors hover:text-ink"
        >
          Ver historial →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Cell label="Peso" value={fmt(weightKg, 1)} unit="kg" />
        <Cell label="Altura" value={fmt(heightCm)} unit="cm" />
        <Cell label="Cintura" value={fmt(waistCm)} unit="cm" />
        <Cell label="Cadera" value={fmt(hipCm)} unit="cm" />
        <Cell label="Cint/cadera" value={fmt(icc, 2)} />
        <Cell label="Cint/altura" value={fmt(ict, 2)} />
        <Cell label="Brazo flex." value={fmt(armCm)} unit="cm" />
        <Cell label="% grasa" value={fmt(bodyFatPercent, 1)} unit="%" />
      </div>
    </section>
  );
}
