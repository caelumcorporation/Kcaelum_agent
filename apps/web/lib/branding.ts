import type { CSSProperties } from "react";

// Helpers para aplicar el branding per-nutri (migración 0028) en runtime.
// El accent_color se inyecta como CSS vars en el subárbol; el tema dark vía
// clase .dark; la fuente display vía override de --font-display.

const DEFAULT_ACCENT = "#1F4E3D";

function hexToRgba(hex: string, alpha: number): string {
  const m = hex.replace("#", "");
  const full =
    m.length === 3
      ? m
          .split("")
          .map((c) => c + c)
          .join("")
      : m;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return `rgba(31,78,61,${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Aclara/oscurece levemente un hex para derivar el accent-bright.
function shiftLightness(hex: string, amount: number): string {
  const m = hex.replace("#", "");
  const full =
    m.length === 3
      ? m
          .split("")
          .map((c) => c + c)
          .join("")
      : m;
  const clamp = (n: number) => Math.max(0, Math.min(255, n));
  const r = clamp(parseInt(full.slice(0, 2), 16) + amount);
  const g = clamp(parseInt(full.slice(2, 4), 16) + amount);
  const b = clamp(parseInt(full.slice(4, 6), 16) + amount);
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Devuelve un objeto de estilo con las CSS vars del accent, o {} si es el
// default (no hace falta inyectar nada).
export function accentStyle(
  accentColor?: string | null,
): CSSProperties {
  if (!accentColor || accentColor.toUpperCase() === DEFAULT_ACCENT) return {};
  // El nutri elige UN color → de ahí se derivan los dos tokens del par:
  // --accent-deep (el color tal cual, para gradientes/cards destacadas) y
  // --accent-bright (aclarado, para líneas/texto/íconos activos).
  const style: Record<string, string> = {
    "--accent": accentColor,
    "--accent-deep": accentColor,
    "--accent-bright": shiftLightness(accentColor, 24),
    "--accent-glow": hexToRgba(accentColor, 0.1),
  };
  return style as CSSProperties;
}

export type AppTheme = "cream" | "dark";
export type DisplayFont =
  | "big-shoulders"
  | "fraunces"
  | "editorial-new"
  | "dm-serif";
