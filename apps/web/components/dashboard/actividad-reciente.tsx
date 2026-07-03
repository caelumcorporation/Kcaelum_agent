import Link from "next/link";

// Tabla editorial "Actividad reciente" del cockpit (mockup showcase-dashboard).
// Columnas: Paciente · Objetivo · Última medición (fecha · peso) · Adherencia
// (barra inline coloreada por nivel) · Estado (badge). Server component: la page
// le pasa filas ya resueltas sobre tablas existentes (patients · measurements ·
// meal_logs). Ordenadas por última medición (más reciente primero).

export type ActivityRow = {
  id: string;
  name: string;
  goal: string; // etiqueta ya traducida ("Bajar de peso") o "—"
  lastMeasurement: string | null; // "23 may · 68.4 kg" o null
  adherence: number | null; // 0-100, o null = sin data (sin plan/registros)
};

type Level = "ok" | "warn" | "risk" | "none";

function levelFor(adherence: number | null): Level {
  // null = no hay data de adherencia: badge neutro, no "Riesgo" rojo (B3).
  if (adherence == null) return "none";
  if (adherence < 40) return "risk";
  if (adherence < 70) return "warn";
  return "ok";
}

// Tokens v8 inline (no hay clases utilitarias para estos hex de estado).
const BAR_COLOR: Record<Level, string> = {
  ok: "#1F4E3D",
  warn: "var(--warn)",
  risk: "#B3261E",
  none: "var(--border-strong)",
};

const BADGE: Record<Level, { label: string; bg: string; fg: string }> = {
  ok: { label: "En plan", bg: "rgba(31,78,61,.1)", fg: "#1F4E3D" },
  warn: { label: "Revisar", bg: "var(--warn-tint)", fg: "var(--warn-ink)" },
  risk: { label: "Riesgo", bg: "rgba(179,38,30,.12)", fg: "#B3261E" },
  none: { label: "Sin data", bg: "var(--surface-soft)", fg: "var(--ink-faint)" },
};

const COLS = "grid-cols-[2fr_1.3fr_1.4fr_1fr_1fr]";

export function ActividadReciente({ rows }: { rows: ActivityRow[] }) {
  return (
    <section>
      {/* Divisor editorial */}
      <div className="mb-7 flex items-center gap-[18px]">
        <span className="font-display text-2xl font-extrabold uppercase tracking-tight text-ink">
          Actividad reciente
        </span>
        <span className="h-px flex-1 bg-[color:var(--border-strong)]" />
        <span className="font-mono text-[11px] text-ink-faint">
          ordenado por última medición
        </span>
      </div>

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        {/* Cabecera */}
        <div
          className={`grid ${COLS} gap-4 border-b border-border px-[30px] py-4 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint`}
        >
          <span>Paciente</span>
          <span>Objetivo</span>
          <span>Última medición</span>
          <span>Adherencia</span>
          <span>Estado</span>
        </div>

        {rows.length === 0 ? (
          <p className="px-[30px] py-8 text-sm text-ink-muted">
            Aún no hay actividad reciente. Cuando registres mediciones de tus
            pacientes, aparecerán aquí.
          </p>
        ) : (
          rows.map((row, i) => {
            const level = levelFor(row.adherence);
            const badge = BADGE[level];
            return (
              <Link
                key={row.id}
                href={`/dashboard/patients/${row.id}`}
                className={`grid ${COLS} items-center gap-4 px-[30px] py-5 transition-colors hover:bg-surface-soft ${
                  i < rows.length - 1 ? "border-b border-[color:var(--border)]" : ""
                }`}
              >
                <span className="font-display text-lg font-bold tracking-tight text-ink">
                  {row.name}
                </span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {row.goal}
                </span>
                <span className="font-mono text-xs text-ink-muted">
                  {row.lastMeasurement ?? "Sin mediciones"}
                </span>
                <span className="flex items-center gap-[9px]">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-surface-soft">
                    <span
                      className="block h-full"
                      style={{
                        width: `${row.adherence ?? 0}%`,
                        background: BAR_COLOR[level],
                      }}
                    />
                  </span>
                  <span
                    className="font-mono text-xs font-semibold"
                    style={{ color: BAR_COLOR[level] }}
                  >
                    {row.adherence ?? "—"}
                  </span>
                </span>
                <span>
                  <span
                    className="rounded-full px-[11px] py-1 font-mono text-[9.5px] uppercase tracking-[0.08em]"
                    style={{ background: badge.bg, color: badge.fg }}
                  >
                    {badge.label}
                  </span>
                </span>
              </Link>
            );
          })
        )}
      </div>
    </section>
  );
}
