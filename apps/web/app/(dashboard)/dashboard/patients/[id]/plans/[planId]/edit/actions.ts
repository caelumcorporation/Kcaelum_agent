"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { notifyDailyCoach } from "@/lib/daily-coach/notify";
import { buildPlanPayloadFromDb } from "@/lib/plans/build-payload";
import { type AthleteModules } from "@/lib/plans/athlete-types";
import { createClient } from "@/lib/supabase/server";

type EditorItem = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
};

type EditorMeal = {
  meal_type: string;
  name: string;
  description: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  day_type?: "both" | "training" | "rest";
  scheduled_time?: string | null;
  items: EditorItem[];
};

type ClinicalNotes = {
  schedule: string | null;
  non_negotiable: string | null;
  digestion: string | null;
  hydration: string | null;
  consultation: string | null;
};

type EditorPlan = {
  title: string;
  description: string | null;
  has_training_variant?: boolean;
  clinical_notes?: ClinicalNotes;
  mode?: "basic" | "athlete";
  athlete?: Partial<AthleteModules>;
  meals: EditorMeal[];
};

const VALID_MEAL_TYPES = new Set([
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "evening_snack",
]);

export async function updatePlanContents(
  patientId: string,
  planId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const editRoute = `/dashboard/patients/${patientId}/plans/${planId}/edit`;
  const viewRoute = `/dashboard/patients/${patientId}/plans/${planId}`;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const blobRaw = formData.get("plan_blob");
  if (typeof blobRaw !== "string" || blobRaw.trim() === "") {
    redirect(
      `${editRoute}?error=${encodeURIComponent("Falta el contenido del plan.")}`,
    );
  }

  let blob: EditorPlan;
  try {
    blob = JSON.parse(blobRaw) as EditorPlan;
  } catch {
    redirect(
      `${editRoute}?error=${encodeURIComponent(
        "No pudimos leer el contenido del plan.",
      )}`,
    );
  }

  if (!blob.title || blob.title.trim() === "") {
    redirect(
      `${editRoute}?error=${encodeURIComponent(
        "El plan debe tener un título.",
      )}`,
    );
  }
  if (!Array.isArray(blob.meals)) {
    redirect(
      `${editRoute}?error=${encodeURIComponent(
        "El plan no tiene comidas.",
      )}`,
    );
  }
  if (blob.meals.some((m) => !VALID_MEAL_TYPES.has(m.meal_type))) {
    redirect(
      `${editRoute}?error=${encodeURIComponent(
        "Hay una comida con tipo inválido.",
      )}`,
    );
  }

  // Validar food_id contra el catálogo. Igual que en el flujo IA.
  const { data: foods } = await supabase.from("foods").select("id");
  const validFoodIds = new Set((foods ?? []).map((f) => f.id));

  // Sanitiza clinical_notes: solo strings no vacios.
  const cnRaw = blob.clinical_notes ?? null;
  const cn = cnRaw
    ? {
        schedule: trimOrNull(cnRaw.schedule),
        non_negotiable: trimOrNull(cnRaw.non_negotiable),
        digestion: trimOrNull(cnRaw.digestion),
        hydration: trimOrNull(cnRaw.hydration),
        consultation: trimOrNull(cnRaw.consultation),
      }
    : null;
  const cnHasAny =
    cn &&
    Object.values(cn).some((v) => typeof v === "string" && v.length > 0);

  // Modo del plan + sub-protocolos deportistas (solo si mode = athlete).
  const mode = blob.mode === "athlete" ? "athlete" : "basic";
  const ath: Partial<AthleteModules> =
    mode === "athlete" && blob.athlete ? blob.athlete : {};
  const athletePayload =
    mode === "athlete"
      ? {
          hydration_protocol: ath.hydration_protocol ?? null,
          sodium_protocol: ath.sodium_protocol ?? null,
          water_cut: ath.water_cut ?? null,
          carb_cycling: ath.carb_cycling ?? null,
          protein_detail: ath.protein_detail ?? null,
          supplements: ath.supplements ?? null,
          micronutrients_target: ath.micronutrients_target ?? null,
          training_timing: ath.training_timing ?? null,
          recovery_indicators: ath.recovery_indicators ?? null,
          body_composition_targets: ath.body_composition_targets ?? null,
        }
      : {
          // Al volver a básico, limpiamos los protocolos para no dejar datos
          // huérfanos que confundan al PDF / Daily Coach.
          hydration_protocol: null,
          sodium_protocol: null,
          water_cut: null,
          carb_cycling: null,
          protein_detail: null,
          supplements: null,
          micronutrients_target: null,
          training_timing: null,
          recovery_indicators: null,
          body_composition_targets: null,
        };

  // Un water_cut con disclaimer aceptado implica supervisión médica requerida.
  const wc = athletePayload.water_cut;
  const requiresMedicalSupervision =
    mode === "athlete" && wc != null && wc.disclaimer_accepted === true;

  // Update del meal_plan
  const { error: updErr } = await supabase
    .from("meal_plans")
    .update({
      title: blob.title.trim(),
      description: blob.description?.trim() || null,
      has_training_variant: Boolean(blob.has_training_variant),
      clinical_notes: cnHasAny ? cn : null,
      mode,
      requires_medical_supervision: requiresMedicalSupervision,
      ...athletePayload,
      updated_at: new Date().toISOString(),
    })
    .eq("id", planId);

  if (updErr) {
    redirect(
      `${editRoute}?error=${encodeURIComponent(updErr.message)}`,
    );
  }

  // Borrar meals existentes (cascade borra meal_items).
  await supabase.from("meals").delete().eq("meal_plan_id", planId);

  // Re-insertar meals
  const validDayTypes = new Set(["both", "training", "rest"]);
  const mealsPayload = blob.meals.map((m, idx) => ({
    meal_plan_id: planId,
    meal_type: m.meal_type,
    name: m.name?.trim() || defaultMealName(m.meal_type),
    description: m.description?.trim() || null,
    calories: m.calories != null ? Math.round(m.calories) : null,
    protein_g: m.protein_g,
    carbs_g: m.carbs_g,
    fat_g: m.fat_g,
    day_type:
      m.day_type && validDayTypes.has(m.day_type) ? m.day_type : "both",
    scheduled_time:
      m.scheduled_time && /^\d{2}:\d{2}$/.test(m.scheduled_time)
        ? m.scheduled_time
        : null,
    order_index: idx,
  }));

  const { data: insertedMeals } = await supabase
    .from("meals")
    .insert(mealsPayload)
    .select("id, order_index")
    .order("order_index");

  if (insertedMeals && insertedMeals.length > 0) {
    const itemsPayload = insertedMeals.flatMap((meal) => {
      const draft = blob.meals[meal.order_index];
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

  // Re-notificar al Daily Coach con el plan actualizado.
  const planPayload = await buildPlanPayloadFromDb(supabase, planId);
  if (planPayload) {
    await notifyDailyCoach((dc) =>
      dc.sendPlan({ patient_id: patientId, plan_payload: planPayload }),
    );
  }

  revalidatePath(viewRoute);
  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(viewRoute);
}

function trimOrNull(v: string | null | undefined): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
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
