"use client";

import { useCountUp } from "@/lib/motion/use-count-up";

// Resumen de adherencia (Adherencia) — sistema KCAELUM v8, handoff §06.
// Tres cifras en Big Shoulders con count-up (~1.2s). Cada tarjeta tiene su
// acento (riesgo/vigilar/al día) y entra con stagger + hover lift. Recibe los
// conteos ya calculados en el Server Component; no toca datos ni fetching.

type Props = {
  enRiesgo: number;
  aVigilar: number;
  alDia: number;
};

function SummaryCard({
  label,
  value,
  color,
  index,
}: {
  label: string;
  value: number;
  color: string;
  index: number;
}) {
  const animated = useCountUp(value);
  return (
    <div
      className="kc-enter-item kc-card-lift rounded-xl border border-border bg-surface px-5 py-4"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      <span
        className="font-display text-[34px] font-extrabold leading-[0.85]"
        style={{ color }}
      >
        {animated.toLocaleString("es-PE")}
      </span>
      <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
        {label}
      </p>
    </div>
  );
}

export function AdherenceSummary({ enRiesgo, aVigilar, alDia }: Props) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <SummaryCard label="En riesgo" value={enRiesgo} color="#B3261E" index={0} />
      <SummaryCard label="A vigilar" value={aVigilar} color="var(--warn)" index={1} />
      <SummaryCard label="Al día" value={alDia} color="var(--accent)" index={2} />
    </div>
  );
}
