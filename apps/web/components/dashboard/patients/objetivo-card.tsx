// Card "Objetivo" de la ficha (mockup `ficha`): objetivo del paciente +
// score de motivación 0–10 con barra de 10 segmentos. Si no hay score, muestra
// la card sin barra (no se inventa un valor).

export function ObjetivoCard({
  goalLabel,
  motivation,
}: {
  goalLabel: string;
  motivation: number | null;
}) {
  return (
    <div className="kc-card-lift rounded-2xl border border-border bg-surface p-5">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
        Objetivo
      </p>
      <p className="mt-2 font-display-sans text-[19px] font-semibold leading-tight text-ink">
        {goalLabel}
      </p>

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
            Motivación
          </span>
          <span className="font-display text-[18px] font-extrabold leading-none text-ink">
            {motivation != null ? `${motivation}/10` : "—"}
          </span>
        </div>
        <div className="mt-2 flex gap-1">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${
                motivation != null && i < motivation
                  ? "bg-accent"
                  : "bg-surface-soft"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
