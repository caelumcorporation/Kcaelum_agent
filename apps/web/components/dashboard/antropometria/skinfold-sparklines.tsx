// Sparklines por pliegue cutáneo (diferencial vs Almendra): grid responsive
// (hasta 9 pliegues ISAK) con el valor actual grande + mini-gráfico de los
// últimos 6 valores + variación vs
// la medición anterior. Contexto clínico: bajar un pliegue = mejor, por eso
// ▼ se pinta verde y ▲ rojo. SVG nativo.

import type { AnthroPoint, AnthroSkinfolds } from "@/lib/anthropometry/history";

const FOLDS: Array<{ key: keyof AnthroSkinfolds; label: string }> = [
  { key: "triceps", label: "Tricipital" },
  { key: "biceps", label: "Bicipital" },
  { key: "subscapular", label: "Subescapular" },
  { key: "suprailiac", label: "Suprailíaco" },
  { key: "abdominal", label: "Abdominal" },
  { key: "thigh", label: "Muslo" },
  { key: "axilarMedial", label: "Axilar medial" },
  { key: "musloMedial", label: "Muslo medial" },
  { key: "torax", label: "Tórax" },
];

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return (
      <div className="h-8 w-full" aria-hidden="true" />
    );
  }
  const w = 120;
  const h = 32;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = (w - pad * 2) / (values.length - 1);
  const pts = values
    .map((v, i) => {
      const x = pad + i * stepX;
      const y = pad + ((max - v) / range) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" preserveAspectRatio="none">
      <polyline
        points={pts}
        fill="none"
        stroke="#2B7FC2"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SkinfoldSparklines({ points }: { points: AnthroPoint[] }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="text-sm font-semibold text-ink">Pliegues cutáneos</h3>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        Evolución (mm) · ▼ verde = mejora
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FOLDS.map((f) => {
          const series = points
            .map((p) => p.skinfolds[f.key])
            .filter((v): v is number => v != null)
            .slice(-6);
          const current = series.length > 0 ? series[series.length - 1]! : null;
          const prev = series.length >= 2 ? series[series.length - 2]! : null;
          const delta = current != null && prev != null ? current - prev : null;
          return (
            <div
              key={f.key}
              className="rounded-xl border border-border bg-surface-soft p-3"
            >
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                {f.label}
              </p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-display text-xl font-extrabold leading-none text-ink">
                  {current != null ? current.toFixed(1) : "—"}
                </span>
                <span className="font-mono text-[9px] text-ink-faint">mm</span>
                {delta != null && delta !== 0 ? (
                  <span
                    className={
                      "ml-auto font-mono text-[10px] " +
                      (delta < 0 ? "text-accent" : "text-destructive")
                    }
                  >
                    {delta < 0 ? "▼" : "▲"} {Math.abs(delta).toFixed(1)}
                  </span>
                ) : null}
              </div>
              <div className="mt-2">
                <Sparkline values={series} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
