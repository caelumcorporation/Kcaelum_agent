import { NextResponse } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";
import { resolvePortalPatient } from "@/lib/portal/token";

// POST /api/portal/[token]/message — el paciente envía un mensaje a su nutri.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const patient = await resolvePortalPatient(token);
  if (!patient) {
    return NextResponse.json({ error: "Token inválido" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const text = String((body as { body?: unknown })?.body ?? "").trim();
  if (!text || text.length > 4000) {
    return NextResponse.json({ error: "Mensaje inválido" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase.from("portal_messages").insert({
    patient_id: patient.id,
    professional_id: patient.professional_id,
    sender: "patient",
    body: text,
  });
  if (error) {
    // Tolerante: si la tabla aún no existe (migración 0048 sin aplicar), avisa.
    return NextResponse.json(
      { error: "No se pudo enviar el mensaje" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
