// Cliente de Open Food Facts (https://world.openfoodfacts.org/data).
// Encapsula busqueda por texto, lookup por barcode y el mapeo del schema OFF
// -> schema kcaelum. No requiere API key (servicio abierto), pero se envia
// un User-Agent de cortesia como pide OFF.

import {
  type MappedExternalFood,
  round2,
  round2OrZero,
} from "./types";

const OFF_USER_AGENT = "Kcaelum-Nutrition/1.0 (contact@kcaelum.com)";

type OffNutriments = Record<string, number | string | undefined>;

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  generic_name?: string;
  nutriments?: OffNutriments;
};

type OffSearchResponse = {
  products?: OffProduct[];
};

type OffProductResponse = {
  status?: number;
  product?: OffProduct;
};

function num(nutriments: OffNutriments, key: string): number | undefined {
  const v = nutriments[key];
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
}

// OFF guarda calcio/hierro/etc en gramos por 100 g. Pasamos a mg (* 1000).
function gramsToMg(value: number | undefined): number | null {
  if (value === undefined) return null;
  return round2(value * 1000);
}

function productName(product: OffProduct): string {
  return (
    product.product_name_es ||
    product.product_name ||
    product.generic_name ||
    "Producto sin nombre"
  ).trim();
}

// Mapea un producto OFF al schema kcaelum. `code` es el barcode/EAN.
export function mapOffProduct(product: OffProduct): MappedExternalFood {
  const n = product.nutriments ?? {};
  const code = product.code ?? "";

  // Energia: preferimos kcal directo; OFF a veces solo trae kJ.
  const kcal = num(n, "energy-kcal_100g") ?? num(n, "energy-kcal");
  // sodium_100g viene en gramos -> mg.
  const sodiumG = num(n, "sodium_100g");

  return {
    name: productName(product),
    category: "otros",
    calories_per_100g: round2OrZero(kcal),
    protein_g: round2OrZero(num(n, "proteins_100g")),
    carbs_g: round2OrZero(num(n, "carbohydrates_100g")),
    fat_g: round2OrZero(num(n, "fat_100g")),
    fiber_g: round2(num(n, "fiber_100g")),
    sugar_g: round2(num(n, "sugars_100g")),
    sodium_mg: sodiumG === undefined ? null : round2(sodiumG * 1000),
    saturated_fat_g: round2(num(n, "saturated-fat_100g")),
    vitamin_d_iu: null, // OFF guarda micros con unidades inconsistentes: omitimos.
    vitamin_b12_ug: null,
    iron_mg: gramsToMg(num(n, "iron_100g")),
    calcium_mg: gramsToMg(num(n, "calcium_100g")),
    magnesium_mg: gramsToMg(num(n, "magnesium_100g")),
    zinc_mg: gramsToMg(num(n, "zinc_100g")),
    omega3_g: round2(num(n, "omega-3-fat_100g")),
    source: "off",
    external_id: code,
    external_source_url: `https://world.openfoodfacts.org/product/${code}`,
  };
}

// Busca productos en OFF por texto. Devuelve [] si falla.
export async function searchOff(
  query: string,
  pageSize = 5,
): Promise<MappedExternalFood[]> {
  const url =
    `https://world.openfoodfacts.org/cgi/search.pl` +
    `?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=${pageSize}`;

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": OFF_USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = (await res.json()) as OffSearchResponse;
    return (json.products ?? [])
      .filter((p) => (p.product_name || p.product_name_es) && p.code)
      .map(mapOffProduct);
  } catch {
    return [];
  }
}

// Lookup por barcode/EAN. Devuelve el alimento mapeado o null si no existe.
export async function fetchOffByBarcode(
  barcode: string,
): Promise<MappedExternalFood | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`;

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": OFF_USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as OffProductResponse;
    if (json.status !== 1 || !json.product) return null;
    // Asegura que el external_id sea el barcode consultado.
    return mapOffProduct({ ...json.product, code: json.product.code ?? barcode });
  } catch {
    return null;
  }
}
