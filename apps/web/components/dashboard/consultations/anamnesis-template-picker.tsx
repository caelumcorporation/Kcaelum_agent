"use client";

import { useState } from "react";
import { Check, FileStack } from "lucide-react";

import { Select } from "@/components/ui/select";

export type PickerTemplate = {
  id: string;
  name: string;
  sections: string[];
  isDefault: boolean;
};

/**
 * Selector de plantilla de anamnesis del nutri. Al elegir una, muestra sus
 * secciones como guía/checklist para no olvidar las preguntas propias.
 */
export function AnamnesisTemplatePicker({
  templates,
}: {
  templates: PickerTemplate[];
}) {
  const initial = templates.find((t) => t.isDefault)?.id ?? "";
  const [selected, setSelected] = useState(initial);

  if (templates.length === 0) return null;

  const current = templates.find((t) => t.id === selected);

  return (
    <div className="mb-4 rounded-xl border border-border bg-surface-soft p-4">
      <div className="flex flex-wrap items-center gap-3">
        <FileStack className="size-4 text-accent" aria-hidden="true" />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Usar plantilla
        </span>
        <Select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="max-w-xs"
        >
          <option value="">Sin plantilla</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {t.isDefault ? " (default)" : ""}
            </option>
          ))}
        </Select>
      </div>

      {current && current.sections.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {current.sections.map((s, i) => (
            <li
              key={`${s}-${i}`}
              className="flex items-center gap-2 text-[12.5px] text-ink"
            >
              <Check className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
