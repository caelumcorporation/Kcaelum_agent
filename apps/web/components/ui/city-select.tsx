"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { PERU_CITIES } from "@/lib/geo";

// Selector de ciudad dependiente del país. Si el país es PE, ofrece un dropdown
// con las principales ciudades del Perú + "Otra ciudad…" (entrada libre). Para
// otros países, entrada libre directa (lista global sería demasiado pesada).
// Componente controlado: el padre mantiene el valor y lo resetea al cambiar país.
// Persiste el texto en un <input type="hidden"> para el FormData.

type Props = {
  name: string;
  country: string;
  value: string;
  onValueChange: (city: string) => void;
  id?: string;
};

export function CitySelect({ name, country, value, onValueChange, id }: Props) {
  const isPeru = country === "PE";

  // `free` = mostrar input de texto libre ("Otra ciudad"). Inicial: para no-PE
  // siempre libre; para PE libre solo si el valor inicial no está en la lista.
  const [free, setFree] = React.useState(
    isPeru ? value !== "" && !PERU_CITIES.includes(value) : true,
  );
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const mounted = React.useRef(false);

  // Al cambiar el país (no en el montaje), restablecer el modo: PE → dropdown,
  // otro → libre. El padre ya resetea el valor a "" en ese momento.
  React.useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setFree(!isPeru);
    setOpen(false);
  }, [isPeru]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // Entrada libre (otros países, o "Otra ciudad…" en PE).
  if (free) {
    return (
      <div className="space-y-1.5">
        <input type="hidden" name={name} value={value} />
        <Input
          id={id}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder="Escribe la ciudad"
          autoComplete="off"
        />
        {isPeru ? (
          <button
            type="button"
            onClick={() => {
              setFree(false);
              onValueChange("");
            }}
            className="font-mono text-[11px] text-accent hover:underline"
          >
            ← Elegir de la lista
          </button>
        ) : null}
      </div>
    );
  }

  // Dropdown de ciudades del Perú.
  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm text-foreground transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          open && "border-border-strong",
          !value && "text-ink-faint",
        )}
      >
        <span className="truncate">{value || "Selecciona ciudad…"}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute z-50 mt-1.5 max-h-60 w-full origin-top overflow-auto rounded-xl border border-border bg-surface p-1.5 shadow-[0_22px_60px_-18px_rgba(26,23,20,0.3)] animate-[kc-menu-in_0.14s_cubic-bezier(0.22,1,0.36,1)]"
        >
          {PERU_CITIES.map((c) => {
            const isSel = c === value;
            return (
              <button
                key={c}
                type="button"
                role="option"
                aria-selected={isSel}
                onClick={() => {
                  onValueChange(c);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  isSel
                    ? "bg-accent-glow font-medium text-accent"
                    : "text-ink hover:bg-surface-soft",
                )}
              >
                <span className="truncate">{c}</span>
                {isSel ? <Check className="size-4 shrink-0 text-accent" /> : null}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setFree(true);
              setOpen(false);
              onValueChange("");
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-3 py-2 text-left text-sm text-ink-muted transition-colors hover:bg-surface-soft"
          >
            Otra ciudad…
          </button>
        </div>
      ) : null}
    </div>
  );
}
