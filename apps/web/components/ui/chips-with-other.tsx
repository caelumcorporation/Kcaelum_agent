"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";

// B1 · Grupo de chips multi-selección con opción "Otro" manual. Los chips
// estándar se envían como inputs checkbox (uncontrolled, defaultChecked); los
// custom se agregan vía un input inline y se envían como hidden inputs con el
// mismo `name`, de modo que la persistencia (array en la columna) no cambia.
export function ChipsWithOther({
  name,
  options,
  defaults,
  placeholder = "Escribe y Enter…",
}: {
  name: string;
  options: string[];
  defaults?: string[];
  placeholder?: string;
}) {
  // Defaults que no están en las opciones fijas → ya eran chips custom.
  const initialCustom = (defaults ?? []).filter((d) => !options.includes(d));
  const [custom, setCustom] = useState<string[]>(initialCustom);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  const chipBase =
    "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors";

  function commit() {
    const v = draft.trim();
    if (v && !options.includes(v) && !custom.includes(v)) {
      setCustom((c) => [...c, v]);
    }
    setDraft("");
    setAdding(false);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o} className="cursor-pointer">
          <input
            type="checkbox"
            name={name}
            value={o}
            defaultChecked={defaults?.includes(o)}
            className="peer sr-only"
          />
          <span
            className={cn(
              chipBase,
              "border-border bg-surface text-ink-muted peer-checked:border-accent peer-checked:bg-accent-glow peer-checked:text-accent",
            )}
          >
            {o}
          </span>
        </label>
      ))}

      {custom.map((c) => (
        <span
          key={c}
          className={cn(chipBase, "border-accent bg-accent-glow text-accent")}
        >
          <input type="hidden" name={name} value={c} />
          {c}
          <button
            type="button"
            onClick={() => setCustom((arr) => arr.filter((x) => x !== c))}
            className="ml-0.5 rounded-full p-0.5 hover:bg-accent/15"
            aria-label={`Quitar ${c}`}
          >
            <X className="size-3" aria-hidden="true" />
          </button>
        </span>
      ))}

      {adding ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              setDraft("");
              setAdding(false);
            }
          }}
          onBlur={commit}
          placeholder={placeholder}
          className="rounded-full border border-accent bg-surface px-3 py-1.5 text-xs text-ink outline-none focus:ring-2 focus:ring-accent/30"
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className={cn(
            chipBase,
            "border-dashed border-ink-faint text-ink-muted hover:border-accent hover:text-accent",
          )}
        >
          <Plus className="size-3" aria-hidden="true" />
          Otro
        </button>
      )}
    </div>
  );
}
