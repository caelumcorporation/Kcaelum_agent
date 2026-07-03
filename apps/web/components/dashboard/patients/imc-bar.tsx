// Barra de IMC con clasificación (mockup `ficha` · antropometría). Regla real
// 15–40: las zonas (Bajo / Normal / Sobrepeso / Obesidad) ocupan un ancho
// proporcional a su rango y el marcador cae en la zona correcta. Grilla de
// referencia con los cortes OMS (18.5 / 25 / 30 / 35) para ubicar el valor en el
// espacio. Colores intensos para lectura rápida del estado.

const SCALE_MIN = 15;
const SCALE_MAX = 40;

const ZONES = [
  { label: "Bajo", color: "#3B82F6", min: 15, max: 18.5 },
  { label: "Normal", color: "#22A06B", min: 18.5, max: 25 },
  { label: "Sobrepeso", color: "#E8A317", min: 25, max: 30 },
  { label: "Obesidad", color: "#DC2626", min: 30, max: 40 },
] as const;

// Cortes que se rotulan como grilla de referencia bajo la barra.
const TICKS = [18.5, 25, 30, 35];

// Posición en % (0–100) de un valor de IMC dentro de la escala 15–40.
function posOf(v: number): number {
  return Math.min(
    100,
    Math.max(0, ((v - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100),
  );
}

function zoneOf(imc: number) {
  return (
    ZONES.find((z) => imc < z.max) ?? ZONES[ZONES.length - 1]
  );
}

function classify(imc: number): string {
  if (imc < 18.5) return "Bajo peso";
  if (imc < 25) return "Normal";
  if (imc < 30) return "Sobrepeso";
  return "Obesidad";
}

export function ImcBar({ imc }: { imc: number | null }) {
  const zone = imc != null ? zoneOf(imc) : null;

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-muted">
          Índice de masa corporal
        </span>
        <span className="font-display text-[18px] font-extrabold leading-none text-ink">
          {imc != null ? (
            <>
              {imc.toFixed(1)}{" "}
              <span
                className="font-mono text-[11px] font-semibold"
                style={{ color: zone?.color }}
              >
                · {classify(imc)}
              </span>
            </>
          ) : (
            "—"
          )}
        </span>
      </div>

      {/* Barra-regla con zonas proporcionales + grilla de cortes + marcador */}
      <div className="relative mt-4 h-3">
        <div className="flex h-3 overflow-hidden rounded-full">
          {ZONES.map((z) => (
            <span
              key={z.label}
              className="h-full"
              style={{
                width: `${((z.max - z.min) / (SCALE_MAX - SCALE_MIN)) * 100}%`,
                background: z.color,
              }}
            />
          ))}
        </div>

        {/* Grilla: líneas verticales sutiles en cada corte OMS */}
        {TICKS.map((t) => (
          <span
            key={t}
            className="absolute top-[-3px] h-[18px] w-px bg-surface/80"
            style={{ left: `${posOf(t)}%` }}
            aria-hidden="true"
          />
        ))}

        {/* Marcador del IMC del paciente */}
        {imc != null ? (
          <span
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow-[0_1px_4px_rgba(0,0,0,0.3)]"
            style={{ left: `${posOf(imc)}%`, background: zone?.color }}
          />
        ) : null}
      </div>

      {/* Números de referencia (grilla) alineados a los cortes */}
      <div className="relative mt-1.5 h-3">
        <span className="absolute left-0 font-mono text-[8.5px] text-ink-faint">
          {SCALE_MIN}
        </span>
        {TICKS.map((t) => (
          <span
            key={t}
            className="absolute -translate-x-1/2 font-mono text-[8.5px] text-ink-muted"
            style={{ left: `${posOf(t)}%` }}
          >
            {t}
          </span>
        ))}
        <span className="absolute right-0 font-mono text-[8.5px] text-ink-faint">
          {SCALE_MAX}
        </span>
      </div>

      {/* Etiquetas de zona centradas bajo cada tramo */}
      <div className="relative mt-1 h-3">
        {ZONES.map((z) => (
          <span
            key={z.label}
            className="absolute -translate-x-1/2 font-mono text-[8px] uppercase tracking-[0.06em]"
            style={{
              left: `${posOf((z.min + z.max) / 2)}%`,
              color: z.color,
            }}
          >
            {z.label}
          </span>
        ))}
      </div>
    </div>
  );
}
