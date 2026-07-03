import { Check, AlertTriangle } from "lucide-react";

import { cn } from "@/lib/utils";

// Comparación del VCT del plan contra el objetivo calórico del paciente.
// Cuando no hay objetivo definido (ni nutrition_targets ni GET estimado),
// degrada a un mensaje neutro sin estado de error.
export type MacrosTargetComparisonProps = {
  totalCalories: number | null;
  /** Objetivo calórico: del paciente (nutrition_targets) o GET estimado. */
  targetCalories: number | null;
  /** Etiqueta del origen del objetivo (ej. "objetivo del paciente", "GET estimado"). */
  targetLabel: string;
};

export function MacrosTargetComparison({
  totalCalories,
  targetCalories,
  targetLabel,
}: MacrosTargetComparisonProps) {
  if (totalCalories == null || totalCalories <= 0) {
    return (
      <p className="font-mono text-[11px] leading-relaxed text-ink-faint">
        El plan no tiene calorías totales registradas.
      </p>
    );
  }

  if (targetCalories == null || targetCalories <= 0) {
    return (
      <div>
        <p className="font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
          {totalCalories.toLocaleString("es-PE")}
          <span className="ml-1.5 font-mono text-xs font-normal text-ink-faint">
            kcal
          </span>
        </p>
        <p className="mt-2.5 font-mono text-[11px] leading-relaxed text-ink-faint">
          Sin objetivo calórico de referencia. Completa peso, talla y fecha de
          nacimiento en la ficha para estimar el GET.
        </p>
      </div>
    );
  }

  const pct = Math.round((totalCalories / targetCalories) * 100);
  const diff = totalCalories - targetCalories;
  // En rango: ±25% del objetivo (mismo umbral que la validación clínica).
  const inRange = pct >= 75 && pct <= 125;

  return (
    <div>
      <p className="font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
        {totalCalories.toLocaleString("es-PE")}
        <span className="ml-1.5 font-mono text-xs font-normal text-ink-faint">
          kcal
        </span>
      </p>
      <p className="mt-1.5 font-mono text-[11px] text-ink-muted">
        {pct}% del {targetLabel} ({targetCalories.toLocaleString("es-PE")} kcal)
      </p>
      <div
        className={cn(
          "mt-2.5 flex items-start gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] leading-snug",
          inRange
            ? "border-[#1F4E3D]/20 bg-[#1F4E3D]/[0.07] text-[#1F4E3D]"
            : "border-warn bg-warn-tint text-warn-ink",
        )}
      >
        {inRange ? (
          <Check className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>
          {inRange
            ? "En rango con el objetivo."
            : diff > 0
              ? `${diff.toLocaleString("es-PE")} kcal sobre el objetivo (superávit fuerte).`
              : `${Math.abs(diff).toLocaleString("es-PE")} kcal bajo el objetivo (déficit fuerte).`}
        </span>
      </div>
    </div>
  );
}
