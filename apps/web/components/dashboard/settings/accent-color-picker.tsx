"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Presets canónicos del spec "Design Tokens · 03 · Acento por nutri": cada
// preset es el color DEEP; el bright se deriva en lib/branding.ts (un solo
// color → par deep/bright). Verde botánico es el default recomendado.
const PRESETS: { label: string; value: string }[] = [
  { label: "Verde botánico", value: "#1F4E3D" },
  { label: "Azul océano", value: "#1E3A5F" },
  { label: "Terracota", value: "#6E3A28" },
  { label: "Morado", value: "#3E2E63" },
  { label: "Coral", value: "#7A2E3E" },
];

function isHex(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v);
}

// Color picker de la marca: presets + hex custom. Escribe el valor final en un
// input oculto `accent_color` para que el server action lo lea.
export function AccentColorPicker({
  defaultValue,
}: {
  defaultValue: string;
}) {
  const initial = isHex(defaultValue) ? defaultValue.toUpperCase() : "#1F4E3D";
  const [value, setValue] = useState<string>(initial);

  return (
    <div className="space-y-3">
      <Label>Color de acento</Label>
      <input type="hidden" name="accent_color" value={value} />
      <div className="flex flex-wrap items-center gap-2.5">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setValue(p.value)}
            title={p.label}
            aria-label={p.label}
            className={cn(
              "size-9 rounded-full border-2 transition-transform hover:scale-105",
              value.toUpperCase() === p.value.toUpperCase()
                ? "border-ink ring-2 ring-ring ring-offset-2"
                : "border-border",
            )}
            style={{ backgroundColor: p.value }}
          />
        ))}
        <span
          className="size-9 rounded-full border-2 border-border"
          style={{ backgroundColor: isHex(value) ? value : "transparent" }}
          aria-hidden="true"
        />
      </div>
      <div className="flex items-center gap-3">
        <Input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value.trim())}
          placeholder="#1F4E3D"
          pattern="^#[0-9a-fA-F]{6}$"
          className="w-40 font-mono"
          aria-label="Color de acento (hex)"
        />
        {!isHex(value) ? (
          <span className="text-xs text-ink-faint">
            Usa formato #RRGGBB
          </span>
        ) : null}
      </div>
    </div>
  );
}
