"use client";

import Link from "next/link";
import { ArrowRight, Clock, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { adherenceTone, TONE_COLOR } from "@/lib/health/semantic";
import { useCountUp } from "@/lib/motion/use-count-up";
import { cn } from "@/lib/utils";

// Panel "Resumen" de la ficha de paciente — sistema KCAELUM v8 (handoff §06).
// Mejora quirúrgica: count-up en las cifras (Big Shoulders), stagger de entrada
// por bloques, kc-card-lift en cards, kc-draw en la curva de evolución de peso
// (el "momento que brilla" sobre lienzo oscuro) y kc-risk-pulse en la alerta de
// adherencia baja. No consulta nada: recibe los datos reales que ya cargó la
// página como props.

type ActivePlan = {
  id: string;
  title: string;
  total_calories: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
};

type WeightPoint = { weight: number; at: string };

export type SnapshotProps = {
  patientId: string;
  activePlan: ActivePlan | null;
  mealsPerDay: number;
  adherencePct: number | null;
  streakDays: number;
  activityBars: number[];
  weightKg: number | null;
  imc: number | null;
  waistCm: number | null;
  heightCm: number | null;
  weightDelta: number | null;
  lastMeasurementDate: string | null;
  weightSeries: WeightPoint[];
  lastMeasurementLine: string | null;
  nextAppointmentLine: string | null;
};

// Construye line + area normalizados a 640×150 (lienzo del mockup). Devuelve
// null si no hay puntos suficientes para una línea. La curva real ya viene
// ordenada antigua → reciente.
function evolutionPaths(
  values: number[],
): { line: string; area: string; lastX: number; lastY: number } | null {
  if (values.length < 2) return null;
  const w = 640;
  const h = 150;
  const padX = 20;
  const top = 26;
  const bottom = 130;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const stepX = (w - padX * 2) / (values.length - 1);
  const pts = values.map((v, i) => {
    const x = padX + i * stepX;
    // Peso menor = más arriba (mejor) en metas de bajada; invertimos como el
    // mockup: valor alto arriba. Mantenemos lectura natural (min abajo).
    const y = bottom - ((v - min) / span) * (bottom - top);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`)
    .join(" ");
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const area = `${line} L${last[0]},${h} L${first[0]},${h} Z`;
  return { line, area, lastX: last[0], lastY: last[1] };
}

// Delta de la última semana: peso del pesaje más reciente menos el pesaje más
// cercano a 7 días antes (dentro de una ventana de 4–14 días para tolerar
// huecos en los registros). La serie llega ordenada antigua → reciente.
// Devuelve null si no hay un punto de referencia razonable.
function computeWeeklyDelta(series: WeightPoint[]): number | null {
  if (series.length < 2) return null;
  const latest = series[series.length - 1]!;
  const latestMs = new Date(latest.at).getTime();
  if (Number.isNaN(latestMs)) return null;
  const dayMs = 24 * 60 * 60 * 1000;

  let best: { weight: number; diffFrom7: number } | null = null;
  for (let i = series.length - 2; i >= 0; i--) {
    const p = series[i]!;
    const ms = new Date(p.at).getTime();
    if (Number.isNaN(ms)) continue;
    const ageDays = (latestMs - ms) / dayMs;
    if (ageDays < 4 || ageDays > 14) continue;
    const diffFrom7 = Math.abs(ageDays - 7);
    if (best == null || diffFrom7 < best.diffFrom7) {
      best = { weight: p.weight, diffFrom7 };
    }
  }
  if (best == null) return null;
  return latest.weight - best.weight;
}

function Macro({ label, value }: { label: string; value: number | null }) {
  const animated = useCountUp(value ?? 0);
  return (
    <div className="flex-1 rounded-lg bg-white/10 px-3 py-2.5">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/60">
        {label}
      </p>
      <p className="mt-0.5 font-display text-[20px] font-extrabold leading-none text-white">
        {value != null ? animated : "—"}
        {value != null ? (
          <span className="text-[11px] text-white/60">g</span>
        ) : null}
      </p>
    </div>
  );
}

export function PatientSnapshot({
  patientId,
  activePlan,
  mealsPerDay,
  adherencePct,
  streakDays,
  activityBars,
  weightKg,
  imc,
  waistCm,
  heightCm,
  weightDelta,
  lastMeasurementDate,
  weightSeries,
  lastMeasurementLine,
  nextAppointmentLine,
}: SnapshotProps) {
  const adherAnim = useCountUp(adherencePct ?? 0);
  const weightAnim = useCountUp(weightKg ?? 0, { decimals: 1 });
  const series = weightSeries.map((p) => p.weight);
  const paths = evolutionPaths(series);
  const totalDelta =
    series.length >= 2 ? series[series.length - 1]! - series[0]! : null;
  const weeklyDelta = computeWeeklyDelta(weightSeries);
  const lowAdherence = adherencePct != null && adherencePct < 60;

  return (
    <div className="space-y-4">
      {/* ── Snapshot row ── */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
        {/* Card 1 — Plan vigente (featured accent) */}
        <div
          className="kc-enter-item kc-card-lift rounded-xl bg-accent p-6 text-white"
          style={{ "--kc-i": 0 } as React.CSSProperties}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/60">
            Plan vigente
          </p>
          {activePlan ? (
            <>
              <h3 className="mt-1 font-display text-2xl font-extrabold uppercase leading-none tracking-[-0.02em]">
                {activePlan.title}
              </h3>
              <p className="mt-1 font-mono text-[11px] text-white/70">
                {activePlan.total_calories ?? 0} kcal · {mealsPerDay} comidas
              </p>
              <div className="mt-5 flex gap-2">
                <Macro label="Carbos" value={activePlan.target_carbs_g} />
                <Macro label="Proteína" value={activePlan.target_protein_g} />
                <Macro label="Grasa" value={activePlan.target_fat_g} />
              </div>
            </>
          ) : (
            <div className="mt-2">
              <p className="text-sm text-white/80">
                Este paciente aún no tiene un plan activo.
              </p>
              <Link
                href={`/dashboard/patients/${patientId}/plans/new`}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-accent transition-opacity hover:opacity-90"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Armar primer plan
              </Link>
            </div>
          )}
        </div>

        {/* Card 2 — Adherencia 14 días */}
        <div
          className={cn(
            "kc-enter-item kc-card-lift rounded-xl border border-border bg-surface p-6",
            lowAdherence && "kc-risk-pulse border-destructive/40",
          )}
          style={{ "--kc-i": 1 } as React.CSSProperties}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
            Adherencia · 14 días
          </p>
          {activePlan ? (
            <>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span
                  className="font-display text-[52px] font-extrabold leading-none tracking-[-0.04em] text-ink"
                  style={
                    adherencePct != null
                      ? { color: TONE_COLOR[adherenceTone(adherencePct)] }
                      : undefined
                  }
                >
                  {adherencePct != null ? adherAnim : "—"}
                </span>
                {adherencePct != null ? (
                  <span className="font-display text-[24px] font-extrabold leading-none text-ink-faint">
                    %
                  </span>
                ) : null}
              </div>
              <div className="mt-4 flex h-10 items-end gap-1">
                {activityBars.map((h, i) => (
                  <span
                    key={i}
                    className={cn(
                      "flex-1 rounded-sm",
                      h > 0 ? "bg-accent" : "bg-border",
                    )}
                    style={{
                      height: h > 0 ? `${Math.max(h * 100, 12)}%` : "12%",
                    }}
                  />
                ))}
              </div>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                Racha:{" "}
                {streakDays > 0
                  ? `${streakDays} día${streakDays === 1 ? "" : "s"}`
                  : "—"}
              </p>
            </>
          ) : (
            // Sin plan activo la adherencia no aplica: mensaje claro en vez de la
            // línea placeholder (M4/U4).
            <div className="mt-3 flex items-start gap-2 text-ink-muted">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="text-sm leading-relaxed">
                Adherencia disponible cuando el paciente tenga un plan activo.
              </p>
            </div>
          )}
        </div>

        {/* Card 3 — Antropometría (peso) */}
        <div
          className="kc-enter-item kc-card-lift rounded-xl border border-border bg-surface p-6"
          style={{ "--kc-i": 2 } as React.CSSProperties}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
            Antropometría
            {lastMeasurementDate ? ` · ${lastMeasurementDate}` : ""}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-[52px] font-extrabold leading-none tracking-[-0.04em] text-ink">
              {weightKg != null ? weightAnim.toFixed(1) : "—"}
            </span>
            {weightKg != null ? (
              <span className="font-mono text-sm text-ink-faint">kg</span>
            ) : null}
            {weightDelta != null ? (
              <Badge
                size="sm"
                variant={weightDelta <= 0 ? "accent" : "warn"}
                className="ml-1"
              >
                {weightDelta > 0 ? "+" : ""}
                {weightDelta.toFixed(1)} kg
              </Badge>
            ) : null}
          </div>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
            Cintura {waistCm != null ? `${waistCm.toFixed(0)} cm` : "—"} · IMC{" "}
            {imc != null ? imc.toFixed(1) : "—"} · Altura{" "}
            {heightCm != null ? `${heightCm.toFixed(0)} cm` : "—"}
          </p>
        </div>
      </div>

      {/* ── Momento oscuro · evolución de peso con curva que se dibuja ── */}
      {paths ? (
        <div
          className="kc-enter-item rounded-2xl px-8 pb-6 pt-7"
          style={
            {
              "--kc-i": 3,
              background: "#14120e",
            } as React.CSSProperties
          }
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9c9588]">
            Evolución de peso · últimos 3 meses
          </p>
          <div className="mt-3.5 flex items-end gap-7">
            <div>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#9c9588]">
                Tendencia actual
              </p>
              <p className="font-display text-[56px] font-extrabold leading-[0.78] text-[#efe9dc]">
                {(series[series.length - 1] ?? 0).toFixed(1)}
                <span className="text-[20px] font-bold text-[#6b6358]"> kg</span>
              </p>
            </div>
            {totalDelta != null ? (
              <div className="pb-1.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#9c9588]">
                  Cambio total
                </p>
                <p
                  className="font-display text-[28px] font-extrabold leading-[0.85]"
                  style={{ color: totalDelta <= 0 ? "#4fb58c" : "#d99a6c" }}
                >
                  {totalDelta > 0 ? "+" : "−"}
                  {Math.abs(totalDelta).toFixed(1)}{" "}
                  <span className="text-[14px]">kg</span>
                </p>
              </div>
            ) : null}
            <div className="pb-1.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#9c9588]">
                Esta semana
              </p>
              {weeklyDelta != null ? (
                <p
                  className="font-display text-[28px] font-extrabold leading-[0.85]"
                  style={{ color: weeklyDelta <= 0 ? "#4fb58c" : "#d99a6c" }}
                >
                  {weeklyDelta > 0 ? "+" : "−"}
                  {Math.abs(weeklyDelta).toFixed(1)}{" "}
                  <span className="text-[14px]">kg</span>
                </p>
              ) : (
                <p className="font-display text-[28px] font-extrabold leading-[0.85] text-[#6b6358]">
                  —
                </p>
              )}
            </div>
          </div>

          <svg
            viewBox="0 0 640 150"
            preserveAspectRatio="none"
            className="mt-4 block h-[150px] w-full"
            aria-label="Evolución de peso del paciente"
          >
            <line
              x1="0"
              y1="40"
              x2="640"
              y2="40"
              stroke="rgba(239,233,220,.06)"
            />
            <line
              x1="0"
              y1="80"
              x2="640"
              y2="80"
              stroke="rgba(239,233,220,.06)"
            />
            <line
              x1="0"
              y1="120"
              x2="640"
              y2="120"
              stroke="rgba(239,233,220,.06)"
            />
            <path d={paths.area} fill="rgba(79,181,140,.12)" />
            <path
              className="kc-draw"
              d={paths.line}
              fill="none"
              stroke="#4fb58c"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={paths.lastX}
              cy={paths.lastY}
              r={5.5}
              fill="#4fb58c"
              stroke="#14120e"
              strokeWidth={2.5}
            />
          </svg>
          <div className="mt-3 flex items-center gap-5">
            <span className="flex items-center gap-2 font-mono text-[10.5px] text-[#9c9588]">
              <span className="inline-block h-[3px] w-4 rounded-full bg-[#4fb58c]" />
              Tendencia de peso
            </span>
            <span className="flex items-center gap-2 font-mono text-[10.5px] text-[#9c9588]">
              <span className="inline-block h-2.5 w-4 rounded bg-[rgba(79,181,140,.18)]" />
              Rango de fluctuación
            </span>
          </div>
        </div>
      ) : null}

      {/* ── Secondary row ── */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div
          className="kc-enter-item kc-card-lift rounded-xl border border-border bg-surface p-5"
          style={{ "--kc-i": 4 } as React.CSSProperties}
        >
          <p className="kc-eyebrow mb-2">Última medición</p>
          {lastMeasurementLine ? (
            <p className="text-sm text-ink">{lastMeasurementLine}</p>
          ) : (
            <p className="text-sm text-ink-muted">Sin mediciones aún.</p>
          )}
          <Link
            href={`/dashboard/patients/${patientId}/measurements`}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            {lastMeasurementLine ? "Ver historial" : "Registrar medición"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div
          className="kc-enter-item kc-card-lift rounded-xl border border-border bg-surface p-5"
          style={{ "--kc-i": 5 } as React.CSSProperties}
        >
          <p className="kc-eyebrow mb-2">Próxima cita</p>
          {nextAppointmentLine ? (
            <p className="text-sm text-ink">{nextAppointmentLine}</p>
          ) : (
            <p className="text-sm text-ink-muted">Sin citas programadas.</p>
          )}
          <Link
            href="/dashboard/appointments"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            Ver agenda
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
