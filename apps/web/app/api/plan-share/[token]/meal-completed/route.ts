import { NextResponse, type NextRequest } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";

// POST /api/plan-share/[token]/meal-completed
//
// Endpoint público (sin auth) del HTML compartible. Registra una comida como
// cumplida. El token actúa como credencial: la RPC mark_meal_completed_via_token
// (SECURITY DEFINER) valida que el token esté activo y que la comida pertenezca
// al plan antes de insertar en meal_logs.
//
// Body: { meal_id: string, completed_at?: ISO }

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  let body: { meal_id?: string; completed_at?: string };
  try {
    body = (await request.json()) as { meal_id?: string; completed_at?: string };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body.meal_id || typeof body.meal_id !== "string") {
    return NextResponse.json({ error: "missing_meal_id" }, { status: 400 });
  }

  const completedAt =
    typeof body.completed_at === "string" && body.completed_at.trim() !== ""
      ? body.completed_at
      : new Date().toISOString();

  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("mark_meal_completed_via_token", {
    p_token: token,
    p_meal_id: body.meal_id,
    p_completed_at: completedAt,
  });

  if (error) {
    // La RPC lanza excepción si el token es inválido o la comida no pertenece.
    return NextResponse.json(
      { error: "invalid_token_or_meal", detail: error.message },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, log_id: data });
}
