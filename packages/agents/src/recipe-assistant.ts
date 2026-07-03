// Agente 4 — Recipe Assistant
// Canal: WhatsApp (vía Daily Coach) o web.
// Para: paciente o profesional.
//
// Dado una comida del plan (con sus targets nutricionales) y un set de
// ingredientes disponibles + preferencias del paciente, sugiere 3 recetas
// que encajan en el plan del día.
//
// Modelo: Claude Haiku 4.5.

import Anthropic from "@anthropic-ai/sdk";

export const AGENT_NAME = "recipe_assistant" as const;
export const MODEL = "claude-haiku-4-5-20251001";

export type RecipeRequestInput = {
  patientId: string;
  /** Comida objetivo del plan (calorías + macros + tipo). */
  meal: {
    meal_type: string;
    name: string;
    calories: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  };
  ingredients?: string[];
  patient_preferences?: {
    likes?: string | null;
    dislikes?: string | null;
    allergies?: string | null;
  };
  /** Tiempo disponible en minutos para preparar. */
  time_minutes?: number;
};

export type RecipeSuggestion = {
  name: string;
  description: string;
  approx_calories: number;
  ingredients: string[];
  steps: string[];
  prep_time_minutes: number;
};

export type RecipeAssistantResult = {
  recipes: RecipeSuggestion[];
  source: "anthropic" | "stub";
  rawText?: string;
  tokensUsed?: number;
};

const SYSTEM_PROMPT = `Eres el Recipe Assistant. Sugieres recetas peruanas (o internacionales si el contexto lo pide) que encajen en el plan alimenticio del paciente.

Reglas:
1. Cada receta debe acercarse a las kcal objetivo de la comida (+/-15%).
2. Respeta alergias y aversiones declaradas. NUNCA sugieras algo prohibido.
3. Preferencia: ingredientes peruanos accesibles. Si el paciente listó ingredientes disponibles, priorizalos.
4. Pasos cortos y claros (4-7 max).
5. Castellano neutro, sin voseo.
6. Devuelve EXCLUSIVAMENTE JSON con la forma exacta del schema.`;

function userPrompt(input: RecipeRequestInput): string {
  return `Comida objetivo:
${JSON.stringify(input.meal, null, 2)}

Ingredientes disponibles: ${input.ingredients?.join(", ") || "(no especificados)"}

Preferencias del paciente:
${JSON.stringify(input.patient_preferences ?? {}, null, 2)}

Tiempo disponible: ${input.time_minutes ?? 30} minutos

Devuelve JSON con esta forma exacta:
{
  "recipes": [
    {
      "name": "string",
      "description": "1 oración",
      "approx_calories": number,
      "ingredients": ["lista con cantidades, en castellano"],
      "steps": ["paso 1", "paso 2", ...],
      "prep_time_minutes": number
    }
  ]
}

Devolve EXACTAMENTE 3 recetas.`;
}

export async function suggestRecipes(
  input: RecipeRequestInput,
): Promise<RecipeAssistantResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return stubRecipes(input);

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt(input) }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Anthropic devolvió una respuesta sin texto");
  }
  const rawText = textBlock.text;
  const parsed = extractJson(rawText) as { recipes?: unknown };
  const recipesRaw = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  const recipes: RecipeSuggestion[] = recipesRaw
    .map((r): RecipeSuggestion | null => {
      if (!r || typeof r !== "object") return null;
      const rr = r as Record<string, unknown>;
      return {
        name: String(rr.name ?? "Receta sin nombre"),
        description: String(rr.description ?? ""),
        approx_calories: Number(rr.approx_calories ?? 0),
        ingredients: Array.isArray(rr.ingredients)
          ? rr.ingredients.map(String)
          : [],
        steps: Array.isArray(rr.steps) ? rr.steps.map(String) : [],
        prep_time_minutes: Number(rr.prep_time_minutes ?? 30),
      };
    })
    .filter((r): r is RecipeSuggestion => r !== null);

  return {
    recipes,
    source: "anthropic",
    rawText,
    tokensUsed:
      (response.usage?.input_tokens ?? 0) +
      (response.usage?.output_tokens ?? 0),
  };
}

function stubRecipes(input: RecipeRequestInput): RecipeAssistantResult {
  const kcal = input.meal.calories ?? 400;
  return {
    recipes: [
      {
        name: "Pollo a la plancha con quinua",
        description:
          "Pechuga magra con quinua y vegetales salteados. Plato peruano clásico.",
        approx_calories: kcal,
        ingredients: [
          "120 g pechuga de pollo",
          "60 g quinua cruda",
          "100 g brócoli",
          "1 cdita aceite de oliva",
          "Limón, sal, pimienta",
        ],
        steps: [
          "Hervir la quinua 12 minutos en agua con sal.",
          "Sazonar el pollo con sal, pimienta y limón.",
          "Cocinar el pollo a la plancha 5 minutos por lado.",
          "Saltear el brócoli con el aceite 3-4 minutos.",
          "Servir junto.",
        ],
        prep_time_minutes: 25,
      },
      {
        name: "Tortilla de claras con palta",
        description: "Opción rápida con buena proteína y grasa saludable.",
        approx_calories: kcal,
        ingredients: ["4 claras", "1/4 palta", "1 cdita aceite", "Sal, pimienta"],
        steps: [
          "Batir las claras con sal y pimienta.",
          "Cocinar en sartén con el aceite a fuego medio.",
          "Servir con la palta cortada en láminas.",
        ],
        prep_time_minutes: 10,
      },
      {
        name: "Bowl de atún y verduras",
        description: "Sin cocción. Práctico para el trabajo.",
        approx_calories: kcal,
        ingredients: [
          "1 lata de atún en agua",
          "1 taza espinaca",
          "1 tomate mediano",
          "1/2 palta",
          "Limón, sal",
        ],
        steps: [
          "Escurrir el atún.",
          "Picar tomate y palta.",
          "Mezclar todo y aderezar con limón y sal.",
        ],
        prep_time_minutes: 5,
      },
    ],
    source: "stub",
  };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : trimmed;
  if (!candidate) throw new Error("Respuesta vacía");
  return JSON.parse(candidate);
}
