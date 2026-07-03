// ============================================================
// Parser de la sección "Objetivos" de Almendra.
//
// Formato key-value en el sidebar de Almendra. El objetivo principal viene como
// "<Nombre del paciente> desea: <objetivo>", así que la etiqueta es dinámica:
// detectamos cualquier clave que termine en "desea" o sea "objetivo".
//
// Mapeo a public.patients: peso meta → target_weight_kg (columna real);
// objetivo + plazo + motivación + comentarios → se componen en un solo texto
// para la columna `goal` (no hay columna motivation_score).
// ============================================================

import {
  type ParseResult,
  normalizeLabel,
  splitLines,
  splitKeyValue,
  parseFirstNumber,
} from "./types";

export type ParsedGoals = {
  // Campos estructurados detectados (para el preview / detalle).
  objective?: string;
  motivation?: number; // 0..10 típicamente
  timeframe?: string; // "3 meses"
  target_weight_kg?: number;
  comments?: string;
  // Texto compuesto listo para escribir en patients.goal.
  goalText?: string;
};

export function parse(rawText: string): ParseResult<ParsedGoals> {
  const lines = splitLines(rawText);
  if (lines.length === 0) {
    return {
      ok: false,
      error: "Pega primero la sección de objetivos copiada de Almendra.",
    };
  }

  const parsed: ParsedGoals = {};
  const warnings: string[] = [];
  const ignoredLines: string[] = [];

  for (const line of lines) {
    const kv = splitKeyValue(line);
    if (!kv) {
      ignoredLines.push(line);
      continue;
    }
    const [rawKey, value] = kv;
    if (value.trim() === "") continue;
    const key = normalizeLabel(rawKey);

    if (key.endsWith("desea") || key === "objetivo" || key === "meta") {
      parsed.objective = value;
    } else if (key.startsWith("motivacion")) {
      const n = parseFirstNumber(value);
      if (n !== null) parsed.motivation = n;
    } else if (key.startsWith("plazo")) {
      parsed.timeframe = value;
    } else if (key.startsWith("peso meta") || key === "peso objetivo") {
      const n = parseFirstNumber(value);
      if (n !== null) parsed.target_weight_kg = n;
    } else if (key.startsWith("comentario") || key.startsWith("observacion")) {
      parsed.comments = value;
    } else {
      ignoredLines.push(line);
    }
  }

  // Compone el texto de `goal` con las piezas disponibles (omite las vacías).
  const pieces: string[] = [];
  if (parsed.objective) pieces.push(parsed.objective);
  if (parsed.timeframe) pieces.push(`Plazo: ${parsed.timeframe}`);
  if (parsed.motivation !== undefined)
    pieces.push(`Motivación: ${parsed.motivation}/10`);
  if (parsed.comments) pieces.push(parsed.comments);
  if (pieces.length > 0) parsed.goalText = pieces.join(" · ");

  if (!parsed.objective) warnings.push("No se detectó el objetivo principal.");
  if (parsed.target_weight_kg === undefined)
    warnings.push("No se detectó el peso meta.");

  const detected =
    Object.keys(parsed).filter((k) => k !== "goalText").length;
  if (detected === 0) {
    return {
      ok: false,
      error:
        "No se detectó ningún objetivo. Copia el bloque de objetivos (deseo, plazo, peso meta, etc.).",
    };
  }

  return { ok: true, parsed, warnings, ignoredLines };
}
