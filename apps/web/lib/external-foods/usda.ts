// Cliente del USDA FoodData Central (https://fdc.nal.usda.gov/api-guide.html).
// Encapsula la llamada a la API y el mapeo del schema USDA -> schema kcaelum.
//
// Requiere USDA_API_KEY en el entorno. Si falta, search devuelve [] en
// silencio (la feature sigue funcionando con local + OFF).

import {
  type MappedExternalFood,
  round2,
  round2OrZero,
} from "./types";

// nutrientNumber del USDA -> que extraemos. Valores por 100 g.
const NUTRIENT = {
  energyKcal: "208",
  protein: "203",
  carbs: "205",
  fat: "204",
  fiber: "291",
  sugar: "269",
  sodiumMg: "307",
  saturatedFat: "606",
  calciumMg: "301",
  ironMg: "303",
  magnesiumMg: "304",
  zincMg: "309",
  vitaminDiu: "324",
  vitaminB12ug: "418",
} as const;

type UsdaNutrient = {
  nutrientNumber?: string;
  value?: number;
};

type UsdaFood = {
  fdcId: number;
  description?: string;
  foodNutrients?: UsdaNutrient[];
};

type UsdaSearchResponse = {
  foods?: UsdaFood[];
};

function valueOf(nutrients: UsdaNutrient[], number: string): number | undefined {
  return nutrients.find((n) => n.nutrientNumber === number)?.value;
}

function mapUsdaFood(food: UsdaFood): MappedExternalFood {
  const nutrients = food.foodNutrients ?? [];
  return {
    name: (food.description ?? "Alimento USDA").trim(),
    category: "otros",
    calories_per_100g: round2OrZero(valueOf(nutrients, NUTRIENT.energyKcal)),
    protein_g: round2OrZero(valueOf(nutrients, NUTRIENT.protein)),
    carbs_g: round2OrZero(valueOf(nutrients, NUTRIENT.carbs)),
    fat_g: round2OrZero(valueOf(nutrients, NUTRIENT.fat)),
    fiber_g: round2(valueOf(nutrients, NUTRIENT.fiber)),
    sugar_g: round2(valueOf(nutrients, NUTRIENT.sugar)),
    sodium_mg: round2(valueOf(nutrients, NUTRIENT.sodiumMg)),
    saturated_fat_g: round2(valueOf(nutrients, NUTRIENT.saturatedFat)),
    vitamin_d_iu: round2(valueOf(nutrients, NUTRIENT.vitaminDiu)),
    vitamin_b12_ug: round2(valueOf(nutrients, NUTRIENT.vitaminB12ug)),
    iron_mg: round2(valueOf(nutrients, NUTRIENT.ironMg)),
    calcium_mg: round2(valueOf(nutrients, NUTRIENT.calciumMg)),
    magnesium_mg: round2(valueOf(nutrients, NUTRIENT.magnesiumMg)),
    zinc_mg: round2(valueOf(nutrients, NUTRIENT.zincMg)),
    omega3_g: null, // USDA no lo expone de forma estandar en la busqueda.
    source: "usda",
    external_id: String(food.fdcId),
    external_source_url: `https://fdc.nal.usda.gov/fdc-app.html#/food-details/${food.fdcId}/nutrients`,
  };
}

// Busca alimentos en USDA. Devuelve [] si no hay API key o si falla la llamada.
export async function searchUsda(
  query: string,
  pageSize = 5,
): Promise<MappedExternalFood[]> {
  const apiKey = process.env.USDA_API_KEY;
  if (!apiKey) return [];

  const url =
    `https://api.nal.usda.gov/fdc/v1/foods/search` +
    `?api_key=${encodeURIComponent(apiKey)}` +
    `&query=${encodeURIComponent(query)}` +
    `&pageSize=${pageSize}`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      // No cachear: la BD local es la cache real (persistencia lazy).
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = (await res.json()) as UsdaSearchResponse;
    return (json.foods ?? []).map(mapUsdaFood);
  } catch {
    return [];
  }
}
