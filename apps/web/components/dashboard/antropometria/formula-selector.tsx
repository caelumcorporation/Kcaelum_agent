"use client";

// Selector visual de fórmula (% grasa o masa magra) con cards comparables.
// Cada card muestra nombre, descripción, chips de medidas requeridas (verde si
// el paciente las tiene, ámbar si faltan), "mejor para", referencia y estado
// "● Cumple" / "⚠ Faltan…". Click en una card → confirm → server action que
// persiste la fórmula del paciente y (para % grasa) recalcula todas las
// mediciones previas. Muestra loader durante el recálculo y toast al terminar.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  FIELD_LABELS,
  type MeasurementNumericKey,
} from "@/components/dashboard/measurements/shared";
import type { FormulaCard } from "@/lib/anthropometry/formula-catalog";

type Props = {
  title: string;
  /** Clave de la fórmula activa. */
  current: string;
  cards: FormulaCard[];
  /** Columnas de `measurements` con valor en la medición más reciente. */
  available: string[];
  /** Columna de `patients` a actualizar. Determina si recalcula mediciones. */
  fieldName: "body_fat_formula" | "lean_mass_formula";
  /** Server action: persiste la fórmula y devuelve cuántas mediciones recalculó. */
  onChange: (formulaKey: string) => Promise<{ recalculated: number }>;
  /** Valor calculado con la fórmula activa (kg o %), ya formateado. */
  valueLabel?: string | null;
  /** N de mediciones del paciente, para el texto del loader. */
  measurementCount?: number;
};

function measureLabel(key: string): string {
  return FIELD_LABELS[key as MeasurementNumericKey] ?? key;
}

export function FormulaSelector({
  title,
  current,
  cards,
  available,
  fieldName,
  onChange,
  valueLabel,
  measurementCount,
}: Props) {
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pendingKey, setPendingKey] = React.useState<string | null>(null);
  const availableSet = React.useMemo(() => new Set(available), [available]);
  const activeCard = cards.find((c) => c.key === current);

  // Solo el % grasa recalcula mediciones previas; la masa magra solo cambia
  // el display.
  const recalcs = fieldName === "body_fat_formula";

  async function pick(card: FormulaCard) {
    if (card.key === current || pendingKey) return;

    const ok = await confirm({
      title: "¿Cambiar la fórmula?",
      description: recalcs
        ? `Se activará "${card.label}" y se recalcularán todas las mediciones previas de este paciente con la nueva fórmula. ¿Continuar?`
        : `Se activará "${card.label}" para este paciente.`,
      confirmLabel: "Sí, cambiar",
      variant: "warning",
    });
    if (!ok) return;

    setPendingKey(card.key);
    try {
      const res = await onChange(card.key);
      if (recalcs) {
        const n = res.recalculated;
        toast.success(
          "Fórmula actualizada",
          `${n} ${n === 1 ? "medición recalculada" : "mediciones recalculadas"}.`,
        );
      } else {
        toast.success("Fórmula actualizada");
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(
        "No se pudo cambiar la fórmula",
        e instanceof Error ? e.message : undefined,
      );
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          <div className="mt-1 flex items-baseline gap-1.5">
            {valueLabel ? (
              <span className="font-display text-3xl font-extrabold leading-none text-ink">
                {valueLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Fórmula activa:{" "}
            <span className="font-medium text-ink">
              {activeCard?.label ?? current}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-soft"
          aria-expanded={open}
        >
          {open ? "Cerrar" : "Cambiar"}
        </button>
      </div>

      {/* Loader de recálculo retroactivo */}
      {pendingKey && recalcs ? (
        <p className="mt-3 flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-glow px-3 py-2 text-sm text-accent">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Recalculando
          {typeof measurementCount === "number"
            ? ` ${measurementCount} medicion${measurementCount === 1 ? "" : "es"}`
            : " las mediciones"}
          …
        </p>
      ) : null}

      {open ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cards.map((card) => {
            const missing = card.requiredMeasures.filter(
              (m) => !availableSet.has(m),
            );
            const complies = missing.length === 0;
            const isActive = card.key === current;
            const isPending = pendingKey === card.key;

            return (
              <button
                key={card.key}
                type="button"
                disabled={isActive || pendingKey != null}
                onClick={() => pick(card)}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border p-3 text-left transition-colors disabled:cursor-default",
                  isActive
                    ? "border-accent bg-accent/5"
                    : "border-border bg-surface hover:border-[color:var(--border-strong)] hover:bg-surface-soft",
                  pendingKey != null && !isActive && "opacity-60",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {card.label}
                  </span>
                  {isActive ? (
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-accent">
                      ● Activa
                    </span>
                  ) : isPending ? (
                    <Loader2
                      className="size-3.5 shrink-0 animate-spin text-accent"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  {card.description}
                </p>

                {card.requiredMeasures.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {card.requiredMeasures.map((m) => {
                      const has = availableSet.has(m);
                      return (
                        <span
                          key={m}
                          className={cn(
                            "rounded-md px-1.5 py-0.5 font-mono text-[9px]",
                            has
                              ? "bg-accent/10 text-accent"
                              : "bg-[color:var(--warn-tint)] text-[color:var(--warn-ink)]",
                          )}
                        >
                          {measureLabel(m)}
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                <p className="text-[10px] text-ink-faint">
                  Mejor para: {card.bestFor}
                </p>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                    {card.reference}
                  </span>
                  {complies ? (
                    <span className="font-mono text-[10px] text-accent">
                      ● Cumple
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[color:var(--warn-ink)]">
                      ⚠ Faltan {missing.length}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
