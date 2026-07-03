// Agente 2 — Plan Generator
// Canal: dashboard web. Para: profesional.
// Recibe ficha del paciente + alimentos disponibles + objetivo y devuelve
// un PlanDraft completo (título, descripción, macros target, comidas con
// items y gramos). La persistencia en DB la hace el caller (app web).
//
// Modelo: Claude Sonnet 4.6 (claude-sonnet-4-6). Si no hay
// ANTHROPIC_API_KEY en el entorno, devuelve un plan stub razonable
// usando los alimentos del catálogo, para no bloquear el desarrollo.

import Anthropic from "@anthropic-ai/sdk";
import type {
  FoodContext,
  MealType,
  MeasurementSnapshot,
  PatientContext,
  PlanDraft,
  PlanMealDraft,
  PlanRequest,
} from "@plataforma-nutri/types";

export const AGENT_NAME = "plan_generator" as const;
export const MODEL = "claude-sonnet-4-6";

export type GeneratePlanInput = {
  patient: PatientContext;
  foods: FoodContext[];
  request: PlanRequest;
  /** Últimas 3-5 mediciones del paciente, ordenadas cronológicamente
   * (la más antigua primero). Si vienen, el agente las usa para detectar
   * tendencia (peso bajando/subiendo/estable) y ajustar el plan. */
  measurements?: MeasurementSnapshot[];
};

export type GeneratePlanResult = {
  plan: PlanDraft;
  source: "anthropic" | "stub";
  prompt: string;
  tokensUsed?: number;
  /** Texto crudo devuelto por el modelo, antes de parsear el JSON. Solo
   * cuando source === "anthropic". Útil para debugging cuando el plan sale
   * raro: permite ver qué dijo literalmente la IA. Undefined si es stub. */
  rawText?: string;
};

const SYSTEM_PROMPT = `Eres el Plan Generator, un nutricionista clínico digital especializado en cocina peruana.

Tu trabajo es construir planes alimenticios completos a partir de la ficha clínica del paciente y un catálogo limitado de alimentos.

Reglas inquebrantables:
1. Cada item de cada comida DEBE referenciar un alimento del catálogo provisto via su \`food_id\`. Solo usa \`custom_name\` si literalmente no existe el alimento en el catálogo.
2. Respeta restricciones médicas, alergias y aversiones declaradas en la ficha. Si hay diabetes, evita azúcares simples; si hay hipertensión, mantén sodio bajo.
3. Distribuye 5-6 comidas: breakfast, morning_snack (opcional), lunch, afternoon_snack (opcional), dinner, evening_snack (opcional).
4. Las calorías y macros de cada comida y del plan total deben cuadrar de forma realista (±5%).
5. Privilegia alimentos peruanos cuando el paciente esté en Perú o cuando el catálogo los ofrezca.
6. Usa \`household_measure\` con medidas caseras claras ("1 taza", "1 cucharada", "1 unidad mediana").
7. Devuelve EXCLUSIVAMENTE JSON válido con la forma exacta del schema solicitado. Nada de texto antes o después del JSON.
8. Todos los textos del plan en castellano neutro (sin voseo).
9. Si vienen mediciones recientes, usa la tendencia (subiendo/bajando/estable) para ajustar el déficit/superávit: si baja muy rápido frente al objetivo de pérdida (>1 kg/sem sostenido) sube 100-200 kcal; si está estancado, mantén o ajusta -100 kcal. Menciona el ajuste en \`description\`.`;

function summarizeMeasurements(
  measurements: MeasurementSnapshot[] | undefined,
): string {
  if (!measurements || measurements.length === 0) {
    return "Sin mediciones recientes registradas.";
  }
  const lines = measurements.map((m) => {
    const parts: string[] = [m.measured_at];
    if (m.weight_kg != null) parts.push(`${m.weight_kg} kg`);
    if (m.body_fat_percent != null) parts.push(`${m.body_fat_percent}% grasa`);
    if (m.waist_cm != null) parts.push(`cintura ${m.waist_cm} cm`);
    return `- ${parts.join(" · ")}`;
  });

  // Análisis de tendencia simple sobre el peso.
  const weighted = measurements.filter((m) => m.weight_kg != null);
  let trend = "";
  if (weighted.length >= 2) {
    const first = weighted[0]!.weight_kg!;
    const last = weighted[weighted.length - 1]!.weight_kg!;
    const delta = +(last - first).toFixed(1);
    if (Math.abs(delta) < 0.3) trend = "Tendencia de peso: estable.";
    else if (delta < 0)
      trend = `Tendencia de peso: bajando (${delta} kg en ${weighted.length} mediciones).`;
    else
      trend = `Tendencia de peso: subiendo (+${delta} kg en ${weighted.length} mediciones).`;
  }
  return [...lines, trend].filter(Boolean).join("\n");
}

function userPrompt({
  patient,
  foods,
  request,
  measurements,
}: GeneratePlanInput): string {
  const patientSummary = JSON.stringify(patient, null, 2);
  const foodsSummary = foods
    .map(
      (f) =>
        `${f.id}\t${f.name}\t${f.category}\t${f.calories_per_100g}kcal/100g\tP${f.protein_g} C${f.carbs_g} G${f.fat_g}${f.is_typical_peruvian ? "\tPE" : ""}`,
    )
    .join("\n");

  const calories = request.total_calories
    ? `${request.total_calories} kcal`
    : "decide tú según género, edad, peso, altura, objetivo y actividad (ecuación de Mifflin-St Jeor + factor de actividad)";

  const measurementsSection = summarizeMeasurements(measurements);

  return `Ficha del paciente:
${patientSummary}

Evolución reciente (cronológica, antiguo → reciente):
${measurementsSection}

Catálogo disponible (id\tnombre\tcategoría\tkcal\tmacros):
${foodsSummary}

Petición del profesional:
- Calorías target: ${calories}
- Formato: ${request.format ?? "flexible"}
- Notas adicionales: ${request.additional_notes ?? "ninguna"}

Devuelve un JSON con esta forma exacta:
{
  "title": "string corto, ej. 'Plan de mantenimiento - 2200 kcal'",
  "description": "1-2 oraciones explicando la lógica del plan",
  "total_calories": number,
  "target_protein_g": number,
  "target_carbs_g": number,
  "target_fat_g": number,
  "meals": [
    {
      "meal_type": "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "evening_snack",
      "name": "nombre de la comida",
      "description": "1 oración o null",
      "calories": number,
      "protein_g": number,
      "carbs_g": number,
      "fat_g": number,
      "items": [
        {
          "food_id": "uuid del catálogo o null si custom",
          "custom_name": "nombre custom o null",
          "quantity_g": number,
          "household_measure": "ej. '1 taza'"
        }
      ]
    }
  ]
}`;
}

export async function generatePlan(
  input: GeneratePlanInput,
): Promise<GeneratePlanResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const prompt = userPrompt(input);

  if (!apiKey) {
    return { plan: buildStubPlan(input), source: "stub", prompt };
  }

  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: prompt }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Anthropic devolvió una respuesta sin texto");
  }

  const rawText = textBlock.text;
  const json = extractJson(rawText);
  const plan = parsePlanDraft(json);

  return {
    plan,
    source: "anthropic",
    prompt,
    rawText,
    tokensUsed:
      (response.usage?.input_tokens ?? 0) +
      (response.usage?.output_tokens ?? 0),
  };
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : trimmed;
  if (!candidate) {
    throw new Error("Respuesta vacía de Anthropic");
  }
  return JSON.parse(candidate);
}

function parsePlanDraft(json: unknown): PlanDraft {
  if (!json || typeof json !== "object") {
    throw new Error("El plan devuelto no es un objeto JSON");
  }
  const j = json as Record<string, unknown>;
  if (typeof j.title !== "string" || !Array.isArray(j.meals)) {
    throw new Error("El plan no tiene title o meals válidos");
  }
  return {
    title: String(j.title),
    description: String(j.description ?? ""),
    total_calories: Number(j.total_calories ?? 0),
    target_protein_g: Number(j.target_protein_g ?? 0),
    target_carbs_g: Number(j.target_carbs_g ?? 0),
    target_fat_g: Number(j.target_fat_g ?? 0),
    meals: j.meals.map(
      (raw: unknown): PlanMealDraft => {
        const m = raw as Record<string, unknown>;
        return {
          meal_type: String(m.meal_type ?? "lunch") as MealType,
          name: String(m.name ?? "Comida"),
          description:
            m.description == null ? null : String(m.description),
          calories: Number(m.calories ?? 0),
          protein_g: Number(m.protein_g ?? 0),
          carbs_g: Number(m.carbs_g ?? 0),
          fat_g: Number(m.fat_g ?? 0),
          items: Array.isArray(m.items)
            ? m.items.map((rawItem: unknown) => {
                const it = rawItem as Record<string, unknown>;
                return {
                  food_id:
                    typeof it.food_id === "string" ? it.food_id : null,
                  custom_name:
                    typeof it.custom_name === "string"
                      ? it.custom_name
                      : null,
                  quantity_g: Number(it.quantity_g ?? 0),
                  household_measure:
                    typeof it.household_measure === "string"
                      ? it.household_measure
                      : null,
                };
              })
            : [],
        };
      },
    ),
  };
}

// ----------- Fallback stub -----------

function pick<T>(list: T[], category: string, keyFn: (t: T) => string): T | null {
  const match = list.find((x) => keyFn(x) === category);
  return match ?? null;
}

function findByName(foods: FoodContext[], name: string): FoodContext | null {
  return (
    foods.find((f) => f.name.toLowerCase().includes(name.toLowerCase())) ?? null
  );
}

function targetCaloriesFor(patient: PatientContext): number {
  // Mifflin-St Jeor muy aproximado + actividad ligera.
  const weight = patient.initial_weight_kg ?? 70;
  const height = patient.height_cm ?? 165;
  const age = patient.birth_date
    ? Math.max(
        18,
        new Date().getFullYear() - new Date(patient.birth_date).getFullYear(),
      )
    : 35;
  const male = patient.gender === "male";
  const bmr = 10 * weight + 6.25 * height - 5 * age + (male ? 5 : -161);
  const tdee = bmr * 1.4;
  switch (patient.goal) {
    case "lose_weight":
      return Math.round(tdee - 400);
    case "gain_muscle":
      return Math.round(tdee + 300);
    default:
      return Math.round(tdee);
  }
}

function buildStubPlan(input: GeneratePlanInput): PlanDraft {
  const { patient, foods, request } = input;
  const calories = request.total_calories ?? targetCaloriesFor(patient);

  // Reparto típico: 25% desayuno, 35% almuerzo, 30% cena, 10% merienda
  const breakfastKcal = Math.round(calories * 0.25);
  const lunchKcal = Math.round(calories * 0.35);
  const dinnerKcal = Math.round(calories * 0.3);
  const snackKcal = calories - breakfastKcal - lunchKcal - dinnerKcal;

  const oats = findByName(foods, "avena");
  const milk = findByName(foods, "leche descremada") ?? findByName(foods, "leche entera");
  const banana = findByName(foods, "plátano");
  const egg = findByName(foods, "huevo");
  const chicken = findByName(foods, "pechuga de pollo");
  const quinoa = findByName(foods, "quinua");
  const beans = findByName(foods, "frijol canario") ?? findByName(foods, "lenteja");
  const fish = findByName(foods, "bonito") ?? findByName(foods, "jurel");
  const sweetPotato = findByName(foods, "camote") ?? findByName(foods, "papa amarilla");
  const broccoli = findByName(foods, "brócoli") ?? findByName(foods, "espinaca");
  const apple = findByName(foods, "manzana");
  const yogurt = findByName(foods, "yogurt griego") ?? findByName(foods, "yogurt");

  const meals: PlanMealDraft[] = [
    {
      meal_type: "breakfast",
      name: "Desayuno energético",
      description: "Avena con leche, plátano y un huevo aparte.",
      calories: breakfastKcal,
      protein_g: Math.round((breakfastKcal * 0.2) / 4),
      carbs_g: Math.round((breakfastKcal * 0.55) / 4),
      fat_g: Math.round((breakfastKcal * 0.25) / 9),
      items: [
        item(oats, 50, "1/2 taza de avena"),
        item(milk, 200, "1 taza"),
        item(banana, 120, "1 unidad mediana"),
        item(egg, 50, "1 unidad"),
      ],
    },
    {
      meal_type: "lunch",
      name: "Almuerzo balanceado",
      description: "Pechuga de pollo con quinua y vegetales.",
      calories: lunchKcal,
      protein_g: Math.round((lunchKcal * 0.3) / 4),
      carbs_g: Math.round((lunchKcal * 0.45) / 4),
      fat_g: Math.round((lunchKcal * 0.25) / 9),
      items: [
        item(chicken, 150, "1 filete mediano"),
        item(quinoa, 80, "3/4 taza cocida"),
        item(broccoli, 150, "1 taza"),
      ],
    },
    {
      meal_type: "afternoon_snack",
      name: "Merienda",
      description: "Yogurt con fruta.",
      calories: snackKcal,
      protein_g: Math.round((snackKcal * 0.3) / 4),
      carbs_g: Math.round((snackKcal * 0.5) / 4),
      fat_g: Math.round((snackKcal * 0.2) / 9),
      items: [
        item(yogurt, 150, "1 envase"),
        item(apple, 130, "1 unidad mediana"),
      ],
    },
    {
      meal_type: "dinner",
      name: "Cena ligera",
      description: "Pescado al horno con camote y menestra.",
      calories: dinnerKcal,
      protein_g: Math.round((dinnerKcal * 0.32) / 4),
      carbs_g: Math.round((dinnerKcal * 0.4) / 4),
      fat_g: Math.round((dinnerKcal * 0.28) / 9),
      items: [
        item(fish, 150, "1 filete"),
        item(sweetPotato, 120, "1 unidad mediana"),
        item(beans, 80, "1/2 taza cocida"),
      ],
    },
  ];

  return {
    title: `Plan inicial — ${calories} kcal`,
    description:
      "Plantilla generada localmente. Conecta ANTHROPIC_API_KEY para que el Plan Generator IA arme un plan personalizado en base a la ficha clínica.",
    total_calories: calories,
    target_protein_g: Math.round((calories * 0.27) / 4),
    target_carbs_g: Math.round((calories * 0.48) / 4),
    target_fat_g: Math.round((calories * 0.25) / 9),
    meals,
  };
}

function item(
  food: FoodContext | null,
  qty: number,
  household: string,
) {
  if (!food) {
    return {
      food_id: null,
      custom_name: "Alimento sugerido (catálogo vacío)",
      quantity_g: qty,
      household_measure: household,
    };
  }
  return {
    food_id: food.id,
    custom_name: null,
    quantity_g: qty,
    household_measure: household,
  };
}
