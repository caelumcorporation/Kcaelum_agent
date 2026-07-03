// Donut de macros (SVG inline, sin librería de charts). Componente
// presentacional puro (server-safe). Los 3 segmentos son proporcionales a las
// CALORÍAS de cada macro: proteína 4 kcal/g, carbos 4 kcal/g, grasa 9 kcal/g.
// Colores KCAELUM: proteína verde botánico, carbos ámbar, grasa gris.

const PROTEIN_COLOR = "#1F4E3D";
const CARBS_COLOR = "var(--warn)";
const FAT_COLOR = "#6E6960";
const EMPTY_COLOR = "#D8D2C6";

type MacrosDonutProps = {
  /** Gramos de proteína. */
  protein: number;
  /** Gramos de carbohidratos. */
  carbs: number;
  /** Gramos de grasa. */
  fat: number;
  /** kcal a mostrar en el centro. Si se omite, se derivan de los macros. */
  calories?: number;
  /** Lado del SVG en px. Default 120. */
  size?: number;
};

type Segment = {
  color: string;
  /** Fracción del círculo (0..1). */
  fraction: number;
};

export function MacrosDonut({
  protein,
  carbs,
  fat,
  calories,
  size = 120,
}: MacrosDonutProps) {
  const p = Number.isFinite(protein) && protein > 0 ? protein : 0;
  const c = Number.isFinite(carbs) && carbs > 0 ? carbs : 0;
  const f = Number.isFinite(fat) && fat > 0 ? fat : 0;

  const proteinKcal = p * 4;
  const carbsKcal = c * 4;
  const fatKcal = f * 9;
  const totalKcal = proteinKcal + carbsKcal + fatKcal;

  const displayKcal =
    calories !== undefined && Number.isFinite(calories)
      ? Math.round(calories)
      : Math.round(totalKcal);

  // Geometría del anillo.
  const stroke = Math.max(8, Math.round(size * 0.12));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const segments: Segment[] =
    totalKcal > 0
      ? [
          { color: PROTEIN_COLOR, fraction: proteinKcal / totalKcal },
          { color: CARBS_COLOR, fraction: carbsKcal / totalKcal },
          { color: FAT_COLOR, fraction: fatKcal / totalKcal },
        ].filter((s) => s.fraction > 0)
      : [];

  // Offset acumulado para concatenar los arcos sobre el mismo círculo.
  let offsetFraction = 0;

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`Distribución de macros: proteína ${Math.round(p)} g, carbohidratos ${Math.round(
          c,
        )} g, grasa ${Math.round(f)} g`}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          {/* Pista base (vacía / gris) */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={EMPTY_COLOR}
            strokeWidth={stroke}
          />
          {segments.map((seg, i) => {
            const dash = seg.fraction * circumference;
            const gap = circumference - dash;
            const dashOffset = -offsetFraction * circumference;
            offsetFraction += seg.fraction;
            return (
              <circle
                key={i}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${gap}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {totalKcal > 0 || displayKcal > 0 ? (
            <>
              <span className="font-mono text-lg font-semibold leading-none text-ink">
                {displayKcal.toLocaleString("es-PE")}
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                kcal
              </span>
            </>
          ) : (
            <span className="font-mono text-2xl leading-none text-ink-faint">
              —
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <LegendItem color={PROTEIN_COLOR} label="P" grams={p} />
        <LegendItem color={CARBS_COLOR} label="C" grams={c} />
        <LegendItem color={FAT_COLOR} label="G" grams={f} />
      </div>
    </div>
  );
}

function LegendItem({
  color,
  label,
  grams,
}: {
  color: string;
  label: string;
  grams: number;
}) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-muted">
      <span
        className="inline-block size-2 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {label} {Math.round(grams)}g
    </span>
  );
}
