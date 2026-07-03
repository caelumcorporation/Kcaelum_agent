"use client";

import { useState, type ComponentProps } from "react";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// B6 · Textarea con botones de relleno rápido (ej. "Ninguno", "No aplica") para
// campos clínicos que suelen quedar vacíos. Controla el valor internamente
// (sembrado desde defaultValue) y lo envía bajo el `name` recibido por props.
export function TextareaWithQuickFill({
  quickFills,
  defaultValue,
  className,
  ...props
}: Omit<ComponentProps<typeof Textarea>, "value" | "onChange"> & {
  quickFills: string[];
}) {
  const [value, setValue] = useState(
    typeof defaultValue === "string" ? defaultValue : "",
  );

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        {quickFills.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setValue(q)}
            className={cn(
              "rounded-md border px-2 py-1 text-[11px] transition-colors",
              value === q
                ? "border-accent bg-accent-glow text-accent"
                : "border-border bg-surface text-ink-muted hover:border-accent hover:text-accent",
            )}
          >
            {q}
          </button>
        ))}
      </div>
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={className}
        {...props}
      />
    </div>
  );
}
