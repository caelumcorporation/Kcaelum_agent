import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";

// GET /api/public/v1/patients
//
// API pública de KCAELUM. Devuelve la lista de pacientes del profesional dueño
// de la clave API enviada.
//
// Auth: header `Authorization: Bearer <api_key>`.
//   - Se hashea la clave recibida (sha256) y se busca el key_hash en
//     professional_api_keys (vía service-role para bypassear RLS).
//   - Si existe, no está expirada y el scope incluye patients:read → 200.
//   - En cualquier otro caso → 401.
//
// Respuesta 200:
//   { professional_id, count, patients: [ { id, full_name, ... } ] }

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function extractBearer(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim();
  return token && token.length > 0 ? token : null;
}

function unauthorized(detail: string) {
  return NextResponse.json({ error: "unauthorized", detail }, { status: 401 });
}

export async function GET(request: NextRequest) {
  const apiKey = extractBearer(request);
  if (!apiKey) {
    return unauthorized(
      "Falta el header Authorization: Bearer <api_key>.",
    );
  }

  const supabase = createServiceClient();

  const { data: keyRow, error: keyErr } = await supabase
    .from("professional_api_keys")
    .select("id, professional_id, scopes, expires_at")
    .eq("key_hash", sha256(apiKey))
    .maybeSingle();

  if (keyErr) {
    return NextResponse.json(
      { error: "database_error", detail: keyErr.message },
      { status: 500 },
    );
  }

  // Mensaje genérico para no filtrar si la clave existe o no.
  if (!keyRow) {
    return unauthorized("Clave API inválida.");
  }

  // ¿Expirada?
  if (keyRow.expires_at) {
    const exp = new Date(keyRow.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      return unauthorized("Clave API expirada.");
    }
  }

  // ¿Tiene el scope requerido? (scopes null/vacío → solo lectura por defecto)
  const scopes = Array.isArray(keyRow.scopes) ? keyRow.scopes : [];
  if (scopes.length > 0 && !scopes.includes("patients:read")) {
    return unauthorized("La clave no tiene el permiso patients:read.");
  }

  // Registrar el último uso (best-effort, no bloquea la respuesta si falla).
  await supabase
    .from("professional_api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", keyRow.id);

  const { data: patients, error: patientsErr } = await supabase
    .from("patients")
    .select(
      "id, full_name, email, phone, whatsapp_number, gender, goal, active, last_activity_at, created_at",
    )
    .eq("professional_id", keyRow.professional_id)
    .order("created_at", { ascending: false });

  if (patientsErr) {
    return NextResponse.json(
      { error: "database_error", detail: patientsErr.message },
      { status: 500 },
    );
  }

  const rows = patients ?? [];

  return NextResponse.json({
    professional_id: keyRow.professional_id,
    count: rows.length,
    patients: rows.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      whatsapp_number: p.whatsapp_number,
      gender: p.gender,
      goal: p.goal,
      active: p.active,
      last_activity_at: p.last_activity_at,
      created_at: p.created_at,
    })),
  });
}
