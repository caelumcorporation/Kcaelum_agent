import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { fetchOffByBarcode } from "@/lib/external-foods/off";

// GET /api/foods/by-barcode/[barcode]
//
// Lookup de un producto por su código de barras (EAN/UPC) contra Open Food
// Facts, con caché comunitario y crowdsourcing:
//
//   - Si el alimento ya existe en la BD como entrada comunitaria (source='off',
//     professional_id null), suma +1 a scan_count y dispara la auto-promoción
//     de visibilidad. Devuelve { food, wasNew: false }.
//   - Si no existe, consulta OFF. Si lo encuentra, lo inserta como alimento
//     COMUNITARIO compartido (professional_id null, visibility 'community',
//     scan_count 1) atribuido al nutri vía contributed_by_professional_id.
//     Devuelve { food, wasNew: true }.
//   - Si OFF no lo tiene: { food: null, wasNew: false, notFound: true }.
//
// El crowdsourcing es cross-profesional por diseño: la entrada comunitaria no
// pertenece a ningún nutri (professional_id null) y su scan_count agrega los
// escaneos de toda la red. Por eso las escrituras usan el service client
// (bypass RLS); la sesión se valida antes con el cliente normal.

// Columnas que devolvemos (coinciden con lo que el form de alimentos espera).
const FOOD_COLUMNS =
  "id, name, category, calories_per_100g, protein_g, carbs_g, fat_g, " +
  "fiber_g, sugar_g, sodium_mg, saturated_fat_g, vitamin_d_iu, " +
  "vitamin_b12_ug, iron_mg, calcium_mg, magnesium_mg, zinc_mg, omega3_g, " +
  "source, visibility, scan_count, external_id, external_source_url";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ barcode: string }> },
) {
  const { barcode: rawBarcode } = await params;
  const barcode = rawBarcode.trim();
  if (!barcode) {
    return NextResponse.json({ error: "missing_barcode" }, { status: 400 });
  }

  // 1. Validar sesión con el cliente normal (RLS).
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Escrituras cross-profesional con el service client.
  const service = createServiceClient();

  // 3. ¿Ya existe la entrada comunitaria para este barcode?
  const { data: existing } = await service
    .from("foods")
    .select(FOOD_COLUMNS)
    .eq("source", "off")
    .eq("external_id", barcode)
    .is("professional_id", null)
    .maybeSingle();

  if (existing) {
    const existingRow = existing as unknown as {
      id: string;
      scan_count: number;
    };
    await service
      .from("foods")
      .update({ scan_count: existingRow.scan_count + 1 })
      .eq("id", existingRow.id);

    // Auto-promoción private -> community si llegó al umbral.
    await service.rpc("maybe_promote_food_visibility", {
      food_id: existingRow.id,
    });

    const { data: refreshed } = await service
      .from("foods")
      .select(FOOD_COLUMNS)
      .eq("id", existingRow.id)
      .single();

    return NextResponse.json({ food: refreshed, wasNew: false });
  }

  // 4. No existe localmente: consultar OFF.
  const mapped = await fetchOffByBarcode(barcode);
  if (!mapped) {
    return NextResponse.json({ food: null, wasNew: false, notFound: true });
  }

  // 5. Insertar como alimento comunitario compartido.
  const { data: inserted, error } = await service
    .from("foods")
    .insert({
      professional_id: null,
      name: mapped.name,
      category: mapped.category,
      calories_per_100g: mapped.calories_per_100g,
      protein_g: mapped.protein_g,
      carbs_g: mapped.carbs_g,
      fat_g: mapped.fat_g,
      fiber_g: mapped.fiber_g,
      sugar_g: mapped.sugar_g,
      sodium_mg: mapped.sodium_mg,
      saturated_fat_g: mapped.saturated_fat_g,
      vitamin_d_iu: mapped.vitamin_d_iu,
      vitamin_b12_ug: mapped.vitamin_b12_ug,
      iron_mg: mapped.iron_mg,
      calcium_mg: mapped.calcium_mg,
      magnesium_mg: mapped.magnesium_mg,
      zinc_mg: mapped.zinc_mg,
      omega3_g: mapped.omega3_g,
      source: "off",
      external_id: mapped.external_id,
      external_source_url: mapped.external_source_url,
      visibility: "community",
      scan_count: 1,
      contributed_by_professional_id: user.id,
    })
    .select(FOOD_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "database_error", detail: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ food: inserted, wasNew: true });
}
