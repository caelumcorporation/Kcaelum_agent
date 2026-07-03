"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { planGenerator } from "@plataforma-nutri/agents";
import type {
  FoodContext,
  MeasurementSnapshot,
  PatientContext,
  PlanRequest,
} from "@plataforma-nutri/types";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { buildPlanPayloadFromDb } from "@/lib/plans/build-payload";
import { createClient } from "@/lib/supabase/server";

const { generatePlan } = planGenerator;

function num(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

// Columnas jsonb de los sub-protocolos deportistas en meal_plans (mig 0024/0025).
const ATHLETE_MODULE_COLUMNS = [
  "hydration_protocol",
  "sodium_protocol",
  "water_cut",
  "carb_cycling",
  "protein_detail",
  "supplements",
  "micronutrients_target",
  "training_timing",
  "recovery_indicators",
  "body_composition_targets",
] as const;

// Lee mode=athlete + athlete_modules (JSON) del form (Fix 3). Devuelve las
// columnas a mergear en el insert de meal_plans: mode + los módulos pre-cargados.
// Tolerante: si el JSON es inválido, solo persiste mode="athlete".
function readAthleteColumns(formData: FormData): Record<string, unknown> {
  if (str(formData, "mode") !== "athlete") return {};
  const columns: Record<string, unknown> = { mode: "athlete" };
  const raw = formData.get("athlete_modules");
  if (typeof raw === "string" && raw.trim() !== "") {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const key of ATHLETE_MODULE_COLUMNS) {
        if (parsed[key] != null) columns[key] = parsed[key];
      }
    } catch {
      // JSON corrupto: dejamos solo mode="athlete".
    }
  }
  return columns;
}

export async function generateAndSavePlan(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, birth_date, gender, initial_weight_kg, height_cm, target_weight_kg, goal, allergies, medical_conditions, medications, food_preferences, food_dislikes, notes",
    )
    .eq("id", patientId)
    .maybeSingle();

  if (!patient) {
    redirect(
      `/dashboard/patients/${patientId}/plans/new?error=` +
        encodeURIComponent("No encontramos al paciente."),
    );
  }

  const { data: foods } = await supabase
    .from("foods")
    .select(
      "id, name, category, calories_per_100g, protein_g, carbs_g, fat_g, is_typical_peruvian",
    );

  // Cargar las últimas 5 mediciones para alimentar la tendencia en el prompt.
  // Las traemos DESC para limitar, después las invertimos a orden cronológico
  // (la más antigua primero) para que el agente lea evolución natural.
  const { data: recentMeasurements } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg, body_fat_percent, waist_cm")
    .eq("patient_id", patientId)
    .order("measured_at", { ascending: false })
    .limit(5);

  const measurements: MeasurementSnapshot[] = (recentMeasurements ?? [])
    .map((m) => ({
      measured_at: m.measured_at,
      weight_kg: m.weight_kg != null ? Number(m.weight_kg) : null,
      body_fat_percent:
        m.body_fat_percent != null ? Number(m.body_fat_percent) : null,
      waist_cm: m.waist_cm != null ? Number(m.waist_cm) : null,
    }))
    .reverse();

  const request: PlanRequest = {
    total_calories: num(formData, "total_calories"),
    additional_notes: str(formData, "additional_notes"),
    format: (str(formData, "format") as "flexible" | "strict") ?? "flexible",
    target_protein_g: num(formData, "target_protein_g"),
    target_carbs_g: num(formData, "target_carbs_g"),
    target_fat_g: num(formData, "target_fat_g"),
  };

  let result;
  try {
    result = await generatePlan({
      patient: patient as PatientContext,
      foods: (foods ?? []) as FoodContext[],
      request,
      measurements,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error generando el plan";
    redirect(
      `/dashboard/patients/${patientId}/plans/new?error=` +
        encodeURIComponent(message),
    );
  }

  const plan = result.plan;
  const today = new Date().toISOString().slice(0, 10);

  // Si el nutricionista calculó targets propios (vienen del form via la
  // calculadora), tienen prioridad sobre los que devuelve el agente.
  const finalProtein =
    request.target_protein_g != null
      ? Math.round(request.target_protein_g)
      : Math.round(plan.target_protein_g);
  const finalCarbs =
    request.target_carbs_g != null
      ? Math.round(request.target_carbs_g)
      : Math.round(plan.target_carbs_g);
  const finalFat =
    request.target_fat_g != null
      ? Math.round(request.target_fat_g)
      : Math.round(plan.target_fat_g);
  const finalCalories =
    request.total_calories != null
      ? Math.round(request.total_calories)
      : Math.round(plan.total_calories);

  // Fix 3: si el plan viene del modo deportivo, persistimos mode="athlete" y los
  // sub-protocolos pre-cargados (defaults por deporte). El nutri los afina luego
  // en el editor del plan.
  const athleteColumns = readAthleteColumns(formData);

  const { data: created, error: insertErr } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: patientId,
      professional_id: user.id,
      title: plan.title,
      description: plan.description,
      total_calories: finalCalories,
      target_protein_g: finalProtein,
      target_carbs_g: finalCarbs,
      target_fat_g: finalFat,
      format: request.format ?? "flexible",
      start_date: today,
      active: true,
      generated_by_ai: true,
      ai_prompt: request.additional_notes ?? null,
      ...athleteColumns,
    })
    .select("id")
    .single();

  if (insertErr || !created) {
    redirect(
      `/dashboard/patients/${patientId}/plans/new?error=` +
        encodeURIComponent(insertErr?.message ?? "No se pudo guardar el plan"),
    );
  }

  const planId = created.id;

  // Insertar meals
  const mealsPayload = plan.meals.map((m, idx) => ({
    meal_plan_id: planId,
    meal_type: m.meal_type,
    name: m.name,
    description: m.description,
    calories: Math.round(m.calories),
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
    order_index: idx,
  }));

  const { data: insertedMeals } = await supabase
    .from("meals")
    .insert(mealsPayload)
    .select("id, meal_type, order_index")
    .order("order_index");

  // Validar food_id contra el catálogo. La IA puede devolver UUIDs alucinados
  // que no existen en `foods`; si los insertamos, el FK explota con violación
  // y el plan queda parcial. Fallback: dejamos food_id=null y mantenemos
  // custom_name (puede ser null también — la UI lo muestra como "Alimento").
  const validFoodIds = new Set((foods ?? []).map((f) => f.id));
  let hallucinatedFoodIds = 0;

  if (insertedMeals) {
    const itemsPayload = insertedMeals.flatMap((meal) => {
      const draft = plan.meals[meal.order_index];
      if (!draft) return [];
      return draft.items.map((it, idx) => {
        const validatedFoodId =
          it.food_id && validFoodIds.has(it.food_id) ? it.food_id : null;
        if (it.food_id && !validatedFoodId) {
          hallucinatedFoodIds++;
        }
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

  // Registrar la acción del agente. Persistimos el PlanDraft completo y, si
  // vino de Anthropic, el texto crudo de la respuesta. Sirve para diagnosticar
  // planes raros sin tener que re-prompteear.
  await supabase.from("agent_actions").insert({
    patient_id: patientId,
    professional_id: user.id,
    agent_type: "plan_generator",
    action_type: "plan_generated",
    payload: {
      plan_id: planId,
      source: result.source,
      tokens_used: result.tokensUsed ?? null,
      hallucinated_food_ids: hallucinatedFoodIds,
      raw_plan: plan,
      raw_response: result.rawText ?? null,
    },
  });

  // Notificar al Daily Coach con el plan recién guardado para que se lo envíe
  // al paciente por WhatsApp.
  const planPayload = await buildPlanPayloadFromDb(supabase, planId);
  if (planPayload) {
    await notifyDailyCoach((dc) =>
      dc.sendPlan({ patient_id: patientId, plan_payload: planPayload }),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}/plans/${planId}`);
}

export async function deletePlan(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("meal_plans").delete().eq("id", planId);

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

/**
 * Clona un plan existente para el mismo paciente: copia meals e items con
 * título "<original> — copia", start_date = hoy. Útil para iterar.
 */
export async function duplicatePlan(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const patientRoute = `/dashboard/patients/${patientId}`;

  const { data: src } = await supabase
    .from("meal_plans")
    .select(
      "title, description, total_calories, target_protein_g, target_carbs_g, target_fat_g, format, generated_by_ai",
    )
    .eq("id", planId)
    .maybeSingle();
  if (!src) {
    redirect(
      `${patientRoute}?error=${encodeURIComponent(
        "No encontramos el plan a duplicar.",
      )}`,
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: created, error: insErr } = await supabase
    .from("meal_plans")
    .insert({
      patient_id: patientId,
      professional_id: user.id,
      title: `${src.title} — copia`,
      description: src.description,
      total_calories: src.total_calories,
      target_protein_g: src.target_protein_g,
      target_carbs_g: src.target_carbs_g,
      target_fat_g: src.target_fat_g,
      format: src.format,
      start_date: today,
      active: true,
      generated_by_ai: src.generated_by_ai,
      ai_prompt: null,
    })
    .select("id")
    .single();
  if (insErr || !created) {
    redirect(
      `${patientRoute}?error=${encodeURIComponent(
        insErr?.message ?? "No se pudo duplicar el plan.",
      )}`,
    );
  }
  const newPlanId = created.id;

  // Copiar meals manteniendo orden.
  const { data: srcMeals } = await supabase
    .from("meals")
    .select(
      "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, order_index",
    )
    .eq("meal_plan_id", planId)
    .order("order_index");

  if (srcMeals && srcMeals.length > 0) {
    const newMealsPayload = srcMeals.map((m) => ({
      meal_plan_id: newPlanId,
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      protein_g: m.protein_g,
      carbs_g: m.carbs_g,
      fat_g: m.fat_g,
      order_index: m.order_index,
    }));
    const { data: insertedMeals } = await supabase
      .from("meals")
      .insert(newMealsPayload)
      .select("id, order_index")
      .order("order_index");

    if (insertedMeals && insertedMeals.length > 0) {
      const srcOrderById = new Map<string, number>();
      srcMeals.forEach((m) => srcOrderById.set(m.id, m.order_index));
      const newMealIdByOrder = new Map<number, string>();
      insertedMeals.forEach((m) =>
        newMealIdByOrder.set(m.order_index, m.id),
      );

      const srcMealIds = srcMeals.map((m) => m.id);
      const { data: srcItems } = await supabase
        .from("meal_items")
        .select(
          "meal_id, food_id, custom_name, quantity_g, household_measure, order_index",
        )
        .in("meal_id", srcMealIds)
        .order("order_index");

      const itemsPayload = (srcItems ?? []).flatMap((it) => {
        const order = srcOrderById.get(it.meal_id);
        if (order == null) return [];
        const newMealId = newMealIdByOrder.get(order);
        if (!newMealId) return [];
        return [
          {
            meal_id: newMealId,
            food_id: it.food_id,
            custom_name: it.custom_name,
            quantity_g: it.quantity_g,
            household_measure: it.household_measure,
            order_index: it.order_index,
          },
        ];
      });

      if (itemsPayload.length > 0) {
        await supabase.from("meal_items").insert(itemsPayload);
      }
    }
  }

  revalidatePath(patientRoute);
  redirect(`${patientRoute}/plans/${newPlanId}`);
}
