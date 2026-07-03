import { notFound } from "next/navigation";

import { createServiceClient } from "@/lib/supabase/service";
import { indicationTypeLabel } from "@/components/dashboard/plan-indications";
import { MarkMealButton } from "@/components/public/mark-meal-button";

// Ruta pública (sin auth) del HTML compartible del plan: /plan/<token>.
// El token actúa como credencial. Resolvemos el meal_plan_id con la RPC
// resolve_plan_share_token (SECURITY DEFINER) usando el service client, ya que
// no hay sesión de usuario. Mobile-first.

export const dynamic = "force-dynamic";

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

type ItemRow = {
  id: string;
  meal_id: string;
  custom_name: string | null;
  quantity_g: number | null;
  household_measure: string | null;
  order_index: number | null;
  foods: { name: string } | null;
};

export default async function PublicPlanPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  // 1. Resolver el token a un meal_plan_id (activo / no expirado).
  const { data: mealPlanId } = await supabase.rpc("resolve_plan_share_token", {
    p_token: token,
  });
  if (!mealPlanId || typeof mealPlanId !== "string") notFound();

  // 2. Cargar el plan + branding + comidas + items + indicaciones.
  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id, professional_id, title, description, total_calories")
    .eq("id", mealPlanId)
    .maybeSingle();
  if (!plan) notFound();

  const [{ data: professional }, { data: meals }, { data: indicationsRaw }] =
    await Promise.all([
      supabase
        .from("professionals")
        .select(
          "full_name, specialty, pdf_tagline, pdf_accent_color, legal_disclaimer",
        )
        .eq("id", plan.professional_id)
        .maybeSingle(),
      supabase
        .from("meals")
        .select("id, meal_type, name, description, calories, order_index")
        .eq("meal_plan_id", plan.id)
        .order("order_index"),
      supabase
        .from("plan_indications")
        .select("id, type, title, content, order_index")
        .eq("meal_plan_id", plan.id)
        .order("order_index"),
    ]);

  const mealIds = (meals ?? []).map((m) => m.id);
  const { data: items } =
    mealIds.length > 0
      ? await supabase
          .from("meal_items")
          .select(
            "id, meal_id, custom_name, quantity_g, household_measure, order_index, foods(name)",
          )
          .in("meal_id", mealIds)
          .order("order_index")
      : { data: [] as ItemRow[] };

  const itemsByMeal = new Map<string, ItemRow[]>();
  ((items ?? []) as unknown as ItemRow[]).forEach((it) => {
    const arr = itemsByMeal.get(it.meal_id) ?? [];
    arr.push(it);
    itemsByMeal.set(it.meal_id, arr);
  });

  const accent =
    professional?.pdf_accent_color &&
    /^#[0-9a-fA-F]{6}$/.test(professional.pdf_accent_color)
      ? professional.pdf_accent_color
      : "#1F4E3D";

  // Branding extendido (migración 0028). Query tolerante: si las columnas no
  // existen aún, Supabase devuelve error (no lanza) y caemos a los pdf_*.
  const { data: brand } = await supabase
    .from("professionals")
    .select("brand_name, logo_url")
    .eq("id", plan.professional_id)
    .maybeSingle();
  const brandName = brand?.brand_name?.trim() || professional?.full_name;

  const indications = indicationsRaw ?? [];

  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-cream px-4 py-8 text-ink">
      {/* Header con marca del nutri */}
      <header
        className="rounded-2xl px-5 py-6 text-white"
        style={{ backgroundColor: accent }}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] opacity-80">
          Plan alimentario
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-[-0.02em]">
          {plan.title}
        </h1>
        {brandName && (
          <p className="mt-2 text-sm opacity-90">
            {brandName}
            {professional?.specialty ? ` · ${professional.specialty}` : ""}
          </p>
        )}
        {plan.total_calories ? (
          <p className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-xs">
            {plan.total_calories} kcal objetivo
          </p>
        ) : null}
      </header>

      {plan.description && (
        <p className="mt-4 text-sm text-ink-muted">{plan.description}</p>
      )}

      {/* Comidas */}
      <section className="mt-6 space-y-4">
        {(meals ?? []).map((meal) => {
          const mealItems = itemsByMeal.get(meal.id) ?? [];
          return (
            <article
              key={meal.id}
              className="rounded-xl border border-border bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                    {MEAL_LABEL[meal.meal_type] ?? meal.meal_type}
                  </p>
                  <h2 className="font-display-sans text-lg font-semibold text-ink">
                    {meal.name}
                  </h2>
                </div>
                {meal.calories ? (
                  <span className="shrink-0 font-mono text-sm text-ink-muted">
                    {meal.calories} kcal
                  </span>
                ) : null}
              </div>

              {mealItems.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {mealItems.map((it) => (
                    <li key={it.id} className="flex justify-between gap-3 text-sm">
                      <span className="text-ink">
                        {it.foods?.name ?? it.custom_name ?? "Alimento"}
                      </span>
                      <span className="shrink-0 font-mono text-ink-muted">
                        {it.quantity_g ? `${it.quantity_g} g` : ""}
                        {it.household_measure ? ` · ${it.household_measure}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {meal.description && (
                <p className="mt-2 text-xs text-ink-muted">{meal.description}</p>
              )}

              <div className="mt-3">
                <MarkMealButton token={token} mealId={meal.id} accent={accent} />
              </div>
            </article>
          );
        })}
      </section>

      {/* Indicaciones clínicas */}
      {indications.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="font-display-sans text-lg font-semibold text-ink">
            Indicaciones
          </h2>
          {indications.map((ind) => (
            <div key={ind.id} className="rounded-lg bg-surface-soft p-3">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-faint">
                {ind.title?.trim() || indicationTypeLabel(ind.type)}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink">
                {ind.content}
              </p>
            </div>
          ))}
        </section>
      )}

      <section className="mt-10 rounded-lg border border-border bg-surface-soft p-4">
        <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
          Aviso
        </p>
        <p className="text-[11px] leading-relaxed text-ink-muted">
          {professional?.legal_disclaimer?.trim() ||
            "Este plan alimentario es orientativo y fue elaborado de forma individual según la información proporcionada. No reemplaza una consulta médica ni el diagnóstico, tratamiento o indicaciones de un profesional de la salud. Ante cualquier síntoma, condición preexistente, embarazo, lactancia o medicación, consulta a tu médico antes de iniciar cambios en tu alimentación."}
        </p>
      </section>

      <footer className="mt-6 border-t border-border pt-4 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
        {professional?.pdf_tagline?.trim() || "Generado con KCAELUM NUTRITION"}
      </footer>
    </main>
  );
}
