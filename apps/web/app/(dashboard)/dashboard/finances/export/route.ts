import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

// GET /dashboard/finances/export — exporta los movimientos (respetando RLS por
// professional_id) como CSV. Acepta los mismos filtros que la página:
// ?method=&status=&from=&to=

type JoinOne<T> = T | T[] | null;

type ExportRow = {
  paid_at: string | null;
  created_at: string;
  amount: number | string | null;
  currency: string | null;
  method: string | null;
  status: string | null;
  notes: string | null;
  patient_id: string | null;
  consultation_id: string | null;
  patients: JoinOne<{ full_name: string }>;
  consultations: JoinOne<{ type: string }>;
};

function joinValue<T>(value: JoinOne<T>): T | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) return value[0];
  return value;
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toNumber(value: number | string | null): number {
  if (value === null) return 0;
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? n : 0;
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { searchParams } = request.nextUrl;
  const method = searchParams.get("method") ?? "";
  const status = searchParams.get("status") ?? "";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  let query = supabase
    .from("payments")
    .select(
      "paid_at, created_at, amount, currency, method, status, notes, patient_id, consultation_id, patients(full_name), consultations(type)",
    )
    .order("paid_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(5000);

  if (method) query = query.eq("method", method);
  if (status) query = query.eq("status", status);
  if (from) query = query.gte("paid_at", `${from}T00:00:00`);
  if (to) query = query.lte("paid_at", `${to}T23:59:59`);

  const { data, error } = await query.returns<ExportRow[]>();
  const rows: ExportRow[] = error ? [] : (data ?? []);

  const header = [
    "Fecha",
    "Paciente",
    "Consulta",
    "Metodo",
    "Monto",
    "Moneda",
    "Estado",
    "Notas",
  ];

  const lines = [header.map(csvEscape).join(",")];

  for (const row of rows) {
    const patient = joinValue(row.patients);
    const consultation = joinValue(row.consultations);
    const date = row.paid_at ?? row.created_at;
    const fields = [
      date ? new Date(date).toISOString().slice(0, 10) : "",
      patient?.full_name ?? "",
      consultation?.type ?? "",
      row.method ?? "",
      toNumber(row.amount).toFixed(2),
      row.currency ?? "PEN",
      row.status ?? "",
      row.notes ?? "",
    ];
    lines.push(fields.map((f) => csvEscape(String(f))).join(","));
  }

  // BOM para que Excel respete UTF-8 (acentos en castellano).
  const csv = `﻿${lines.join("\r\n")}\r\n`;
  const filename = `movimientos-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
