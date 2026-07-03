"use client";

import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { COUNTRIES, countryByCode } from "@/lib/geo";

// Combobox de país con bandera + búsqueda (estética KCAELUM v8). Persiste el
// código ISO2 en un <input type="hidden"> para los Server Actions / FormData.
// Componente controlado: el padre mantiene el valor (para coordinar con la
// ciudad dependiente).

type Props = {
  name: string;
  value: string;
  onValueChange: (code: string) => void;
  id?: string;
};

export function CountrySelect({ name, value, onValueChange, id }: Props) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const selected = countryByCode(value);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [query]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      // Foco al buscador al abrir.
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  function commit(code: string) {
    onValueChange(code);
    setOpen(false);
  }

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
        )}
      >
        <span className="flex items-center gap-2 truncate">
          {selected ? (
            <>
              <span aria-hidden="true">{selected.flag}</span>
              <span className="truncate">{selected.name}</span>
              <span className="font-mono text-xs text-ink-faint">
                {selected.code}
              </span>
            </>
          ) : (
            <span className="text-ink-faint">Selecciona país…</span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div className="absolute z-50 mt-1.5 w-full origin-top overflow-hidden rounded-xl border border-border bg-surface shadow-[0_22px_60px_-18px_rgba(26,23,20,0.3)] animate-[kc-menu-in_0.14s_cubic-bezier(0.22,1,0.36,1)]">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Search className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar país…"
              className="w-full bg-transparent text-sm text-foreground placeholder:text-ink-faint focus:outline-none"
            />
          </div>
          <div role="listbox" className="max-h-60 overflow-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-sm text-ink-faint">Sin resultados.</p>
            ) : (
              filtered.map((c) => {
                const isSel = c.code === value;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    onClick={() => commit(c.code)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                      isSel
                        ? "bg-accent-glow font-medium text-accent"
                        : "text-ink hover:bg-surface-soft",
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span aria-hidden="true">{c.flag}</span>
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono text-xs text-ink-faint">
                        {c.code}
                      </span>
                    </span>
                    {isSel ? (
                      <Check className="size-4 shrink-0 text-accent" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
