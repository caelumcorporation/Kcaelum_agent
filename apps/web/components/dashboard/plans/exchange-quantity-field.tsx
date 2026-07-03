"use client";

// B19 — Campo de cantidad por intercambios.
//
// La cantidad se expresa como número de intercambios (servings), que actúa de
// multiplicador. Si el alimento elegido tiene una porción de equivalencia
// (grams_per_exchange + medida casera), mostramos inline el gramaje resultante
// "= N g (≈ medida casera)". Si es "cualquiera del grupo", mostramos el
// placeholder "1 intercambio = porción del grupo".

import { Input } from "@/components/ui/input";
import type { ExchangePortion } from "@/components/dashboard/plan-builder";

type Props = {
  servings: number;
  onServingsChange: (value: number) => void;
  // Porción de equivalencia del alimento elegido, o null si no aplica
  // (sin alimento específico o sin equivalencia cargada).
  portion: ExchangePortion | null;
  className?: string;
};

export function ExchangeQuantityField({
  servings,
  onServingsChange,
  portion,
  className,
}: Props) {
  const grams =
    portion != null
      ? Math.round(portion.grams_per_exchange * servings * 10) / 10
      : null;

  return (
    <div className={className}>
      <Input
        type="number"
        min="0"
        max="20"
        step="0.5"
        aria-label="Intercambios"
        value={servings}
        onChange={(e) =>
          onServingsChange(Math.max(0, Number(e.target.value) || 0))
        }
        className="h-8 w-20 text-center"
      />
      {grams != null ? (
        <p className="mt-1 font-mono text-[10px] leading-tight text-ink-faint">
          = {grams} g
          {portion?.household_measure
            ? ` (≈ ${portion.household_measure})`
            : ""}
        </p>
      ) : (
        <p className="mt-1 font-mono text-[10px] leading-tight text-ink-faint">
          1 intercambio = porción del grupo
        </p>
      )}
    </div>
  );
}
