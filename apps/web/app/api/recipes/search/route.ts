import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// GET /api/recipes/search?q=<texto>
//
// Busca recetas visibles para el nutri (RLS: propias + comunidad/verificadas/
// oficiales). Con q vacío devuelve las más recientes. Pensado para el selector
// "Agregar receta" del editor de planes.
//
// Respuesta: { results: [{ id, name, category, servings, visibility }] }

export async function GET(request: NextRequest) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let query = supabase
    .from("recipes")
    .select("id, name, category, servings, visibility")
    .order("created_at", { ascending: false })
    .limit(20);
  if (q.length >= 2) {
    query = query.ilike("name", `%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "database_error", detail: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ results: data ?? [] });
}
