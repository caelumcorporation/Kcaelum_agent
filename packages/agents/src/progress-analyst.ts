// Agente 3 — Progress Analyst
// Canal: dashboard + email semanal (cuando se cablee).
// Para: profesional.
//
// Toma últimas mediciones + adherencia + plan vigente, y devuelve análisis
// breve + 2-3 sugerencias concretas para el nutri. Es complementario al
// motor adaptativo (lib/adherence/adaptive.ts): el motor da el número del
// ajuste, este agente da el "por qué" en lenguaje natural.
//
// Modelo: Claude Sonnet 4.6.

import Anthropic from "@anthropic-ai/sdk";

export const AGENT_NAME = "progress_analyst" as const;
export const MODEL = "claude-sonnet-4-6";

export type ProgressAnalysisInput = {
  patientId: string;
  professionalId: string;
  windowDays: number;
  patient: {
    full_name: string;
    goal: string | null;
    initial_weight_kg: number | null;
    target_weight_kg: number | null;
    height_cm: number | null;
  };
  measurements: Array<{
    measured_at: string;
    weight_kg: number | null;
    body_fat_percent: number | null;
    waist_cm: number | null;
  }>;
  adherence: {
    adherence_pct_7d: number | null;
    streak_days: number;
    followed_plan_rate: number | null;
    total_logs: number;
  };
  current_plan_kcal: number | null;
};

export type ProgressAnalysisResult = {
  summary: string;
  highlights: string[];
  suggestions: string[];
  source: "anthropic" | "stub";
  rawText?: string;
  tokensUsed?: number;
};

const SYSTEM_PROMPT = `Eres el Progress Analyst, un nutricionista clinico digital que analiza la evolucion semanal de un paciente para su nutricionista.

Reglas:
1. Castellano neutro, sin voseo. Tono clinico pero directo, como informe para colega.
2. Concreto y accionable: nada de generalidades.
3. Considera ADHERENCIA y RESULTADO juntos. Sin adherencia, el ajuste no aplica todavia.
4. Si los datos son insuficientes (menos de 7 dias o menos de 2 mediciones), declaralo y no extrapoles.
5. Devuelve EXCLUSIVAMENTE JSON con la forma del schema. Nada antes o despues.`;

function userPrompt(input: ProgressAnalysisInput): string {
  return `Datos del paciente:
${JSON.stringify(input.patient, null, 2)}

Mediciones (cronologico):
${JSON.stringify(input.measurements, null, 2)}

Adherencia (ultimos ${input.windowDays} dias):
${JSON.stringify(input.adherence, null, 2)}

VCT del plan actual: ${input.current_plan_kcal ?? "—"} kcal

Devuelve un JSON con esta forma exacta:
{
  "summary": "1-2 oraciones de evolucion general",
  "highlights": ["puntos clave observados, 2-4 items"],
  "suggestions": ["2-3 sugerencias accionables para el nutri"]
}`;
}

export async function analyzeProgress(
  input: ProgressAnalysisInput,
): Promise<ProgressAnalysisResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return stubAnalysis(input);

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
  const parsed = extractJson(rawText) as Partial<ProgressAnalysisResult>;
  return {
    summary:
      typeof parsed.summary === "string"
        ? parsed.summary
        : "Sin análisis disponible.",
    highlights: Array.isArray(parsed.highlights)
      ? parsed.highlights.filter((x): x is string => typeof x === "string")
      : [],
    suggestions: Array.isArray(parsed.suggestions)
      ? parsed.suggestions.filter((x): x is string => typeof x === "string")
      : [],
    source: "anthropic",
    rawText,
    tokensUsed:
      (response.usage?.input_tokens ?? 0) +
      (response.usage?.output_tokens ?? 0),
  };
}

function stubAnalysis(input: ProgressAnalysisInput): ProgressAnalysisResult {
  const m = input.measurements.filter((x) => x.weight_kg != null);
  if (m.length < 2) {
    return {
      summary: "Datos insuficientes para análisis (menos de 2 mediciones).",
      highlights: [],
      suggestions: ["Registrar al menos 2 mediciones separadas por 7+ días."],
      source: "stub",
    };
  }
  const first = m[0]!.weight_kg!;
  const last = m[m.length - 1]!.weight_kg!;
  const delta = last - first;
  return {
    summary: `${input.patient.full_name} cambió ${delta.toFixed(1)} kg en el período observado. Adherencia 7d: ${input.adherence.adherence_pct_7d ?? "—"}%.`,
    highlights: [
      `Peso: ${first} kg → ${last} kg (${delta > 0 ? "+" : ""}${delta.toFixed(1)} kg)`,
      `Adherencia: ${input.adherence.adherence_pct_7d ?? "—"}% en los últimos 7 días`,
      `Racha: ${input.adherence.streak_days} días consecutivos con registros`,
    ],
    suggestions: [
      "Conectá ANTHROPIC_API_KEY para análisis con IA real (esto es stub).",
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
