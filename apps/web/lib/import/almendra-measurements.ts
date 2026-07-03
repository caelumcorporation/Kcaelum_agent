// ============================================================
// Parser puro para importar mediciones pegadas desde Almendra.
//
// Almendra (competidor SaaS) no exporta mediciones a CSV/XLSX, pero su ficha
// del paciente muestra una tabla HTML con el histórico. El nutri selecciona la
// tabla (Ctrl+A), la copia (Ctrl+C) y la pega en Kcaelum: al copiar una tabla
// HTML, el portapapeles entrega TSV (columnas separadas por tabs, filas por
// saltos de línea). Este módulo convierte ese TSV en filas listas para
// insertar en public.measurements.
//
// Es deliberadamente PURO: sin imports de Next ni Supabase, para poder testear
// el parseo de forma aislada. Las Server Actions lo consumen.
// ============================================================

// Las 16 columnas de measurements que sí importamos (measured_at va aparte).
export type KcaelumColumn =
  | "weight_kg"
  | "body_fat_percent"
  | "muscle_mass_kg"
  | "waist_cm"
  | "hip_cm"
  | "arm_cm"
  | "biceps_flexed_cm"
  | "thigh_cm"
  | "subscapular_skinfold_mm"
  | "triceps_skinfold_mm"
  | "biceps_skinfold_mm"
  | "abdominal_skinfold_mm"
  | "supraspinal_skinfold_mm"
  | "thigh_skinfold_mm"
  | "calf_skinfold_mm"
  | "suprailiac_skinfold_mm";

// Lista canónica de columnas mapeables (sirve de whitelist en las actions:
// nunca escribimos a una columna fuera de este conjunto).
export const KCAELUM_COLUMNS: readonly KcaelumColumn[] = [
  "weight_kg",
  "body_fat_percent",
  "muscle_mass_kg",
  "waist_cm",
  "hip_cm",
  "arm_cm",
  "biceps_flexed_cm",
  "thigh_cm",
  "subscapular_skinfold_mm",
  "triceps_skinfold_mm",
  "biceps_skinfold_mm",
  "abdominal_skinfold_mm",
  "supraspinal_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
  "suprailiac_skinfold_mm",
] as const;

export type ParsedRow = {
  measured_at: string; // ISO date YYYY-MM-DD
  values: Partial<Record<KcaelumColumn, number | null>>;
  warnings: string[]; // ej. "celda 'Peso (kg)' no es número válido: 'abc'"
};

export type ParseResult = {
  rows: ParsedRow[];
  mappedHeaders: { almendra: string; kcaelum: string }[];
  ignoredHeaders: string[];
  skippedRows: { rawLine: string; reason: string }[];
};

// Diccionario canónico: header de Almendra YA NORMALIZADO → columna Kcaelum.
// La normalización (minúsculas, sin acentos, sin sufijo de unidad) se aplica
// igual a las claves de aquí y a los headers pegados antes de comparar.
const CANONICAL: Record<string, KcaelumColumn> = {
  peso: "weight_kg",
  "porcentaje de grasa": "body_fat_percent",
  "masa magra": "muscle_mass_kg",
  "perimetro de la cintura": "waist_cm",
  "perimetro de la cadera": "hip_cm",
  "perimetro del brazo relajado": "arm_cm",
  "perimetro del brazo en flexion": "biceps_flexed_cm",
  "perimetro medio del muslo": "thigh_cm",
  "pliegue cutaneo subescapular": "subscapular_skinfold_mm",
  "pliegue cutaneo tricipital": "triceps_skinfold_mm",
  "pliegue cutaneo bicipital": "biceps_skinfold_mm",
  "pliegue cutaneo abdominal": "abdominal_skinfold_mm",
  "pliegue cutaneo supraespinal": "supraspinal_skinfold_mm",
  "pliegue cutaneo de muslo anterior": "thigh_skinfold_mm",
  "pliegue cutaneo de la pierna": "calf_skinfold_mm",
  "pliegue cutaneo de cresta iliaca": "suprailiac_skinfold_mm",
};

// Baja a minúsculas, quita acentos (NFKD + strip de marcas combinantes),
// elimina el sufijo de unidad entre paréntesis al final ((mm), (cm), (%),
// (kg)) y colapsa espacios. Comparación exacta luego contra CANONICAL.
function normalizeHeader(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

// DD/MM/YYYY estricto → ISO YYYY-MM-DD. Devuelve null si no calza o si la
// fecha no existe en el calendario (ej. 31/02/2026).
function parseAlmendraDate(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, dStr, moStr, yStr] = m;
  if (!dStr || !moStr || !yStr) return null;
  const day = Number(dStr);
  const month = Number(moStr);
  const year = Number(yStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Validación de calendario real (rechaza 31/04, 29/02 no bisiesto, etc.).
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

// Resultado de parsear una celda numérica: null (vacía), un número, o el
// centinela "invalid" (texto no numérico → genera warning, se guarda null).
type CellResult = number | null | { invalid: true };

// Acepta coma o punto como separador decimal (11,69 y 11.69 válidos).
function parseNumberCell(raw: string): CellResult {
  const t = raw.trim();
  if (t === "") return null;
  const n = parseFloat(t.replace(/\s/g, "").replace(",", "."));
  if (Number.isNaN(n)) return { invalid: true };
  return n;
}

export function parseAlmendraPaste(rawText: string): ParseResult {
  const result: ParseResult = {
    rows: [],
    mappedHeaders: [],
    ignoredHeaders: [],
    skippedRows: [],
  };

  const lines = rawText.split(/\r\n|\n|\r/);

  // Primera línea no vacía = header.
  let headerIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if ((lines[i] ?? "").trim() !== "") {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    result.skippedRows.push({
      rawLine: "",
      reason:
        "El texto pegado está vacío. Copia la tabla de Almendra incluyendo el encabezado.",
    });
    return result;
  }

  const headerLine = lines[headerIdx] ?? "";
  const headerCells = headerLine.split("\t");
  const normalizedHeaders = headerCells.map(normalizeHeader);

  // Sin columna "fecha" en la primera línea → el usuario pegó sin header.
  const fechaIndex = normalizedHeaders.findIndex((h) => h === "fecha");
  if (fechaIndex === -1) {
    result.skippedRows.push({
      rawLine: headerLine,
      reason:
        "No se detectó la columna 'Fecha' en la primera línea. Copia la tabla incluyendo el header.",
    });
    return result;
  }

  // measured_at se reporta como columna mapeada (cuenta para el resumen).
  result.mappedHeaders.push({ almendra: "Fecha", kcaelum: "measured_at" });

  // Mapa índice-de-columna → columna Kcaelum (solo las reconocidas).
  const colMap: { index: number; col: KcaelumColumn }[] = [];
  headerCells.forEach((rawCell, idx) => {
    if (idx === fechaIndex) return;
    const norm = normalizedHeaders[idx] ?? "";
    const col = CANONICAL[norm];
    if (col) {
      colMap.push({ index: idx, col });
      result.mappedHeaders.push({ almendra: rawCell.trim(), kcaelum: col });
    } else {
      result.ignoredHeaders.push(rawCell.trim());
    }
  });

  // Filas de datos.
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (line.trim() === "") continue; // líneas en blanco se ignoran en silencio

    const cells = line.split("\t");
    const dateRaw = cells[fechaIndex] ?? "";
    const measuredAt = parseAlmendraDate(dateRaw);
    if (!measuredAt) {
      result.skippedRows.push({
        rawLine: line,
        reason: `Fecha inválida o ausente: "${dateRaw.trim()}". Se esperaba formato DD/MM/AAAA.`,
      });
      continue;
    }

    const values: Partial<Record<KcaelumColumn, number | null>> = {};
    const warnings: string[] = [];
    let hasValue = false;

    for (const { index, col } of colMap) {
      const cellRaw = cells[index] ?? "";
      const parsed = parseNumberCell(cellRaw);
      if (typeof parsed === "object" && parsed !== null) {
        // Texto no numérico: warning y se guarda null (nunca 0).
        const headerName = (headerCells[index] ?? "").trim();
        warnings.push(
          `celda '${headerName}' no es número válido: '${cellRaw.trim()}'`,
        );
        values[col] = null;
      } else {
        values[col] = parsed;
        if (parsed !== null) hasValue = true;
      }
    }

    // Fila con fecha pero sin ningún valor numérico → se descarta.
    if (!hasValue) {
      result.skippedRows.push({
        rawLine: line,
        reason: "Fila sin valores numéricos (solo fecha). Se descartó.",
      });
      continue;
    }

    result.rows.push({ measured_at: measuredAt, values, warnings });
  }

  return result;
}
