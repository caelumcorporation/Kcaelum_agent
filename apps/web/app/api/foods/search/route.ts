import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import { searchUsda } from "@/lib/external-foods/usda";
import { searchOff } from "@/lib/external-foods/off";

// GET /api/foods/search?q=<texto>
//
// Busqueda unificada de alimentos:
//   1. Local (public.foods, con RLS: propios + comunidad + catalogo oficial).
//   2. En paralelo, USDA FoodData Central y Open Food Facts (APIs externas).
//
// Con q vacio (o < 2 chars) devuelve solo el catalogo local (browse), sin
// llamar a las APIs externas. Los resultados externos ya presentes en la BD
// local (mismo source+external_id) se omiten para no duplicar.
//
// Respuesta: { results: [{ ...food, isExternal }], cached, userId }

// Columnas locales que devolvemos (coinciden con la UI de resultados).
const LOCAL_COLUMNS =
  "id, name, category, calories_per_100g, protein_g, carbs_g, fat_g, " +
  "fiber_g, sugar_g, sodium_mg, source, visibility, external_id, " +
  "external_source_url, is_typical_peruvian, professional_id, " +
  "verified_by_professional_id";

// El cliente Supabase no tiene tipos generados, asi que tipamos la fila.
type LocalFoodRow = {
  id: string;
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  source: string;
  visibility: string;
  external_id: string | null;
  external_source_url: string | null;
  is_typical_peruvian: boolean | null;
  professional_id: string | null;
  verified_by_professional_id: string | null;
};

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

  const isSearch = q.length >= 2;

  // Filtro por base de datos de alimentos (multi-país, migración 0054).
  //   - Param `db` explícito (códigos separados por coma) tiene prioridad.
  //   - Si no, usamos las `active_food_databases` del nutri.
  //   - Los alimentos con data_source nulo (catálogo legado/CENAN) siempre
  //     se incluyen, para no vaciar el buscador.
  const dbParam = new URL(request.url).searchParams.get("db")?.trim();
  let activeDatabases: string[] | null = null;
  if (dbParam) {
    activeDatabases = dbParam
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
  } else {
    const { data: profRow } = await supabase
      .from("professionals")
      .select("active_food_databases")
      .eq("id", user.id)
      .maybeSingle();
    const value = (profRow as Record<string, unknown> | null)
      ?.active_food_databases;
    if (Array.isArray(value)) {
      activeDatabases = value.filter((v): v is string => typeof v === "string");
    }
  }

  // Construye la query local (RLS: propios + community/verified/official).
  function buildLocalQuery(withDbFilter: boolean) {
    let query = supabase
      .from("foods")
      .select(LOCAL_COLUMNS)
      .order("name", { ascending: true })
      .limit(isSearch ? 25 : 60);
    if (isSearch) {
      query = query.ilike("name", `%${q}%`);
    }
    if (
      withDbFilter &&
      activeDatabases != null &&
      activeDatabases.length > 0
    ) {
      const codes = activeDatabases
        .map((c) => c.replace(/[(),"]/g, ""))
        .join(",");
      // data_source ∈ activas  OR  data_source nulo (catálogo legado).
      query = query.or(`data_source.in.(${codes}),data_source.is.null`);
    }
    return query;
  }

  let { data: localRows, error: localErr } = await buildLocalQuery(true);
  // Tolerante: si la columna data_source aún no existe (migración 0054 sin
  // aplicar), reintentamos sin el filtro de base de datos.
  if (localErr) {
    const retry = await buildLocalQuery(false);
    localRows = retry.data;
    localErr = retry.error;
  }
  if (localErr) {
    return NextResponse.json(
      { error: "database_error", detail: localErr.message },
      { status: 500 },
    );
  }

  const local = (localRows ?? []) as unknown as LocalFoodRow[];
  const localResults = local.map((f) => ({ ...f, isExternal: false }));

  // Sin termino de busqueda: solo browse local, no tocamos APIs externas.
  if (!isSearch) {
    return NextResponse.json({
      results: localResults,
      cached: true,
      userId: user.id,
    });
  }

  // Externas en paralelo. Cada helper ya absorbe sus errores (devuelve []).
  const [usda, off] = await Promise.all([searchUsda(q), searchOff(q)]);

  // Dedup: no devolver un externo cuya (source, external_id) ya esta en local.
  const seen = new Set(
    local
      .filter((f) => f.external_id)
      .map((f) => `${f.source}:${f.external_id}`),
  );

  const externalResults = [...usda, ...off]
    .filter((f) => !seen.has(`${f.source}:${f.external_id}`))
    .map((f) => ({ ...f, isExternal: true }));

  return NextResponse.json({
    results: [...localResults, ...externalResults],
    cached: localResults.length > 0,
    userId: user.id,
  });
}
