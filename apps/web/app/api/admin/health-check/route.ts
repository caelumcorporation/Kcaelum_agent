import { NextResponse, type NextRequest } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

// Endpoint protegido de diagnóstico. Auth por bearer token (ADMIN_HEALTH_TOKEN).
// Devuelve counts de las tablas clave + diff entre auth.users y professionals
// para detectar usuarios huérfanos (trigger handle_new_user no disparó).
export async function GET(request: NextRequest) {
  const expected = process.env.ADMIN_HEALTH_TOKEN;
  if (!expected) {
    return NextResponse.json(
      { error: "ADMIN_HEALTH_TOKEN no configurado en el servidor." },
      { status: 503 },
    );
  }

  const auth = request.headers.get("authorization") ?? "";
  const token =
    auth.replace(/^Bearer\s+/i, "").trim() ||
    new URL(request.url).searchParams.get("token") ||
    "";
  if (token !== expected) {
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

  const tableCount = async (table: string): Promise<number | null> => {
    const { count, error } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true });
    return error ? null : (count ?? 0);
  };

  const [
    professionals,
    patients,
    plans,
    consultations,
    payments,
  ] = await Promise.all([
    tableCount("professionals"),
    tableCount("patients"),
    tableCount("meal_plans"),
    tableCount("consultations"),
    tableCount("payments"),
  ]);

  const { data: userCountData } = await supabase.rpc("admin_user_count");
  const authUsers =
    typeof userCountData === "number" ? userCountData : Number(userCountData ?? 0);

  const orphans =
    authUsers != null && professionals != null
      ? authUsers - professionals
      : null;

  return NextResponse.json({
    checked_at: new Date().toISOString(),
    auth_users: authUsers,
    professionals,
    orphan_professionals: orphans,
    patients,
    plans,
    consultations,
    payments,
    healthy: orphans === 0,
  });
}
