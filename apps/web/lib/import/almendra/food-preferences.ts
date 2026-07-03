// ============================================================
// Parser de la sección "Preferencias alimentarias" de Almendra.
//
// Cubre "Alimentos preferidos", "Alimentos rechazados", "Alergias
// alimentarias" y "Estilo de vida". Igual que condiciones de salud: no hay
// tabla dedicada, así que el texto se limpia y se guarda como una sola nota en
// patient_notes. Conservamos el texto crudo y extraemos los ítems para el
// resumen del preview.
// ============================================================

import { type ParseResult, splitLines } from "./types";

export type ParsedFoodPreferences = {
  text: string;
  items: string[];
};

export function parse(rawText: string): ParseResult<ParsedFoodPreferences> {
  const lines = splitLines(rawText);
  if (lines.length === 0) {
    return {
      ok: false,
      error:
        "Pega primero las preferencias alimentarias (preferidos, rechazados, alergias).",
    };
  }

  const items = lines.map((l) => l.replace(/^[-•*]\s*/, "").trim());

  return {
    ok: true,
    parsed: { text: lines.join("\n"), items },
    warnings: [],
    ignoredLines: [],
  };
}
