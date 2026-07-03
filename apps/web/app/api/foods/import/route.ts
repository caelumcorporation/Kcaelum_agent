import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// POST /api/foods/import
//
// Persiste (cache lazy) un alimento externo (USDA / OFF) en la BD del nutri.
// Body: el objeto MappedExternalFood devuelto por /api/foods/search.
//
// Si el nutri ya importo ese (source, external_id), devuelve el existente en
// vez de duplicar. Respuesta: { ok: true, id, wasNew }.

const ALLOWED_SOURCES = new Set(["usda", "off"]);

type ImportBody = {
  name?: string;
  category?: string;
  calories_per_100g?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number | null;
  sugar_g?: number | null;
  sodium_mg?: number | null;
  saturated_fat_g?: number | null;
  vitamin_d_iu?: number | null;
  vitamin_b12_ug?: number | null;
  iron_mg?: number | null;
  calcium_mg?: number | null;
  magnesium_mg?: number | null;
  zinc_mg?: number | null;
  omega3_g?: number | null;
  source?: string;
  external_id?: string;
  external_source_url?: string;
};

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body.name || !body.source || !ALLOWED_SOURCES.has(body.source)) {
    return NextResponse.json(
      { error: "invalid_food", detail: "name y source (usda|off) requeridos" },
      { status: 400 },
    );
  }

  // Evitar duplicar: si ya importo este externo, devolver el existente.
  if (body.external_id) {
    const { data: existing } = await supabase
      .from("foods")
      .select("id")
      .eq("professional_id", user.id)
      .eq("source", body.source)
      .eq("external_id", body.external_id)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ ok: true, id: existing.id, wasNew: false });
    }
  }

  const payload = {
    professional_id: user.id,
    name: body.name,
    category: body.category ?? "otros",
    calories_per_100g: body.calories_per_100g ?? 0,
    protein_g: body.protein_g ?? 0,
    carbs_g: body.carbs_g ?? 0,
    fat_g: body.fat_g ?? 0,
    fiber_g: body.fiber_g ?? null,
    sugar_g: body.sugar_g ?? null,
    sodium_mg: body.sodium_mg ?? null,
    saturated_fat_g: body.saturated_fat_g ?? null,
    vitamin_d_iu: body.vitamin_d_iu ?? null,
    vitamin_b12_ug: body.vitamin_b12_ug ?? null,
    iron_mg: body.iron_mg ?? null,
    calcium_mg: body.calcium_mg ?? null,
    magnesium_mg: body.magnesium_mg ?? null,
    zinc_mg: body.zinc_mg ?? null,
    omega3_g: body.omega3_g ?? null,
    source: body.source,
    external_id: body.external_id ?? null,
    external_source_url: body.external_source_url ?? null,
    visibility: "private",
  };

  const { data: inserted, error } = await supabase
    .from("foods")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "database_error", detail: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, id: inserted.id, wasNew: true });
}
