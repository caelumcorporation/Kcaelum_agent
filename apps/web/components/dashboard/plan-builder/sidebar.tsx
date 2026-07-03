"use client";

// Sidebar sticky del Armador v2 — 3 paneles compartidos por todos los builders.
//
//  1. Validador clínico  — evalúa targets vs paciente con reglas puras.
//  2. Lista de compras PE — placeholder en Lote A (se calcula en Lote F).
//  3. Multi-semana        — selector de semanas (1-12) + estrategia de progresión.
//
// Es client porque el panel multi-semana tiene estado local; expone los valores
// elegidos vía hidden inputs (weeks_total / progression_strategy) para que el
// form del builder que lo envuelva los persista.

import { useState } from "react";
import { Check, AlertTriangle, X, ShoppingCart, Stethoscope, CalendarRange } from "lucide-react";

import { cn } from "@/lib/utils";
import { validatePlan, validatorSummary } from "./clinical-validator";
import type {
  PlanTargetsV2,
  PatientClinicalContext,
  ProgressionStrategy,
} from "./types";

const STRATEGIES: { value: ProgressionStrategy; label: string; hint: string }[] = [
  { value: "lineal", label: "Lineal", hint: "Misma kcal todas las semanas" },
  { value: "ondulada", label: "Ondulada", hint: "±200 kcal alternando semanas" },
  { value: "plateau", label: "Plateau", hint: "−100 kcal cada 3 semanas" },
];

export function PlanBuilderSidebar({
  targets,
  patient,
  validatorDisabled = false,
  layout = "sidebar",
}: {
  targets: PlanTargetsV2;
  patient: PatientClinicalContext;
  validatorDisabled?: boolean;
  // "sidebar": columna sticky a la derecha. "row": paneles en grilla, pensado
  // para ubicarlos a todo el ancho debajo del armador.
  layout?: "sidebar" | "row";
}) {
  const [weeks, setWeeks] = useState(1);
  const [strategy, setStrategy] = useState<ProgressionStrategy>("lineal");

  const rules = validatePlan(targets, patient);
  const summary = validatorSummary(rules);

  return (
    <aside
      className={cn(
        layout === "row"
          ? "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:items-start"
          : "sticky top-24 flex flex-col gap-4",
      )}
    >
      {/* Panel 1 — Validador clínico */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink">
            <Stethoscope className="size-4 text-accent" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Validador clínico</h3>
          </div>
          <span className="font-mono text-[10px] text-ink-faint">
            {rules.length} {rules.length === 1 ? "regla" : "reglas"}
          </span>
        </header>

        {validatorDisabled ? (
          <p className="mt-3 text-xs text-ink-muted">
            Modo texto libre: validación desactivada (no hay macros para
            evaluar).
          </p>
        ) : summary.danger + summary.warn === 0 ? (
          <p className="mt-3 text-xs text-ink-muted">
            Sin alertas. Los targets cumplen las reglas base.
          </p>
        ) : (
          <p className="mt-1 font-mono text-[10px] text-ink-faint">
            {summary.ok} ok · {summary.warn} aviso · {summary.danger} alerta
          </p>
        )}

        <ul className={cn("mt-3 space-y-2", validatorDisabled && "hidden")}>
          {rules.map((rule) => (
            <li
              key={rule.id}
              className={cn(
                "rounded-md border-l-2 bg-cream/40 py-1.5 pl-2.5 pr-2",
                rule.status === "ok" && "border-accent",
                rule.status === "warn" && "border-warn",
                rule.status === "danger" && "border-destructive",
              )}
            >
              <div className="flex items-start gap-1.5">
                <RuleIcon status={rule.status} />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">{rule.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                    {rule.detail}
                  </p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                    {rule.source}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Panel 2 — Lista de compras peruana (placeholder hasta Lote F) */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <header className="flex items-center gap-2 text-ink">
          <ShoppingCart className="size-4 text-accent" aria-hidden="true" />
          <h3 className="text-sm font-semibold">Lista de compras</h3>
        </header>
        <p className="mt-2 text-xs text-ink-muted">
          Se genera al guardar el plan: ingredientes agrupados por categoría con
          cantidades sumadas para la semana (nombres peruanos).
        </p>
      </section>

      {/* Panel 3 — Multi-semana progresión */}
      <section className="rounded-lg border border-border bg-surface p-4">
        <header className="flex items-center gap-2 text-ink">
          <CalendarRange className="size-4 text-accent" aria-hidden="true" />
          <h3 className="text-sm font-semibold">Multi-semana</h3>
        </header>

        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              Semanas del plan
            </span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={12}
                value={weeks}
                onChange={(e) => setWeeks(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-accent"
                aria-label="Cantidad de semanas"
              />
              <span className="w-10 text-right font-mono text-sm font-semibold text-ink">
                {weeks}
              </span>
            </div>
          </label>

          {weeks > 1 && (
            <fieldset className="space-y-1.5">
              <legend className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                Estrategia de progresión
              </legend>
              {STRATEGIES.map((s) => (
                <label
                  key={s.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-1.5 transition-colors",
                    strategy === s.value
                      ? "border-accent bg-accent-glow"
                      : "border-border hover:border-accent/40",
                  )}
                >
                  <input
                    type="radio"
                    name="progression_strategy_radio"
                    value={s.value}
                    checked={strategy === s.value}
                    onChange={() => setStrategy(s.value)}
                    className="mt-0.5 accent-accent"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-ink">
                      {s.label}
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      {s.hint}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {weeks > 1 && targets.kcal != null && (
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: weeks }, (_, i) => {
                const kcal = weekKcal(targets.kcal!, strategy, i);
                const isBase = i === 0;
                return (
                  <div
                    key={i}
                    className={cn(
                      "rounded px-1 py-1 text-center",
                      isBase ? "bg-accent text-accent-foreground" : "bg-cream",
                    )}
                  >
                    <div className="font-mono text-[8px] uppercase opacity-80">
                      S{i + 1}
                    </div>
                    <div className="font-mono text-[10px] font-semibold leading-tight">
                      {kcal}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {weeks === 1 && (
            <p className="text-[11px] text-ink-faint">
              Plan de una sola semana. Sube las semanas para activar la
              progresión automática.
            </p>
          )}
        </div>

        {/* Valores para el form del builder que envuelva el sidebar. */}
        <input type="hidden" name="weeks_total" value={weeks} />
        <input
          type="hidden"
          name="progression_strategy"
          value={weeks > 1 ? strategy : ""}
        />
      </section>
    </aside>
  );
}

// kcal de la semana `index` (0-based) según la estrategia de progresión.
function weekKcal(
  base: number,
  strategy: ProgressionStrategy,
  index: number,
): number {
  if (strategy === "ondulada") {
    return Math.round(index % 2 === 0 ? base : base + 200);
  }
  if (strategy === "plateau") {
    return Math.round(base - Math.floor(index / 3) * 100);
  }
  return Math.round(base);
}

function RuleIcon({ status }: { status: "ok" | "warn" | "danger" }) {
  if (status === "ok") {
    return <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />;
  }
  if (status === "warn") {
    return (
      <AlertTriangle
        className="mt-0.5 size-3.5 shrink-0 text-warn"
        aria-hidden="true"
      />
    );
  }
  return <X className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden="true" />;
}
