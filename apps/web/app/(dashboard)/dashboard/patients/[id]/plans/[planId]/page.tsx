import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  FileStack,
  FileText,
  MessageCircle,
  Pencil,
  ShoppingBasket,
  Trash2,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
  aggregatePlanMicros,
  buildMacroDetail,
  estimateGet,
  validatePlanClinical,
  type FoodNutrientRow,
  type NutritionTargets,
} from "@/lib/plans/validation";
import {
  PlanClinicalAlerts,
  PlanDetailedAnalysis,
} from "@/components/dashboard/plan-clinical-alerts";
import { MacrosDonut } from "@/components/dashboard/plans/macros-donut";
import { MacrosTargetComparison } from "@/components/dashboard/plans/macros-target-comparison";
import {
  PlanIndications,
  type Indication,
} from "@/components/dashboard/plan-indications";
import {
  SharePlanPanel,
  type ShareToken,
} from "@/components/dashboard/share-plan-panel";
import { PlanValidityEditor } from "@/components/dashboard/plans/plan-validity-editor";

import { savePlanAsTemplate } from "@/app/(dashboard)/dashboard/templates/actions";

import { deletePlan, duplicatePlan } from "../actions";
import { sendPlanToWhatsApp, updatePlanValidity } from "./actions";
import {
  addIndication,
  deleteIndication,
  loadStandardIndications,
} from "./indications-actions";
import { generateShareToken, revokeShareToken } from "./share-actions";

type Params = Promise<{ id: string; planId: string }>;
type SearchParams = Promise<{
  sent?: string;
  error?: string;
  saved_template?: string;
}>;

const MEAL_TYPE_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

export default async function PlanDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id, planId } = await params;
  const { sent, error, saved_template } = await searchParams;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: plan } = await supabase
    .from("meal_plans")
    .select("*")
    .eq("id", planId)
    .maybeSingle();

  if (!plan) notFound();

  // Cargamos el paciente para decidir si el botón "Enviar por WhatsApp"
  // es accionable. Si no tiene whatsapp_number, el envío no llegaría;
  // mejor deshabilitarlo con tooltip explicativo que mostrar un "enviado"
  // falso.
  const { data: patient } = await supabase
    .from("patients")
    .select(
      "whatsapp_number, initial_weight_kg, height_cm, birth_date, gender",
    )
    .eq("id", id)
    .maybeSingle();
  const hasWhatsapp = Boolean(patient?.whatsapp_number);

  // Validación clínica suave (etapa 29). No bloquea: solo alerta.
  const get = estimateGet({
    weightKg: patient?.initial_weight_kg ?? null,
    heightCm: patient?.height_cm ?? null,
    birthDate: patient?.birth_date ?? null,
    gender: patient?.gender ?? null,
  });
  const planWarnings = validatePlanClinical({
    weightKg: patient?.initial_weight_kg ?? null,
    totalCalories: plan.total_calories ?? null,
    proteinG: plan.target_protein_g ?? null,
    carbsG: plan.target_carbs_g ?? null,
    fatG: plan.target_fat_g ?? null,
    get,
  });

  // B21 · Objetivo nutricional del paciente. Query tolerante: si la columna
  // nutrition_targets no existe (migración 0070 sin aplicar), no rompe la
  // página — simplemente caemos al target del plan + GET estimado.
  let nutritionTargets: NutritionTargets | null = null;
  {
    const { data: nt } = await supabase
      .from("patients")
      .select("nutrition_targets")
      .eq("id", id)
      .maybeSingle();
    const raw = (nt as { nutrition_targets?: unknown } | null)
      ?.nutrition_targets;
    if (raw && typeof raw === "object") {
      nutritionTargets = raw as NutritionTargets;
    }
  }

  // Objetivo calórico de referencia para la comparación del donut: prioriza el
  // objetivo del paciente, luego el GET estimado.
  const targetCalories =
    (nutritionTargets?.calories ?? null) != null
      ? Number(nutritionTargets?.calories)
      : get;
  const targetLabel =
    (nutritionTargets?.calories ?? null) != null
      ? "objetivo del paciente"
      : "GET estimado";

  // Detalle de macros (g, % VCT, g/kg) para el panel detallado.
  const macroDetail = buildMacroDetail({
    weightKg: patient?.initial_weight_kg ?? null,
    totalCalories: plan.total_calories ?? null,
    proteinG: plan.target_protein_g ?? null,
    carbsG: plan.target_carbs_g ?? null,
    fatG: plan.target_fat_g ?? null,
  });

  const { data: meals } = await supabase
    .from("meals")
    .select(
      "id, meal_type, name, description, calories, protein_g, carbs_g, fat_g, order_index",
    )
    .eq("meal_plan_id", planId)
    .order("order_index");

  const mealIds = (meals ?? []).map((m) => m.id);
  const { data: items } =
    mealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "id, meal_id, food_id, custom_name, quantity_g, household_measure, order_index, foods(name, saturated_fat_g, fiber_g, sugar_g, sodium_mg, calcium_mg, iron_mg, zinc_mg, magnesium_mg, vitamin_d_iu, vitamin_b12_ug, omega3_g)",
          )
          .in("meal_id", mealIds)
          .order("order_index")
      : { data: [] };

  const itemsByMeal = new Map<string, typeof items>();
  (items ?? []).forEach((it) => {
    const arr = itemsByMeal.get(it.meal_id) ?? [];
    arr.push(it);
    itemsByMeal.set(it.meal_id, arr);
  });

  // B21 · Micronutrientes agregados del plan (suma de meal_items → foods).
  // Tolerante: foods puede venir null (ítem personalizado) o con micros null.
  const nutrientRows: FoodNutrientRow[] = (items ?? []).map((it) => {
    const f = it.foods as Partial<
      Omit<FoodNutrientRow, "quantity_g">
    > | null;
    const num = (v: unknown): number | null =>
      v == null ? null : Number(v);
    return {
      quantity_g: it.quantity_g == null ? null : Number(it.quantity_g),
      saturated_fat_g: num(f?.saturated_fat_g),
      fiber_g: num(f?.fiber_g),
      sugar_g: num(f?.sugar_g),
      sodium_mg: num(f?.sodium_mg),
      calcium_mg: num(f?.calcium_mg),
      iron_mg: num(f?.iron_mg),
      zinc_mg: num(f?.zinc_mg),
      magnesium_mg: num(f?.magnesium_mg),
      vitamin_d_iu: num(f?.vitamin_d_iu),
      vitamin_b12_ug: num(f?.vitamin_b12_ug),
      omega3_g: num(f?.omega3_g),
    };
  });
  const planMicros = aggregatePlanMicros(nutrientRows);

  const { data: indicationsRaw } = await supabase
    .from("plan_indications")
    .select("id, type, title, content, order_index")
    .eq("meal_plan_id", planId)
    .order("order_index");
  const indications = (indicationsRaw ?? []) as Indication[];

  async function addIndicationAction(formData: FormData) {
    "use server";
    await addIndication(id, planId, formData);
  }
  async function deleteIndicationAction(formData: FormData) {
    "use server";
    const indicationId = formData.get("id");
    if (typeof indicationId === "string") {
      await deleteIndication(id, planId, indicationId);
    }
  }
  async function loadStandardIndicationsAction() {
    "use server";
    await loadStandardIndications(id, planId);
  }

  const { data: shareTokensRaw } = await supabase
    .from("plan_share_tokens")
    .select("id, token, created_at")
    .eq("meal_plan_id", planId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  const shareTokens = (shareTokensRaw ?? []) as ShareToken[];
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  async function generateShareTokenAction() {
    "use server";
    await generateShareToken(id, planId);
  }
  async function revokeShareTokenAction(formData: FormData) {
    "use server";
    const tokenId = formData.get("token_id");
    if (typeof tokenId === "string") {
      await revokeShareToken(id, planId, tokenId);
    }
  }

  async function removeAction() {
    "use server";
    await deletePlan(id, planId);
  }
  async function saveAsTemplateAction() {
    "use server";
    await savePlanAsTemplate(planId, id);
  }
  async function duplicateAction() {
    "use server";
    await duplicatePlan(id, planId);
  }

  async function sendAction() {
    "use server";
    await sendPlanToWhatsApp(id, planId);
  }

  async function validityAction(formData: FormData) {
    "use server";
    await updatePlanValidity(id, planId, formData);
  }

  // B23 · vigencia: fechas en formato YYYY-MM-DD para los date inputs + estado
  // de expiración para el banner.
  const startDate = plan.start_date ? String(plan.start_date).slice(0, 10) : null;
  const endDate = plan.end_date ? String(plan.end_date).slice(0, 10) : null;
  const isOpenEnded = Boolean(plan.is_open_ended);
  const todayStr = new Date().toISOString().slice(0, 10);
  const expired = !isOpenEnded && endDate != null && endDate < todayStr;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
      </div>

      {expired ? (
        <div className="rounded-lg border border-warn bg-warn-tint px-4 py-3 text-sm text-ink">
          Este plan expiró el{" "}
          <strong className="font-semibold">{endDate}</strong>. El paciente puede
          no estar siguiéndolo — considera crear un plan nuevo o extender la
          vigencia.
        </div>
      ) : null}

      <PlanClinicalAlerts warnings={planWarnings} />

      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {plan.title}
            </h1>
            {plan.generated_by_ai && (
              <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                IA
              </span>
            )}
          </div>
          {plan.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {plan.description}
            </p>
          )}
          <PlanValidityEditor
            action={validityAction}
            startDate={startDate}
            endDate={endDate}
            isOpenEnded={isOpenEnded}
          />
        </div>
        <div className="flex gap-2">
          <Link
            href={`/dashboard/patients/${id}/plans/${planId}/edit`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <Pencil aria-hidden="true" />
            Editar
          </Link>
          <Link
            href={`/dashboard/patients/${id}/plans/${planId}/shopping`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <ShoppingBasket aria-hidden="true" />
            Lista de compras
          </Link>
          <Link
            href={`/api/plans/${planId}/pdf`}
            target="_blank"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <FileText aria-hidden="true" />
            Descargar PDF
          </Link>
          {hasWhatsapp ? (
            <form action={sendAction}>
              <Button type="submit" variant="outline" size="sm">
                <MessageCircle aria-hidden="true" />
                Enviar por WhatsApp
              </Button>
            </form>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title="El paciente no tiene WhatsApp registrado. Agrégalo en la ficha para enviar."
            >
              <MessageCircle aria-hidden="true" />
              Enviar por WhatsApp
            </Button>
          )}
        </div>
      </div>

      {sent === "1" && (
        <div className="rounded-md border border-accent bg-accent/10 px-4 py-3 text-sm text-foreground">
          Plan enviado al Daily Coach. Llegará al paciente por WhatsApp en
          unos segundos.
        </div>
      )}
      {saved_template === "1" && (
        <div className="rounded-md border border-accent bg-accent/10 px-4 py-3 text-sm text-foreground">
          Plan guardado como plantilla. Lo ves en{" "}
          <Link
            href="/dashboard/templates"
            className="font-medium underline-offset-4 hover:underline"
          >
            Plantillas
          </Link>
          .
        </div>
      )}
      {error && (
        <div className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-background p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Distribución de macros
          </p>
          <div className="mt-4">
            <MacrosDonut
              totalCalories={plan.total_calories ?? null}
              proteinG={plan.target_protein_g ?? null}
              carbsG={plan.target_carbs_g ?? null}
              fatG={plan.target_fat_g ?? null}
            />
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            VCT vs. objetivo
          </p>
          <div className="mt-4">
            <MacrosTargetComparison
              totalCalories={plan.total_calories ?? null}
              targetCalories={targetCalories}
              targetLabel={targetLabel}
            />
          </div>
        </div>
      </div>

      <PlanDetailedAnalysis
        macros={macroDetail}
        micros={planMicros}
        targets={nutritionTargets}
      />

      <div className="space-y-4">
        {(meals ?? []).map((meal) => {
          const mealItems = itemsByMeal.get(meal.id) ?? [];
          return (
            <div
              key={meal.id}
              className="rounded-lg border border-border bg-background p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {MEAL_TYPE_LABEL[meal.meal_type] ?? meal.meal_type}
                  </span>
                  <h2 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                    {meal.name}
                  </h2>
                  {meal.description && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {meal.description}
                    </p>
                  )}
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {meal.calories ?? 0} kcal
                  </p>
                  <p>
                    P {meal.protein_g ?? 0}g · C {meal.carbs_g ?? 0}g · G{" "}
                    {meal.fat_g ?? 0}g
                  </p>
                </div>
              </div>
              {mealItems.length > 0 && (
                <ul className="mt-4 divide-y divide-border rounded-md border border-border">
                  {mealItems.map((it) => {
                    const foodName =
                      (it.foods as { name?: string } | null)?.name ??
                      it.custom_name ??
                      "Alimento";
                    return (
                      <li
                        key={it.id}
                        className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm"
                      >
                        <span className="text-foreground">{foodName}</span>
                        <span className="text-xs text-muted-foreground">
                          {Number(it.quantity_g).toFixed(0)} g
                          {it.household_measure
                            ? ` · ${it.household_measure}`
                            : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {(!meals || meals.length === 0) && (
          <div className="rounded-md border border-dashed border-border bg-secondary/50 p-6 text-center text-sm text-muted-foreground">
            Este plan no tiene comidas. Genera uno nuevo o edítalo más adelante.
          </div>
        )}
      </div>

      <PlanIndications
        indications={indications}
        addAction={addIndicationAction}
        deleteAction={deleteIndicationAction}
        loadTemplateAction={loadStandardIndicationsAction}
      />

      <SharePlanPanel
        appUrl={appUrl}
        tokens={shareTokens}
        generateAction={generateShareTokenAction}
        revokeAction={revokeShareTokenAction}
      />

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <form action={duplicateAction}>
          <Button type="submit" variant="outline" size="sm">
            <Copy aria-hidden="true" />
            Duplicar
          </Button>
        </form>
        <form action={saveAsTemplateAction}>
          <Button type="submit" variant="outline" size="sm">
            <FileStack aria-hidden="true" />
            Guardar como plantilla
          </Button>
        </form>
        <form action={removeAction}>
          <Button type="submit" variant="outline" size="sm">
            <Trash2 className="size-4" aria-hidden="true" />
            Eliminar plan
          </Button>
        </form>
      </div>
    </div>
  );
}
