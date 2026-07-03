"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import Papa from "papaparse";
import * as XLSX from "xlsx";

import { createClient } from "@/lib/supabase/server";
import {
  cleanText,
  normDate,
  normGender,
  normGoal,
  normNumber,
  presetBySource,
  type ImportSource,
  type PatientField,
} from "@/lib/import/presets";

export type ParsedFile =
  | { ok: true; headers: string[]; rows: Record<string, unknown>[]; totalRows: number }
  | { ok: false; message: string };

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 500;

// 2.2 — Parsea el archivo subido (CSV / XLSX / XLS) → headers + filas objeto.
export async function parseImportFile(formData: FormData): Promise<ParsedFile> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "No se recibió ningún archivo." };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, message: "El archivo supera los 5 MB." };
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();

  let rows: Record<string, unknown>[];
  try {
    if (name.endsWith(".csv")) {
      const parsed = Papa.parse<Record<string, unknown>>(buf.toString("utf-8"), {
        header: true,
        skipEmptyLines: true,
      });
      rows = parsed.data;
    } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const wb = XLSX.read(buf, { type: "buffer" });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) return { ok: false, message: "El archivo está vacío." };
      const sheet = wb.Sheets[sheetName];
      if (!sheet) return { ok: false, message: "El archivo está vacío." };
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
        raw: false,
      });
    } else {
      return {
        ok: false,
        message: "Formato no soportado. Usa CSV, XLSX o XLS.",
      };
    }
  } catch {
    return { ok: false, message: "No se pudo leer el archivo." };
  }

  if (rows.length === 0) {
    return { ok: false, message: "El archivo no tiene filas de datos." };
  }

  // Cabeceras = claves de la primera fila (preservan orden de columnas).
  const headers = Object.keys(rows[0] ?? {}).filter((h) => h.trim() !== "");

  return {
    ok: true,
    headers,
    rows: rows.slice(0, MAX_ROWS),
    totalRows: rows.length,
  };
}

export type ImportPayload = {
  source: ImportSource;
  fileName: string | null;
  columnMap: Record<string, PatientField | "">;
  rows: Record<string, unknown>[];
  excluded: number[];
  dedupBy: "email" | "whatsapp" | "both" | "none";
};

export type ImportResult =
  | {
      ok: true;
      imported: number;
      skipped: number;
      errors: number;
      errorDetail: { row: number; reason: string }[];
    }
  | { ok: false; message: string };

// Mapea una fila cruda → campos de paciente normalizados.
function mapRow(
  row: Record<string, unknown>,
  columnMap: Record<string, PatientField | "">,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [header, field] of Object.entries(columnMap)) {
    if (!field) continue;
    const raw = row[header];
    switch (field) {
      case "gender":
        out.gender = normGender(raw);
        break;
      case "goal":
        out.goal = normGoal(raw);
        break;
      case "initial_weight_kg":
      case "height_cm":
      case "target_weight_kg":
        out[field] = normNumber(raw);
        break;
      case "birth_date":
        out.birth_date = normDate(raw);
        break;
      case "notes":
        out.notes = cleanText(raw, 5000);
        break;
      default:
        out[field] = cleanText(raw, 300);
    }
  }
  return out;
}

// 2.4 — Valida + dedup + import.
export async function importPatients(
  payload: ImportPayload,
): Promise<ImportResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Sesión no válida." };

  const preset = presetBySource(payload.source);
  const excluded = new Set(payload.excluded);

  // Mapear todas las filas; recolectar válidas (con full_name) y errores.
  const candidatos: { idx: number; data: Record<string, unknown> }[] = [];
  const errorDetail: { row: number; reason: string }[] = [];
  payload.rows.forEach((row, idx) => {
    if (excluded.has(idx)) return;
    const mapped = mapRow(row, payload.columnMap);
    const fullName = mapped.full_name;
    if (!fullName || typeof fullName !== "string") {
      errorDetail.push({ row: idx + 1, reason: "Falta nombre completo" });
      return;
    }
    candidatos.push({ idx, data: mapped });
  });

  // Dedup contra pacientes existentes del nutri (por email / whatsapp).
  const emails = new Set<string>();
  const whatsapps = new Set<string>();
  if (payload.dedupBy !== "none") {
    const { data: existentes } = await supabase
      .from("patients")
      .select("email, whatsapp_number");
    for (const p of existentes ?? []) {
      if (p.email) emails.add(String(p.email).toLowerCase());
      if (p.whatsapp_number) whatsapps.add(String(p.whatsapp_number));
    }
  }

  const dedupByEmail = payload.dedupBy === "email" || payload.dedupBy === "both";
  const dedupByWsp =
    payload.dedupBy === "whatsapp" || payload.dedupBy === "both";

  const aInsertar: Record<string, unknown>[] = [];
  let skipped = 0;
  for (const c of candidatos) {
    const email = c.data.email ? String(c.data.email).toLowerCase() : null;
    const wsp = c.data.whatsapp_number ? String(c.data.whatsapp_number) : null;

    const dupEmail = dedupByEmail && email != null && emails.has(email);
    const dupWsp = dedupByWsp && wsp != null && whatsapps.has(wsp);
    if (dupEmail || dupWsp) {
      skipped++;
      continue;
    }
    // Dedup dentro del lote también.
    if (email) emails.add(email);
    if (wsp) whatsapps.add(wsp);

    aInsertar.push({
      ...c.data,
      professional_id: user.id,
      imported_from: payload.source,
      imported_at: new Date().toISOString(),
    });
  }

  let imported = 0;
  let insertedIds: string[] = [];
  if (aInsertar.length > 0) {
    const { data: inserted, error } = await supabase
      .from("patients")
      .insert(aInsertar)
      .select("id");
    if (error) {
      return {
        ok: false,
        message: `No se pudieron insertar los pacientes: ${error.message}`,
      };
    }
    insertedIds = (inserted ?? []).map((p) => p.id as string);
    imported = insertedIds.length;
  }

  // Tag de origen "Migrado · <Plataforma>" en cada paciente importado.
  if (imported > 0) {
    const tagName = `Migrado · ${preset?.name ?? "Importación"}`;
    let tagId: string | null = null;
    const { data: existingTag } = await supabase
      .from("patient_tag_catalog")
      .select("id")
      .eq("name", tagName)
      .maybeSingle();
    if (existingTag) {
      tagId = existingTag.id as string;
    } else {
      const { data: newTag } = await supabase
        .from("patient_tag_catalog")
        .insert({ professional_id: user.id, name: tagName, color: "#6B7280" })
        .select("id")
        .single();
      tagId = (newTag?.id as string) ?? null;
    }
    if (tagId) {
      await supabase
        .from("patient_tag_assignments")
        .insert(insertedIds.map((pid) => ({ patient_id: pid, tag_id: tagId })));
    }
  }

  // Registro de la importación (auditoría).
  await supabase.from("patient_imports").insert({
    professional_id: user.id,
    source: payload.source,
    file_name: payload.fileName,
    total_rows: payload.rows.length,
    imported_rows: imported,
    skipped_rows: skipped,
    error_rows: errorDetail.length,
    metadata: { dedupBy: payload.dedupBy },
  });

  revalidatePath("/dashboard/patients");

  return {
    ok: true,
    imported,
    skipped,
    errors: errorDetail.length,
    errorDetail: errorDetail.slice(0, 50),
  };
}
