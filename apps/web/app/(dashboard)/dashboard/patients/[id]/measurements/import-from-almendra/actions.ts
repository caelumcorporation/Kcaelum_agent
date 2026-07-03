"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  KCAELUM_COLUMNS,
  parseAlmendraPaste,
  type ParsedRow,
} from "@/lib/import/almendra-measurements";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type PreviewResult =
  | {
      ok: true;
      preview: ParsedRow[];
      mappedHeaders: { almendra: string; kcaelum: string }[];
      ignoredHeaders: string[];
      skippedRows: { rawLine: string; reason: string }[];
      duplicates: string[]; // fechas ISO duplicadas (ya en BD o repetidas en el pegado)
    }
  | { ok: false; error: string };

export type ConfirmResult =
  | { ok: true; inserted: number; skipped: number }
  | { ok: false; error: string };

// Verifica que el paciente exista y pertenezca al profesional logueado.
// La RLS de patients ya filtra por professional_id = auth.uid(): si la query
// no devuelve fila, o no es del nutri, o no existe.
async function assertOwnedPatient(
  supabase: ReturnType<typeof createClient>,
  patientId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("patients")
    .select("id")
    .eq("id", patientId)
    .maybeSingle();
  return Boolean(data);
}

export async function previewImport(
  patientId: string,
  rawText: string,
): Promise<PreviewResult> {
  if (!rawText.trim()) {
    return { ok: false, error: "Pega primero la tabla copiada de Almendra." };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  if (!(await assertOwnedPatient(supabase, patientId))) {
    return { ok: false, error: "Paciente no encontrado." };
  }

  const parsed = parseAlmendraPaste(rawText);

  // Fechas que se repiten dentro del mismo pegado.
  const seen = new Set<string>();
  const intraPasteDups = new Set<string>();
  for (const row of parsed.rows) {
    if (seen.has(row.measured_at)) intraPasteDups.add(row.measured_at);
    seen.add(row.measured_at);
  }

  // Fechas que ya existen en BD para este paciente.
  const bdDups = new Set<string>();
  const uniqueDates = [...seen];
  if (uniqueDates.length > 0) {
    const { data: existing } = await supabase
      .from("measurements")
      .select("measured_at")
      .eq("patient_id", patientId)
      .in("measured_at", uniqueDates);
    for (const row of existing ?? []) {
      const d = (row as { measured_at?: unknown }).measured_at;
      if (typeof d === "string") bdDups.add(d);
    }
  }

  const duplicates = [...new Set([...bdDups, ...intraPasteDups])].sort();

  return {
    ok: true,
    preview: parsed.rows,
    mappedHeaders: parsed.mappedHeaders,
    ignoredHeaders: parsed.ignoredHeaders,
    skippedRows: parsed.skippedRows,
    duplicates,
  };
}

export async function confirmImport(
  patientId: string,
  rows: ParsedRow[],
  skipDuplicates: boolean,
): Promise<ConfirmResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  if (!(await assertOwnedPatient(supabase, patientId))) {
    return { ok: false, error: "Paciente no encontrado." };
  }

  // Saneo defensivo: el cliente envía las filas, así que re-validamos la fecha
  // y solo copiamos columnas de la whitelist (nunca columnas arbitrarias).
  const safeRows = (Array.isArray(rows) ? rows : []).filter(
    (r) => r && typeof r.measured_at === "string" && ISO_DATE.test(r.measured_at),
  );

  if (safeRows.length === 0) {
    return { ok: false, error: "No hay filas válidas para importar." };
  }

  const rowDates = [...new Set(safeRows.map((r) => r.measured_at))];

  // Fechas ya existentes en BD entre las del pegado.
  const existingDates = new Set<string>();
  const { data: existing } = await supabase
    .from("measurements")
    .select("measured_at")
    .eq("patient_id", patientId)
    .in("measured_at", rowDates);
  for (const row of existing ?? []) {
    const d = (row as { measured_at?: unknown }).measured_at;
    if (typeof d === "string") existingDates.add(d);
  }

  let toInsert = safeRows;
  let skipped = 0;

  if (skipDuplicates) {
    toInsert = safeRows.filter((r) => !existingDates.has(r.measured_at));
    skipped = safeRows.length - toInsert.length;
  } else if (existingDates.size > 0) {
    // Sobrescribir: measurements no tiene índice único en (patient_id,
    // measured_at), así que no podemos hacer upsert con onConflict. En su
    // lugar borramos las mediciones existentes en esas fechas y reinsertamos.
    const { error: delError } = await supabase
      .from("measurements")
      .delete()
      .eq("patient_id", patientId)
      .in("measured_at", [...existingDates]);
    if (delError) {
      return {
        ok: false,
        error: `No se pudieron sobrescribir las mediciones existentes: ${delError.message}`,
      };
    }
  }

  if (toInsert.length === 0) {
    return { ok: true, inserted: 0, skipped };
  }

  const payloads = toInsert.map((r) => {
    const payload: Record<string, unknown> = {
      patient_id: patientId,
      measured_at: r.measured_at,
      source: "professional",
    };
    for (const col of KCAELUM_COLUMNS) {
      if (r.values && col in r.values) {
        const v = r.values[col];
        // Una celda vacía es null, nunca 0; respetamos lo que trae el parser.
        payload[col] = typeof v === "number" ? v : null;
      }
    }
    return payload;
  });

  const { error } = await supabase.from("measurements").insert(payloads);
  if (error) {
    return {
      ok: false,
      error: `No se pudieron insertar las mediciones: ${error.message}`,
    };
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);

  return { ok: true, inserted: toInsert.length, skipped };
}
