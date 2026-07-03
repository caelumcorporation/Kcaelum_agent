// ============================================================
// Tipos compartidos por los parsers del Importer Almendra v2.
//
// Cada parser de una sección del wizard es PURO (sin imports de Next ni
// Supabase) y devuelve un ParseResult discriminado. Esto los hace testeables
// de forma aislada y permite que la UI muestre un "detalle de parseo" uniforme
// (JSON resultante + warnings + líneas ignoradas) en todas las secciones.
// ============================================================

// Resultado canónico de un parser de sección.
//
//  - ok:true  → `parsed` trae la estructura tipada; `warnings` lista campos no
//               detectados o ambigüedades; `ignoredLines` lista las líneas del
//               pegado que no calzaron con ningún patrón (útil para depurar).
//  - ok:false → `error` explica por qué no se pudo parsear nada usable.
export type ParseResult<T> =
  | {
      ok: true;
      parsed: T;
      warnings: string[];
      ignoredLines: string[];
    }
  | { ok: false; error: string };

// ── Helpers de normalización compartidos ──

// Baja a minúsculas, quita acentos (NFKD + strip de marcas combinantes),
// elimina el prefijo "N°"/"Nº"/"No.", colapsa espacios y recorta. Se usa para
// comparar las etiquetas (labels) del formato key-value de Almendra contra los
// diccionarios canónicos de cada parser.
export function normalizeLabel(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // Quita SOLO el prefijo de "número" ("N°", "Nº", "No.") al inicio, anclado
    // a ^: si no se ancla, el patrón devora la "o" de "nombre"/"teléfono".
    .replace(/^n(?:[°º]|o\.)\s*/, "") // "N° Documento"/"No. Documento" → "documento"
    .replace(/\s+/g, " ")
    .trim();
}

// Quita lo que venga entre paréntesis al final del valor (ej.
// "14/01/1990 (36 años)" → "14/01/1990") y recorta. Almendra suele anexar la
// edad calculada, el peso relativo, etc. entre paréntesis.
export function stripParenSuffix(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

// Divide el texto pegado en líneas, normalizando saltos CRLF/CR/LF y
// descartando líneas en blanco. Devuelve además las líneas crudas (sin
// recortar) por si el caller las necesita.
export function splitLines(rawText: string): string[] {
  return rawText
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter((l) => l !== "");
}

// Intenta partir una línea "Etiqueta: valor" en [label, value]. Acepta ":" o
// "：" (dos puntos ancho completo). Devuelve null si la línea no tiene
// separador (es texto libre, no un par key-value).
export function splitKeyValue(line: string): [string, string] | null {
  const m = line.match(/^([^:：]+)[:：]\s*(.*)$/);
  if (!m) return null;
  const key = (m[1] ?? "").trim();
  const value = (m[2] ?? "").trim();
  if (key === "") return null;
  return [key, value];
}

// Convierte "14/01/1990" (DD/MM/AAAA) a ISO "1990-01-14". Valida el calendario
// real (rechaza 31/02, 29/02 no bisiesto, etc.). Devuelve null si no calza.
export function parseDdMmYyyy(raw: string): string | null {
  const m = stripParenSuffix(raw).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

// Extrae el primer número (acepta coma o punto decimal) de un texto libre, ej.
// "Peso meta: 80 kg" → 80, "11,69 %" → 11.69. Devuelve null si no hay número.
export function parseFirstNumber(raw: string): number | null {
  const m = raw.replace(/\s/g, "").match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0].replace(",", "."));
  return Number.isNaN(n) ? null : n;
}
