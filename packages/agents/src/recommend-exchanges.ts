// Recomendación liviana para el builder de intercambios.
// Dado el objetivo y las metas del paciente, sugiere SOLO el número de comidas
// y la distribución de intercambios por categoría de macronutriente
// (Proteínas, Carbohidratos, Grasas, Frutas, Verduras). No elige alimentos ni
// subtipos: eso lo decide el nutricionista. La recomendación es un punto de
// partida 100% editable.
//
// Modelo: Claude Sonnet 4.6 (claude-sonnet-4-6). Sin ANTHROPIC_API_KEY usa un
// stub heurístico derivado de las metas, para no bloquear el desarrollo.

import Anthropic from "@anthropic-ai/sdk";

export const AGENT_NAME = "exchange_recommender" as const;
export const MODEL = "claude-sonnet-4-6";

export type MacroCategory = "protein" | "carb" | "fat" | "fruit" | "vegetable";

const VALID_CATEGORIES = new Set<MacroCategory>([
  "protein",
  "carb",
  "fat",
  "fruit",
  "vegetable",
]);
const VALID_MEAL_TYPES = new Set([
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "evening_snack",
]);

export type ExchangeSeedMeal = {
  meal_type: string;
  name: string;
  items: { category: MacroCategory; servings: number }[];
};

export type RecommendExchangesInput = {
  targets: {
    kcal: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  };
  patient?: {
    full_name?: string | null;
    goal?: string | null;
    is_athlete?: boolean | null;
    medical_conditions?: string | null;
    allergies?: string | null;
  };
};

export type RecommendExchangesResult = {
  meals: ExchangeSeedMeal[];
  source: "anthropic" | "stub";
};

const SYSTEM_PROMPT = `Eres un nutricionista clínico que arma planes por el método de intercambios (listas de cambio ADA/INTA).

Tu tarea: a partir de las metas energéticas y de macros de un paciente, proponer SOLO el número de comidas del día y cuántos intercambios de cada categoría poner en cada comida. Las categorías son exactamente: protein, carb, fat, fruit, vegetable.

Valores de referencia por intercambio (kcal / carbohidratos g / proteína g / grasa g):
- protein (proteína magra): 55 / 0 / 7 / 2
- carb (almidón): 80 / 15 / 3 / 1
- fat: 45 / 0 / 0 / 5
- fruit: 60 / 15 / 0 / 0
- vegetable: 25 / 5 / 2 / 0

Reglas:
1. Usa entre 3 y 6 comidas con meal_type de esta lista: breakfast, morning_snack, lunch, afternoon_snack, dinner, evening_snack.
2. La suma de intercambios debe acercarse a las metas de kcal y macros (±10%).
3. Las porciones (servings) son múltiplos de 0.5 y mayores a 0. No incluyas categorías con 0.
4. Reparte de forma realista: más carbohidratos y proteína en almuerzo y cena; frutas/lácteos en snacks; verduras en comidas principales.
5. No elijas alimentos ni subtipos: solo categoría y cantidad.
6. Textos en castellano neutro (sin voseo).
7. Devuelve EXCLUSIVAMENTE JSON válido con esta forma, sin texto adicional:
{"meals":[{"meal_type":"breakfast","name":"Desayuno","items":[{"category":"carb","servings":2},{"category":"protein","servings":1}]}]}`;

function userPrompt(input: RecommendExchangesInput): string {
  const t = input.targets;
  const p = input.patient ?? {};
  const lines = [
    "Metas del paciente:",
    `- Energía: ${t.kcal ?? "(sin definir)"} kcal`,
    `- Proteína: ${t.protein_g ?? "(sin definir)"} g`,
    `- Carbohidratos: ${t.carbs_g ?? "(sin definir)"} g`,
    `- Grasas: ${t.fat_g ?? "(sin definir)"} g`,
    "",
    "Contexto:",
    `- Objetivo: ${p.goal ?? "no especificado"}`,
    `- Deportista: ${p.is_athlete ? "sí" : "no"}`,
    `- Condiciones médicas: ${p.medical_conditions?.trim() || "ninguna"}`,
    `- Alergias: ${p.allergies?.trim() || "ninguna"}`,
    "",
    "Devuelve la distribución de intercambios por comida en el JSON indicado.",
  ];
  return lines.join("\n");
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : trimmed;
  if (!candidate) throw new Error("Respuesta vacía de Anthropic");
  return JSON.parse(candidate);
}

function parseMeals(json: unknown): ExchangeSeedMeal[] {
  if (!json || typeof json !== "object") return [];
  const j = json as Record<string, unknown>;
  if (!Array.isArray(j.meals)) return [];
  const meals: ExchangeSeedMeal[] = [];
  for (const raw of j.meals) {
    if (!raw || typeof raw !== "object") continue;
    const m = raw as Record<string, unknown>;
    const mealType = String(m.meal_type ?? "");
    if (!VALID_MEAL_TYPES.has(mealType)) continue;
    const itemsRaw = Array.isArray(m.items) ? m.items : [];
    const items = itemsRaw
      .map((it) => {
        const o = it as Record<string, unknown>;
        const category = String(o.category ?? "") as MacroCategory;
        const servings = Number(o.servings ?? 0);
        if (!VALID_CATEGORIES.has(category) || !(servings > 0)) return null;
        return { category, servings: Math.round(servings * 2) / 2 };
      })
      .filter((x): x is { category: MacroCategory; servings: number } => x !== null);
    if (items.length === 0) continue;
    meals.push({
      meal_type: mealType,
      name: typeof m.name === "string" && m.name.trim() ? m.name.trim() : mealType,
      items,
    });
  }
  return meals;
}

export async function recommendExchanges(
  input: RecommendExchangesInput,
): Promise<RecommendExchangesResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { meals: buildStub(input), source: "stub" };
  }

  try {
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1200,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt(input) }],
    });
    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") throw new Error("sin texto");
    const meals = parseMeals(extractJson(textBlock.text));
    if (meals.length === 0) return { meals: buildStub(input), source: "stub" };
    return { meals, source: "anthropic" };
  } catch {
    // Ante cualquier fallo (API, parseo) caemos al stub para no bloquear.
    return { meals: buildStub(input), source: "stub" };
  }
}

// ---- Stub heurístico --------------------------------------------------------
function roundHalf(n: number): number {
  return Math.max(0, Math.round(n * 2) / 2);
}

// Reparte un total de intercambios entre comidas según pesos, redondeando a 0.5.
function spread(total: number, weights: number[]): number[] {
  return weights.map((w) => roundHalf(total * w));
}

function buildStub(input: RecommendExchangesInput): ExchangeSeedMeal[] {
  const t = input.targets;
  // Si no hay metas, una distribución base de 4 comidas.
  const proteinG = t.protein_g ?? 100;
  const carbsG = t.carbs_g ?? 220;
  const fatG = t.fat_g ?? 70;

  // Frutas y verduras fijas (aportan algo de carbohidratos).
  const fruitTotal = 2;
  const vegTotal = 3;
  const carbsFromFruitVeg = fruitTotal * 15 + vegTotal * 5;

  const proteinTotal = roundHalf(proteinG / 7);
  const starchTotal = roundHalf(Math.max(0, (carbsG - carbsFromFruitVeg) / 15));
  const fatTotal = roundHalf(fatG / 5);

  // 5 comidas con pesos de reparto.
  const meals: { meal_type: string; name: string; w: number }[] = [
    { meal_type: "breakfast", name: "Desayuno", w: 0.2 },
    { meal_type: "morning_snack", name: "Media mañana", w: 0.1 },
    { meal_type: "lunch", name: "Almuerzo", w: 0.3 },
    { meal_type: "afternoon_snack", name: "Media tarde", w: 0.1 },
    { meal_type: "dinner", name: "Cena", w: 0.3 },
  ];
  const weights = meals.map((m) => m.w);

  const prot = spread(proteinTotal, weights);
  const carb = spread(starchTotal, weights);
  const fat = spread(fatTotal, weights);
  // Frutas en snacks; verduras en almuerzo y cena.
  const fruit = [1, 0.5, 0, 0.5, 0];
  const veg = [0, 0, 1.5, 0, 1.5];

  return meals.map((m, i) => {
    const items: { category: MacroCategory; servings: number }[] = [];
    if (prot[i]! > 0) items.push({ category: "protein", servings: prot[i]! });
    if (carb[i]! > 0) items.push({ category: "carb", servings: carb[i]! });
    if (fat[i]! > 0) items.push({ category: "fat", servings: fat[i]! });
    if (fruit[i]! > 0) items.push({ category: "fruit", servings: fruit[i]! });
    if (veg[i]! > 0) items.push({ category: "vegetable", servings: veg[i]! });
    return { meal_type: m.meal_type, name: m.name, items };
  });
}
