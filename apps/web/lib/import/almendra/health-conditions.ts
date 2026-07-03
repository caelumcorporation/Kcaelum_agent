// ============================================================
// Parser de la sección "Condiciones de salud" de Almendra.
//
// No existe tabla dedicada de diagnósticos/alergias/medicación (verificado:
// patients tiene columnas de texto libre, y patient_notes es el catch-all
// estructurado). Por eso esta sección NO mapea a columnas: limpia el texto
// pegado y lo deja listo para guardarse como una sola nota en patient_notes.
//
// El parser es deliberadamente conservador: preserva el texto tal cual (solo
// normaliza saltos de línea y recorta), y además detecta una lista de ítems
// para mostrar un resumen amigable en el preview.
// ============================================================

import { type ParseResult, splitLines } from "./types";

export type ParsedHealthConditions = {
  text: string; // texto limpio, listo para el cuerpo de la nota
  items: string[]; // líneas detectadas (para el resumen del preview)
};

export function parse(rawText: string): ParseResult<ParsedHealthConditions> {
  const lines = splitLines(rawText);
  if (lines.length === 0) {
    return {
      ok: false,
      error:
        "Pega primero las condiciones de salud (diagnósticos, alergias, medicación).",
    };
  }

  // Quita viñetas iniciales (-, •, *) para el resumen, sin alterar el texto.
  const items = lines.map((l) => l.replace(/^[-•*]\s*/, "").trim());

  return {
    ok: true,
    parsed: { text: lines.join("\n"), items },
    warnings: [],
    ignoredLines: [],
  };
}
