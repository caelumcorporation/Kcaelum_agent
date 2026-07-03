"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const UNITS = ["días", "semanas", "meses", "años"] as const;

// B3 · Plazo esperado: opciones fijas (radio) + "+ Personalizado" que arma un
// valor libre tipo "8 semanas". El valor seleccionado se envía bajo `name` como
// texto interpretable; la columna sigue siendo objective_timeframe (text).
export function TimeframeChips({
  name,
  options,
  defaultValue,
}: {
  name: string;
  options: string[];
  defaultValue?: string | null;
}) {
  const customDefault =
    defaultValue != null && defaultValue !== "" && !options.includes(defaultValue)
      ? defaultValue
      : null;
  const [custom, setCustom] = useState<string | null>(customDefault);
  const [selected, setSelected] = useState<string>(defaultValue ?? "");
  const [adding, setAdding] = useState(false);
  const [num, setNum] = useState("");
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("semanas");

  const chipBase =
    "inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors";

  function selectedCls(on: boolean) {
    return on
      ? "border-accent bg-accent-glow text-accent"
      : "border-border bg-surface text-ink-muted hover:border-ink-faint";
  }

  function commit() {
    const n = parseInt(num, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 365) {
      const v = `${n} ${unit}`;
      setCustom(v);
      setSelected(v);
    }
    setAdding(false);
    setNum("");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className={cn(chipBase, selectedCls(selected === o))}>
            <input
              type="radio"
              name={name}
              value={o}
              checked={selected === o}
              onChange={() => setSelected(o)}
              className="sr-only"
            />
            {o}
          </label>
        ))}

        {custom ? (
          <label className={cn(chipBase, selectedCls(selected === custom))}>
            <input
              type="radio"
              name={name}
              value={custom}
              checked={selected === custom}
              onChange={() => setSelected(custom)}
              className="sr-only"
            />
            {custom}
            <button
              type="button"
              onClick={() => {
                setCustom(null);
                if (selected === custom) setSelected("");
              }}
              className="ml-0.5 rounded-full p-0.5 hover:bg-accent/15"
              aria-label="Quitar plazo personalizado"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </label>
        ) : null}

        {!adding ? (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={cn(
              chipBase,
              "border-dashed border-ink-faint text-ink-muted hover:border-accent hover:text-accent",
            )}
          >
            <Plus className="size-3" aria-hidden="true" />
            Personalizado
          </button>
        ) : null}
      </div>

      {adding ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-soft p-3">
          <Input
            type="number"
            min={1}
            max={365}
            value={num}
            onChange={(e) => setNum(e.target.value)}
            placeholder="8"
            className="w-20"
          />
          <div className="flex gap-1">
            {UNITS.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs transition-colors",
                  selectedCls(unit === u),
                )}
              >
                {u}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={commit}
            className="rounded-md border border-accent bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground"
          >
            Guardar
          </button>
        </div>
      ) : null}
    </div>
  );
}
