import { NextResponse, type NextRequest } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

// Cron diario: ejecuta el hard delete de las cuentas cuyo grace period de 30
// días ya venció. Auth por CRON_SECRET (Vercel manda Authorization: Bearer).
// La RPC corre con service-role (SUPABASE_SECRET_KEY): borra auth.users y el
// cascade limpia professionals + todo lo asociado.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET no configurado." },
      { status: 503 },
    );
  }
  const auth = request.headers.get("authorization") ?? "";
  if (auth.replace(/^Bearer\s+/i, "").trim() !== secret) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "SUPABASE_SECRET_KEY no configurado." },
      { status: 503 },
    );
  }

  const { data, error } = await supabase.rpc(
    "execute_pending_account_deletions",
  );

  if (error) {
    console.error("[cron/process-deletions] error:", error);
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    deleted_count: data?.[0]?.deleted_count ?? 0,
    timestamp: data?.[0]?.deleted_at ?? new Date().toISOString(),
  });
}
