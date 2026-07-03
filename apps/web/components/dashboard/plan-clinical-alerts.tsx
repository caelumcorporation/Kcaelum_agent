"use client";

import { useState } from "react";
import { AlertTriangle, Check, ChevronDown, X } from "lucide-react";

import type {
  MacroDetailRow,
  NutritionTargets,
  PlanMicros,
  PlanWarning,
} from "@/lib/plans/validation";
import { macroAmdrRange } from "@/lib/plans/validation";
import { cn } from "@/lib/utils";

// Alertas clínicas suaves: no bloquean. El nutri puede ignorarlas
// ("Sé lo que hago") o ajustar el plan. Banner usado en la vista de detalle
// del plan.
export function PlanClinicalAlerts({ warnings }: { warnings: PlanWarning[] }) {
  const [dismissed, setDismissed] = useState(false);
  if (warnings.length === 0 || dismissed) return null;

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-medium text-ink">
              ⚠️ Revisar — {warnings.length} alerta
              {warnings.length === 1 ? "" : "s"} clínica
              {warnings.length === 1 ? "" : "s"}
            </p>
            <ul className="mt-1.5 space-y-1">
              {warnings.map((w, i) => (
                <li key={i} className="text-sm text-ink-muted">
                  • {w.message}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-amber-600"
        >
          <X className="size-3" /> Sé lo que hago
        </button>
      </div>
    </div>
  );
}

// ----- Grid de validación clínica del Plan Builder (etapa 31) -----
//
// Versión en grid 2x2 de cards (Calorías · Proteína · Grasa · Fibra). Cada
// card muestra su cifra grande (Big Shoulders) y un aviso ✓ en rango / ⚠ por
// revisar. Nunca bloquea el guardado: solo orienta al nutri.

export type ClinicalCardStatus = "ok" | "warn" | "none";

export type ClinicalCard = {
  field: "energy" | "protein" | "fat" | "fiber";
  label: string;
  value: string; // cifra grande, ya formateada (sin la unidad)
  unit: string; // unidad / sufijo (ej. "kcal", "g · 1.2 g/kg")
  status: ClinicalCardStatus;
  message: string; // texto del aviso bajo la cifra
};

function ClinicalCardItem({ card }: { card: ClinicalCard }) {
  const warn = card.status === "warn";
  const none = card.status === "none";

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        {card.label}
      </p>
      <p className="mt-1.5 font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
        {card.value}
        <span className="ml-1.5 font-mono text-xs font-normal text-ink-faint">
          {card.unit}
        </span>
      </p>
      {none ? (
        <p className="mt-2.5 font-mono text-[10.5px] leading-relaxed text-ink-faint">
          {card.message}
        </p>
      ) : (
        <div
          className={cn(
            "mt-2.5 flex items-start gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] leading-snug",
            warn
              ? "border-warn bg-warn-tint text-warn-ink"
              : "border-[#1F4E3D]/20 bg-[#1F4E3D]/[0.07] text-[#1F4E3D]",
          )}
        >
          {warn ? (
            <AlertTriangle
              className="mt-px size-3.5 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Check className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{card.message}</span>
        </div>
      )}
    </div>
  );
}

export function PlanClinicalGrid({ cards }: { cards: ClinicalCard[] }) {
  const warnCount = cards.filter((c) => c.status === "warn").length;

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <ClinicalCardItem key={card.field} card={card} />
        ))}
      </div>
      <p
        className={cn(
          "mt-4 font-mono text-[11px] leading-relaxed",
          warnCount > 0 ? "text-warn" : "text-[#1F4E3D]",
        )}
      >
        {warnCount > 0
          ? `⚠ ${warnCount} punto${warnCount === 1 ? "" : "s"} por revisar · no impide${warnCount === 1 ? "" : "n"} guardar.`
          : "✓ El plan calza con el objetivo del paciente."}
      </p>
    </div>
  );
}

// ===========================================================================
// B21 · Análisis detallado (toggle)
//
// Panel colapsable bajo las alertas de la vista del plan. Expone macros con g,
// % del VCT y g/kg + micronutrientes agregados del catálogo. Todo tolerante:
// cualquier dato faltante muestra "—". No reemplaza la validación suave; la
// complementa para quien quiere el desglose fino.
// ===========================================================================

const NUM_ES = (n: number, digits = 0) =>
  n.toLocaleString("es-PE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const fmt = (n: number | null, digits = 0, unit = ""): string =>
  n == null ? "—" : `${NUM_ES(n, digits)}${unit ? ` ${unit}` : ""}`;

type MicroSpec = {
  key: keyof PlanMicros;
  label: string;
  unit: string;
  digits: number;
};

const MICRO_SPECS: MicroSpec[] = [
  { key: "fiberG", label: "Fibra", unit: "g", digits: 1 },
  { key: "saturatedFatG", label: "Grasa saturada", unit: "g", digits: 1 },
  { key: "sugarG", label: "Azúcares", unit: "g", digits: 1 },
  { key: "sodiumMg", label: "Sodio", unit: "mg", digits: 0 },
  { key: "calciumMg", label: "Calcio", unit: "mg", digits: 0 },
  { key: "ironMg", label: "Hierro", unit: "mg", digits: 1 },
  { key: "zincMg", label: "Zinc", unit: "mg", digits: 1 },
  { key: "magnesiumMg", label: "Magnesio", unit: "mg", digits: 0 },
  { key: "vitaminDIu", label: "Vitamina D", unit: "UI", digits: 0 },
  { key: "vitaminB12Ug", label: "Vitamina B12", unit: "µg", digits: 1 },
  { key: "omega3G", label: "Omega-3", unit: "g", digits: 2 },
];

export function PlanDetailedAnalysis({
  macros,
  micros,
  targets,
}: {
  macros: MacroDetailRow[];
  micros: PlanMicros | null;
  targets: NutritionTargets | null;
}) {
  const [open, setOpen] = useState(false);

  const targetFor = (key: MacroDetailRow["key"]): number | null => {
    if (!targets) return null;
    if (key === "protein") return targets.protein_g ?? null;
    if (key === "carbs") return targets.carbs_g ?? null;
    return targets.fat_g ?? null;
  };

  const hasMicros =
    micros != null && MICRO_SPECS.some((m) => micros[m.key] != null);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-ink-faint"
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
        {open ? "Ocultar análisis detallado" : "Mostrar análisis detallado"}
      </button>

      {open ? (
        <div className="mt-3 space-y-5 rounded-xl border border-border bg-surface p-4">
          {/* Macros detallados */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              Macronutrientes
            </p>
            <div className="mt-2 overflow-hidden rounded-md border border-border">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="bg-surface text-ink-faint">
                    <th className="px-3 py-1.5 text-left font-mono text-[10px] font-normal uppercase tracking-[0.1em]">
                      Macro
                    </th>
                    <th className="px-3 py-1.5 text-right font-mono text-[10px] font-normal uppercase tracking-[0.1em]">
                      Gramos
                    </th>
                    <th className="px-3 py-1.5 text-right font-mono text-[10px] font-normal uppercase tracking-[0.1em]">
                      % VCT
                    </th>
                    <th className="px-3 py-1.5 text-right font-mono text-[10px] font-normal uppercase tracking-[0.1em]">
                      g/kg
                    </th>
                    <th className="px-3 py-1.5 text-right font-mono text-[10px] font-normal uppercase tracking-[0.1em]">
                      Objetivo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {macros.map((m) => {
                    const [lo, hi] = macroAmdrRange(m.key);
                    const out =
                      m.pctOfVct != null &&
                      (m.pctOfVct < lo || m.pctOfVct > hi);
                    const target = targetFor(m.key);
                    return (
                      <tr key={m.key} className="text-ink">
                        <td className="px-3 py-1.5">{m.label}</td>
                        <td className="px-3 py-1.5 text-right font-mono text-ink-muted">
                          {fmt(m.grams, 0, "g")}
                        </td>
                        <td
                          className={cn(
                            "px-3 py-1.5 text-right font-mono",
                            out ? "text-warn" : "text-ink-muted",
                          )}
                        >
                          {m.pctOfVct == null
                            ? "—"
                            : `${Math.round(m.pctOfVct)}%`}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-ink-muted">
                          {fmt(m.gPerKg, 1)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-ink-faint">
                          {fmt(target, 0, "g")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-ink-faint">
              Rangos AMDR de referencia: proteína 10–35% · carbohidratos 45–65% ·
              grasa 20–35% del VCT.
            </p>
          </div>

          {/* Micronutrientes */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              Micronutrientes del plan
            </p>
            {hasMicros ? (
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                {MICRO_SPECS.map((spec) => (
                  <div
                    key={spec.key}
                    className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-1 text-[12px]"
                  >
                    <span className="text-ink-muted">{spec.label}</span>
                    <span className="font-mono text-ink">
                      {fmt(micros?.[spec.key] ?? null, spec.digits, spec.unit)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-ink-faint">
                Los alimentos del plan no tienen micronutrientes cargados en el
                catálogo. Aparecerán aquí a medida que se completen.
              </p>
            )}
            <p className="mt-2 font-mono text-[10px] leading-relaxed text-ink-faint">
              Suma estimada de los alimentos del catálogo escalados por cantidad.
              Los ítems personalizados (sin alimento del catálogo) no aportan a
              esta suma.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
