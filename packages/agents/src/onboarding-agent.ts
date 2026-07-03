// Agente 1 — Onboarding Agent
// Canal: WhatsApp (vía Daily Coach) o web (formulario asistido).
// Para: paciente nuevo.
//
// Diseño v1: turn-based, no streaming. Recibe la ficha actual del paciente
// (parcial), un historial breve de respuestas previas, y devuelve la próxima
// pregunta que conviene hacer + un resumen del estado de la ficha. La UI
// (o el DC) hace el chat real; este agente solo decide qué preguntar.
//
// Modelo: Claude Haiku 4.5 (conversacional rápido + barato).
// Sin ANTHROPIC_API_KEY → fallback stub con plantilla mínima.

import Anthropic from "@anthropic-ai/sdk";

export const AGENT_NAME = "onboarding" as const;
export const MODEL = "claude-haiku-4-5-20251001";

export type OnboardingInput = {
  patientId: string;
  professionalId: string;
  /** Snapshot de campos ya cargados de la ficha del paciente. */
  patient: Record<string, unknown>;
  /** Mensajes previos de la conversación (orden cronológico). */
  history?: Array<{ role: "user" | "assistant"; content: string }>;
};

export type OnboardingResult = {
  next_question: string;
  fields_completed: string[];
  fields_missing: string[];
  ready_to_close: boolean;
  source: "anthropic" | "stub";
  tokensUsed?: number;
  rawText?: string;
};

const SYSTEM_PROMPT = `Eres el Onboarding Agent, encargado de armar la ficha clínica de un paciente nuevo conversando con él.

Reglas:
1. Una pregunta a la vez. Castellano neutro, sin voseo, cálido pero clínico.
2. Cubre estos bloques en orden: datos básicos (nombre, edad, sexo), antropometría (peso actual, altura, peso objetivo), objetivo y motivación, condiciones médicas y medicamentos, alergias e intolerancias, actividad física (frecuencia, tipo), hábitos (horarios de comida, sueño, hidratación), preferencias y restricciones alimentarias, consulta especifica del paciente.
3. NUNCA preguntes algo que ya esté en la ficha. Si un campo ya está, salta al siguiente.
4. Si TODOS los bloques tienen al menos un dato, marca ready_to_close=true y la próxima pregunta puede ser de cierre ("¿hay algo más que sea importante que sepa?").
5. Devuelve EXCLUSIVAMENTE JSON con la forma exacta del schema. Nada antes o después.`;

function userPrompt(input: OnboardingInput): string {
  const histSummary = (input.history ?? [])
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");
  return `Ficha actual del paciente (JSON):
${JSON.stringify(input.patient, null, 2)}

Conversación previa:
${histSummary || "(sin mensajes aún)"}

Devuelve JSON con esta forma exacta:
{
  "next_question": "string — la próxima pregunta para el paciente",
  "fields_completed": ["lista de campos de la ficha que ya están con dato"],
  "fields_missing": ["lista de campos que aún faltan, en orden de prioridad"],
  "ready_to_close": boolean
}`;
}

export async function runOnboardingAgent(
  input: OnboardingInput,
): Promise<OnboardingResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return stubOnboarding(input);
  }

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt(input) }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Anthropic devolvió una respuesta sin texto");
  }
  const rawText = textBlock.text;
  const parsed = extractJson(rawText) as Partial<OnboardingResult>;
  return {
    next_question:
      typeof parsed.next_question === "string"
        ? parsed.next_question
        : "¿Podés contarme un poco más sobre vos?",
    fields_completed: Array.isArray(parsed.fields_completed)
      ? parsed.fields_completed.filter((x): x is string => typeof x === "string")
      : [],
    fields_missing: Array.isArray(parsed.fields_missing)
      ? parsed.fields_missing.filter((x): x is string => typeof x === "string")
      : [],
    ready_to_close: Boolean(parsed.ready_to_close),
    source: "anthropic",
    rawText,
    tokensUsed:
      (response.usage?.input_tokens ?? 0) +
      (response.usage?.output_tokens ?? 0),
  };
}

function stubOnboarding(input: OnboardingInput): OnboardingResult {
  // Lista de campos esperados; los que ya tienen valor cuentan como completos.
  const expected = [
    "full_name",
    "birth_date",
    "gender",
    "initial_weight_kg",
    "height_cm",
    "target_weight_kg",
    "goal",
    "medical_conditions",
    "medications",
    "allergies",
    "food_preferences",
    "food_dislikes",
  ];
  const completed = expected.filter((k) => {
    const v = input.patient[k];
    return v != null && v !== "";
  });
  const missing = expected.filter((k) => !completed.includes(k));
  const nextField = missing[0];
  const questions: Record<string, string> = {
    full_name: "Para empezar, ¿cuál es tu nombre completo?",
    birth_date: "¿Cuál es tu fecha de nacimiento?",
    gender: "¿Cómo te identificás? (femenino, masculino, otro)",
    initial_weight_kg: "¿Cuánto pesás hoy aproximadamente, en kilos?",
    height_cm: "¿Cuánto medís de altura en centímetros?",
    target_weight_kg: "¿Tenés un peso objetivo? Si no, está bien dejarlo.",
    goal: "¿Cuál es tu objetivo principal? (bajar grasa, ganar músculo, mantener, salud, deporte)",
    medical_conditions:
      "¿Tenés alguna condición médica relevante? (diabetes, hipertensión, etc.)",
    medications: "¿Estás tomando algún medicamento actualmente?",
    allergies: "¿Tenés alergias o intolerancias alimentarias?",
    food_preferences: "¿Qué alimentos te gustan especialmente?",
    food_dislikes: "¿Qué alimentos preferís evitar?",
  };
  return {
    next_question: nextField
      ? questions[nextField] ?? "Contame algo más que creas importante."
      : "Creo que ya tengo lo básico. ¿Hay algo más que debería saber?",
    fields_completed: completed,
    fields_missing: missing,
    ready_to_close: missing.length === 0,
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
