import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Búsqueda global para el Command Palette (Cmd+K). Devuelve pacientes, planes
// y alimentos que coincidan. RLS aplica por la sesión del usuario.
export async function GET(request: NextRequest) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ patients: [], plans: [], foods: [] });
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ patients: [], plans: [], foods: [] });
  }

  const like = `%${q}%`;
  const [{ data: patients }, { data: plans }, { data: foods }] =
    await Promise.all([
      supabase
        .from("patients")
        .select("id, full_name")
        .eq("professional_id", user.id)
        .or(`full_name.ilike.${like},email.ilike.${like},phone.ilike.${like}`)
        .limit(6),
      supabase
        .from("meal_plans")
        .select("id, title, patient_id")
        .eq("professional_id", user.id)
        .ilike("title", like)
        .limit(6),
      supabase
        .from("foods")
        .select("id, name")
        .ilike("name", like)
        .limit(6),
    ]);

  return NextResponse.json({
    patients: (patients ?? []).map((p) => ({ id: p.id, name: p.full_name })),
    plans: (plans ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      patientId: p.patient_id,
    })),
    foods: (foods ?? []).map((f) => ({ id: f.id, name: f.name })),
  });
}
