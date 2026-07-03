"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { planGenerator, exchangeRecommender } from "@plataforma-nutri/agents";
import type {
  PatientContext,
  FoodContext,
  PlanRequest,
  PlanDraft,
} from "@plataforma-nutri/types";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { buildPlanPayloadFromDb } from "@/lib/plans/build-payload";
import { createClient } from "@/lib/supabase/server";

const { generatePlan } = planGenerator;

// Forma del payload que envía el componente cliente vía hidden input
// "plan_blob" (JSON.stringify). Lo parseamos y validamos antes de persistir.
type BuiltPlanItem = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
};

type BuiltPlanMeal = {
  meal_type: string;
  name: string;
  description: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  items: BuiltPlanItem[];
};

type BuiltPlanBlob = {
  title: string;
  description: string | null;
  total_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  format: "flexible" | "strict";
  meals: BuiltPlanMeal[];
};

const VALID_MEAL_TYPES = new Set([
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "evening_snack",
]);

export async function saveBuiltPlan(patientId: string, formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const builderRoute = `/dashboard/patients/${patientId}/plans/builder`;

  const blobRaw = formData.get("plan_blob");
  if (typeof blobRaw !== "string" || blobRaw.trim() === "") {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        "Falta el contenido del plan.",
      )}`,
    );
  }

  let blob: BuiltPlanBlob;
  try {
    blob = JSON.parse(blobRaw) as BuiltPlanBlob;
  } catch {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        "No pudimos leer el contenido del plan.",
      )}`,
    );
  }

  // Validaciones básicas
  if (
    !blob.title ||
    typeof blob.title !== "string" ||
    blob.title.trim() === ""
  ) {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        "El plan debe tener un título.",
      )}`,
    );
  }
  if (!Array.isArray(blob.meals) || blob.meals.length === 0) {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        "El plan no tiene comidas. Agrega al menos una.",
      )}`,
    );
  }
  if (blob.meals.some((m) => !VALID_MEAL_TYPES.has(m.meal_type))) {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        "Hay una comida con tipo inválido.",
      )}`,
    );
  }

  // Validar food_id contra catálogo (mismo guard que el flujo de IA).
  const { data: foods } = await supabase.from("foods").select("id");
  const validFoodIds = new Set((foods ?? []).map((f) => f.id));

  const today = new Date().toISOString().slice(0, 10);

  const { data: created, error: insertErr } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: patientId,
      professional_id: user.id,
      title: blob.title.trim(),
      description: blob.description?.trim() || null,
      total_calories: Math.round(blob.total_calories),
      target_protein_g: Math.round(blob.target_protein_g),
      target_carbs_g: Math.round(blob.target_carbs_g),
      target_fat_g: Math.round(blob.target_fat_g),
      format: blob.format === "strict" ? "strict" : "flexible",
      start_date: today,
      active: true,
      generated_by_ai: false,
      ai_prompt: null,
    })
    .select("id")
    .single();

  if (insertErr || !created) {
    redirect(
      `${builderRoute}?error=${encodeURIComponent(
        insertErr?.message ?? "No se pudo guardar el plan.",
      )}`,
    );
  }

  const planId = created.id;

  // Filtrar comidas sin items (placeholders vacíos del builder)
  const mealsWithItems = blob.meals.filter(
    (m) => m.items && m.items.length > 0,
  );

  const mealsPayload = mealsWithItems.map((m, idx) => ({
    meal_plan_id: planId,
    meal_type: m.meal_type,
    name: m.name?.trim() || defaultMealName(m.meal_type),
    description: m.description?.trim() || null,
    calories: Math.round(m.calories),
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
    order_index: idx,
  }));

  const { data: insertedMeals } = await supabase
    .from("meals")
    .insert(mealsPayload)
    .select("id, order_index")
    .order("order_index");

  if (insertedMeals && insertedMeals.length > 0) {
    const itemsPayload = insertedMeals.flatMap((meal) => {
      const draft = mealsWithItems[meal.order_index];
      if (!draft) return [];
      return draft.items.map((it, idx) => {
        const validatedFoodId =
          it.food_id && validFoodIds.has(it.food_id) ? it.food_id : null;
        return {
          meal_id: meal.id,
          food_id: validatedFoodId,
          custom_name: it.custom_name,
          quantity_g: it.quantity_g,
          household_measure: it.household_measure,
          order_index: idx,
        };
      });
    });
    if (itemsPayload.length > 0) {
      await supabase.from("meal_items").insert(itemsPayload);
    }
  }

  // Registrar la acción (para timeline del paciente)
  await supabase.from("agent_actions").insert({
    patient_id: patientId,
    professional_id: user.id,
    agent_type: "plan_generator",
    action_type: "plan_built_by_exchanges",
    payload: {
      plan_id: planId,
      source: "builder_exchanges",
    },
  });

  // Notificar al Daily Coach (fire-and-forget; el helper hace no-op si las
  // env vars no están configuradas).
  const planPayload = await buildPlanPayloadFromDb(supabase, planId);
  if (planPayload) {
    await notifyDailyCoach((dc) =>
      dc.sendPlan({ patient_id: patientId, plan_payload: planPayload }),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}/plans/${planId}`);
}

// ── Armador v2: guardado generalizado para los builders nuevos (matriz de
//    intercambios, flexible, estricto, texto). Lee plan_blob (meals/items) +
//    metadatos del shell (builder_format, título, multi-semana) y persiste con
//    las columnas de la migración 0077. No toca el contrato de meal_plans. ──

type V2Blob = {
  total_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  meals: BuiltPlanMeal[];
};

const V2_BUILDER_FORMATS = new Set([
  "intercambios",
  "flexible",
  "estricto",
  "texto",
  "ia",
]);

export async function saveBuilderV2(patientId: string, formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const builderFormat = String(formData.get("builder_format") ?? "intercambios");
  const safeFormat = V2_BUILDER_FORMATS.has(builderFormat)
    ? builderFormat
    : "intercambios";
  const backRoute = `/dashboard/patients/${patientId}/plans/builder?format=${safeFormat}`;

  const title = String(formData.get("title") ?? "").trim();
  if (title === "") {
    redirect(`${backRoute}&error=${encodeURIComponent("El plan necesita un título.")}`);
  }

  const blobRaw = formData.get("plan_blob");
  if (typeof blobRaw !== "string" || blobRaw.trim() === "") {
    redirect(
      `${backRoute}&error=${encodeURIComponent("Falta el contenido del plan. Agrega al menos una comida.")}`,
    );
  }

  let blob: V2Blob;
  try {
    blob = JSON.parse(blobRaw) as V2Blob;
  } catch {
    redirect(
      `${backRoute}&error=${encodeURIComponent("No pudimos leer el contenido del plan.")}`,
    );
  }

  const meals = Array.isArray(blob.meals)
    ? blob.meals.filter((m) => VALID_MEAL_TYPES.has(m.meal_type))
    : [];
  if (meals.length === 0) {
    redirect(
      `${backRoute}&error=${encodeURIComponent("El plan no tiene comidas con contenido.")}`,
    );
  }

  // builder_format → format legacy (estricto → strict, resto → flexible).
  const legacyFormat = safeFormat === "estricto" ? "strict" : "flexible";

  const weeksTotalRaw = Number(formData.get("weeks_total"));
  const weeksTotal =
    Number.isFinite(weeksTotalRaw) && weeksTotalRaw >= 1 && weeksTotalRaw <= 12
      ? Math.round(weeksTotalRaw)
      : 1;
  const progression = String(formData.get("progression_strategy") ?? "").trim();
  const progressionStrategy =
    weeksTotal > 1 &&
    (progression === "lineal" ||
      progression === "ondulada" ||
      progression === "plateau")
      ? progression
      : null;

  // Estructura cruda del builder (jsonb, mig 0078) para rehidratar el editor.
  const builderContentRaw = formData.get("builder_content");
  let builderContent: unknown = null;
  if (
    typeof builderContentRaw === "string" &&
    builderContentRaw.trim() !== ""
  ) {
    try {
      builderContent = JSON.parse(builderContentRaw);
    } catch {
      builderContent = null;
    }
  }
  const dietPreset = String(formData.get("diet_preset") ?? "").trim() || null;

  const today = new Date().toISOString().slice(0, 10);

  const { data: created, error: insertErr } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: patientId,
      professional_id: user.id,
      title,
      description: null,
      total_calories: Math.round(blob.total_calories || 0),
      target_protein_g: Math.round(blob.target_protein_g || 0),
      target_carbs_g: Math.round(blob.target_carbs_g || 0),
      target_fat_g: Math.round(blob.target_fat_g || 0),
      format: legacyFormat,
      builder_format: safeFormat,
      weeks_total: weeksTotal,
      progression_strategy: progressionStrategy,
      builder_content: builderContent,
      diet_preset: dietPreset,
      start_date: today,
      active: true,
      generated_by_ai: safeFormat === "ia",
      ai_prompt: null,
    })
    .select("id")
    .single();

  if (insertErr || !created) {
    redirect(
      `${backRoute}&error=${encodeURIComponent(insertErr?.message ?? "No se pudo guardar el plan.")}`,
    );
  }

  const planId = created.id;

  const { data: foods } = await supabase.from("foods").select("id");
  const validFoodIds = new Set((foods ?? []).map((f) => f.id));

  const mealsPayload = meals.map((m, idx) => ({
    meal_plan_id: planId,
    meal_type: m.meal_type,
    name: m.name?.trim() || defaultMealName(m.meal_type),
    description: m.description?.trim() || null,
    calories: Math.round(m.calories || 0),
    protein_g: m.protein_g || 0,
    carbs_g: m.carbs_g || 0,
    fat_g: m.fat_g || 0,
    order_index: idx,
  }));

  const { data: insertedMeals } = await supabase
    .from("meals")
    .insert(mealsPayload)
    .select("id, order_index")
    .order("order_index");

  if (insertedMeals && insertedMeals.length > 0) {
    const itemsPayload = insertedMeals.flatMap((meal) => {
      const draft = meals[meal.order_index];
      if (!draft) return [];
      return draft.items.map((it, idx) => ({
        meal_id: meal.id,
        food_id:
          it.food_id && validFoodIds.has(it.food_id) ? it.food_id : null,
        custom_name: it.custom_name,
        quantity_g: it.quantity_g,
        household_measure: it.household_measure,
        order_index: idx,
      }));
    });
    if (itemsPayload.length > 0) {
      await supabase.from("meal_items").insert(itemsPayload);
    }
  }

  await supabase.from("agent_actions").insert({
    patient_id: patientId,
    professional_id: user.id,
    agent_type: "plan_generator",
    action_type: "plan_built_v2",
    payload: { plan_id: planId, builder_format: safeFormat },
  });

  const planPayload = await buildPlanPayloadFromDb(supabase, planId);
  if (planPayload) {
    await notifyDailyCoach((dc) =>
      dc.sendPlan({ patient_id: patientId, plan_payload: planPayload }),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}/plans/${planId}`);
}

// ── Builder IA (Lote E): genera un draft SIN guardar. El cliente lo previsualiza
//    y, si lo acepta, lo persiste con el submit normal (saveBuilderV2). Si no hay
//    ANTHROPIC_API_KEY, el agente cae a un stub local (no gasta cuota). ──

export type IaDraftArgs = {
  prompt: string;
  constraints: string[];
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

export type IaDraftResult =
  | { ok: true; draft: PlanDraft; source: string }
  | { ok: false; error: string };

export async function generateIaDraft(
  patientId: string,
  argsInput: IaDraftArgs,
): Promise<IaDraftResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión expirada." };

  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, birth_date, gender, initial_weight_kg, height_cm, target_weight_kg, goal, allergies, medical_conditions, medications, food_preferences, food_dislikes, notes",
    )
    .eq("id", patientId)
    .maybeSingle();
  if (!patient) return { ok: false, error: "Paciente no encontrado." };

  const { data: foods } = await supabase
    .from("foods")
    .select(
      "id, name, category, calories_per_100g, protein_g, carbs_g, fat_g, is_typical_peruvian",
    );

  const notesParts: string[] = [];
  if (argsInput.prompt.trim() !== "") notesParts.push(argsInput.prompt.trim());
  if (argsInput.constraints.length > 0) {
    notesParts.push(`Restricciones: ${argsInput.constraints.join(", ")}.`);
  }

  const request: PlanRequest = {
    total_calories: argsInput.kcal,
    additional_notes: notesParts.join(" ") || null,
    format: "flexible",
    target_protein_g: argsInput.protein_g,
    target_carbs_g: argsInput.carbs_g,
    target_fat_g: argsInput.fat_g,
  };

  try {
    const result = await generatePlan({
      patient: patient as PatientContext,
      foods: (foods ?? []) as FoodContext[],
      request,
    });
    return { ok: true, draft: result.plan, source: result.source };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Error generando el plan.",
    };
  }
}

// Recomendación liviana para el builder de intercambios: nº de comidas +
// distribución de intercambios por categoría. Solo lectura del paciente; no
// persiste nada. El resultado es un punto de partida editable.
export async function recommendIntercambiosDistribution(
  patientId: string,
  targets: {
    kcal: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
  },
): Promise<{ meals: exchangeRecommender.ExchangeSeedMeal[] } | null> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: patient } = await supabase
    .from("patients")
    .select("full_name, goal, is_athlete, medical_conditions, allergies")
    .eq("id", patientId)
    .maybeSingle();

  try {
    const result = await exchangeRecommender.recommendExchanges({
      targets,
      patient: patient ?? undefined,
    });
    return { meals: result.meals };
  } catch {
    return null;
  }
}

function defaultMealName(mealType: string): string {
  const map: Record<string, string> = {
    breakfast: "Desayuno",
    morning_snack: "Media mañana",
    lunch: "Almuerzo",
    afternoon_snack: "Merienda",
    dinner: "Cena",
    evening_snack: "Noche",
  };
  return map[mealType] ?? "Comida";
}
