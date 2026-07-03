import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PlanBuilderSidebar,
  type ExchangeGroup,
} from "@/components/dashboard/plan-builder";
import {
  BuilderIntercambiosMatriz,
  type IntercambiosSeedMeal,
} from "@/components/dashboard/plan-builder/matriz-intercambios";
import {
  BuilderFlexible,
  type EquivGroupLib,
} from "@/components/dashboard/plan-builder/builder-flexible";
import {
  BuilderEstricto,
  type EstrictoFood,
} from "@/components/dashboard/plan-builder/builder-estricto";
import { BuilderTexto } from "@/components/dashboard/plan-builder/builder-texto";
import { BuilderIA } from "@/components/dashboard/plan-builder/builder-ia";
import {
  isBuilderFormat,
  BUILDER_FORMAT_LABEL,
  BUILDER_FORMAT_BADGE,
  type BuilderFormat,
  type PlanTargetsV2,
  type PatientClinicalContext,
} from "@/components/dashboard/plan-builder/types";
import { createClient } from "@/lib/supabase/server";

import {
  saveBuilderV2,
  generateIaDraft,
  recommendIntercambiosDistribution,
} from "./actions";

// Slots de comida válidos (deben coincidir con saveBuilderV2 / DB).
const VALID_MEAL_TYPES = new Set([
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner",
  "evening_snack",
]);

// Esqueleto de comidas a partir del meals_json de una plantilla. Solo nombres y
// tiempos (la distribución de intercambios no es derivable de plantillas viejas).
function seedMealsFromTemplate(mealsJson: unknown): IntercambiosSeedMeal[] {
  if (!Array.isArray(mealsJson)) return [];
  const out: IntercambiosSeedMeal[] = [];
  for (const raw of mealsJson) {
    if (!raw || typeof raw !== "object") continue;
    const m = raw as Record<string, unknown>;
    const mealType = String(m.meal_type ?? m.type ?? "");
    if (!VALID_MEAL_TYPES.has(mealType)) continue;
    const name =
      typeof m.name === "string" && m.name.trim() ? m.name.trim() : undefined;
    out.push({ meal_type: mealType, name, items: [] });
  }
  return out;
}

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  mode?: string;
  format?: string;
  kcal?: string;
  p?: string;
  c?: string;
  g?: string;
  macros_mode?: string;
  base?: string;
  diet_preset?: string;
}>;

// Formatos cuyo builder ya persiste (el resto muestra placeholder sin form).
const READY_FORMATS = new Set<BuilderFormat>([
  "intercambios",
  "flexible",
  "estricto",
  "texto",
  "ia",
]);

function resolveFormat(
  format: string | undefined,
  mode: string | undefined,
): BuilderFormat {
  if (isBuilderFormat(format)) return format;
  const legacy = mode ?? format;
  if (legacy === "estricto" || legacy === "strict") return "estricto";
  if (legacy === "equivalencias") return "flexible";
  return "intercambios";
}

function num(value: string | undefined): number | null {
  if (value == null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export default async function PlanBuilderPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { error } = sp;
  const format = resolveFormat(sp.format, sp.mode);

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, goal, initial_weight_kg, is_athlete, medical_conditions, allergies",
    )
    .eq("id", id)
    .maybeSingle();
  if (!patient) notFound();

  const { data: lastWeightMeasurement } = await supabase
    .from("measurements")
    .select("weight_kg")
    .eq("patient_id", id)
    .not("weight_kg", "is", null)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const weightKg =
    patient.initial_weight_kg ??
    (lastWeightMeasurement?.weight_kg != null
      ? Number(lastWeightMeasurement.weight_kg)
      : null);

  const targets: PlanTargetsV2 = {
    kcal: num(sp.kcal),
    protein_g: num(sp.p),
    carbs_g: num(sp.c),
    fat_g: num(sp.g),
  };

  const clinicalContext: PatientClinicalContext = {
    full_name: patient.full_name,
    weight_kg: weightKg,
    goal: patient.goal ?? null,
    is_athlete: Boolean(patient.is_athlete),
    medical_conditions: patient.medical_conditions ?? null,
    allergies: patient.allergies ?? null,
  };

  // Datos específicos del builder de intercambios.
  let exchangeGroups: ExchangeGroup[] = [];
  if (format === "intercambios") {
    const { data: groupsRaw } = await supabase
      .from("exchange_groups")
      .select(
        "id, code, name, kcal_per_serving, carbs_per_serving_g, protein_per_serving_g, fat_per_serving_g, order_index, macro_category, is_default",
      )
      .order("order_index");
    exchangeGroups = (groupsRaw ?? []).map((g) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      kcal_per_serving: Number(g.kcal_per_serving),
      carbs_per_serving_g: Number(g.carbs_per_serving_g),
      protein_per_serving_g: Number(g.protein_per_serving_g),
      fat_per_serving_g: Number(g.fat_per_serving_g),
      order_index: g.order_index,
      macro_category: g.macro_category ?? null,
      is_default: Boolean(g.is_default),
    }));
  }

  // Punto de partida del builder de intercambios (wizard → base):
  //   base=ai            → recomendación con IA al abrir (cliente).
  //   base=template:<id> → precarga el esqueleto de comidas de la plantilla.
  let intercambiosInitialMeals: IntercambiosSeedMeal[] | undefined;
  let intercambiosAiAssist = false;
  if (format === "intercambios" && typeof sp.base === "string" && sp.base) {
    if (sp.base === "ai") {
      intercambiosAiAssist = true;
    } else if (sp.base.startsWith("template:")) {
      const templateId = sp.base.slice("template:".length);
      if (templateId) {
        const { data: tpl } = await supabase
          .from("plan_templates")
          .select("meals_json")
          .eq("id", templateId)
          .maybeSingle();
        const seeded = seedMealsFromTemplate(tpl?.meals_json);
        if (seeded.length > 0) intercambiosInitialMeals = seeded;
      }
    }
  }

  // Librería de equivalencias del profesional para el builder flexible (mig
  // 0065). RLS limita a los grupos propios. Tolerante: si la tabla no existe,
  // lista vacía y el builder muestra su estado vacío.
  let equivLibrary: EquivGroupLib[] = [];
  if (format === "flexible") {
    const groupsRes = await supabase
      .from("equivalence_groups")
      .select("id, name, meal_type, display_order")
      .order("display_order");
    if (!groupsRes.error && groupsRes.data && groupsRes.data.length > 0) {
      const groupIds = groupsRes.data.map((g) => g.id as string);
      const [itemsRes, foodsRes] = await Promise.all([
        supabase
          .from("equivalence_group_items")
          .select(
            "id, group_id, food_id, amount_grams, amount_units, unit_label, display_order",
          )
          .in("group_id", groupIds)
          .order("display_order"),
        supabase
          .from("foods")
          .select("id, name, calories_per_100g, protein_g, carbs_g, fat_g"),
      ]);
      const foodById = new Map(
        (foodsRes.data ?? []).map((f) => [f.id as string, f]),
      );
      const itemsByGroup = new Map<string, typeof itemsRes.data>();
      (itemsRes.data ?? []).forEach((it) => {
        const gid = it.group_id as string;
        const arr = itemsByGroup.get(gid) ?? [];
        arr!.push(it);
        itemsByGroup.set(gid, arr);
      });
      equivLibrary = groupsRes.data.map((g) => {
        const items = itemsByGroup.get(g.id as string) ?? [];
        const options = (items ?? []).map((it) => {
          const food = it.food_id ? foodById.get(it.food_id as string) : null;
          const grams =
            it.amount_grams != null ? Number(it.amount_grams) : null;
          const factor = grams != null ? grams / 100 : 0;
          const per100 = food?.calories_per_100g ?? 0;
          const amountLabel =
            grams != null
              ? `${grams} g`
              : it.amount_units != null
                ? `${it.amount_units} ${it.unit_label ?? "u"}`
                : "";
          return {
            id: it.id as string,
            label: `${food?.name ?? "Alimento"}${amountLabel ? ` · ${amountLabel}` : ""}`,
            kcal: Math.round(Number(per100) * factor),
            protein_g: Math.round(Number(food?.protein_g ?? 0) * factor),
            carbs_g: Math.round(Number(food?.carbs_g ?? 0) * factor),
            fat_g: Math.round(Number(food?.fat_g ?? 0) * factor),
          };
        });
        return {
          id: g.id as string,
          name: (g.name as string) ?? "Grupo",
          meal_type: null,
          options,
        };
      });
    }
  }

  // Catálogo de alimentos para el autocomplete del builder estricto.
  let estrictoFoods: EstrictoFood[] = [];
  if (format === "estricto") {
    const { data: foodsRaw } = await supabase
      .from("foods")
      .select("id, name, calories_per_100g, protein_g, carbs_g, fat_g")
      .order("name");
    estrictoFoods = (foodsRaw ?? []).map((f) => ({
      id: f.id as string,
      name: (f.name as string) ?? "",
      kcal100: Number(f.calories_per_100g ?? 0),
      p100: Number(f.protein_g ?? 0),
      c100: Number(f.carbs_g ?? 0),
      f100: Number(f.fat_g ?? 0),
    }));
  }

  // Comidas típicas del paciente para el quick-fill del builder de texto.
  let typicalMealsText: string | null = null;
  if (format === "texto") {
    const { data: tm } = await supabase
      .from("patients")
      .select("typical_meals")
      .eq("id", id)
      .maybeSingle();
    const raw = (tm?.typical_meals ?? null) as unknown;
    if (Array.isArray(raw) && raw.length > 0) {
      typicalMealsText = raw
        .map((entry) => {
          if (typeof entry === "string") return `- ${entry}`;
          if (entry && typeof entry === "object") {
            const o = entry as Record<string, unknown>;
            const label = o.meal ?? o.name ?? o.time ?? "";
            const content = o.description ?? o.content ?? o.foods ?? "";
            return `- ${[label, content].filter(Boolean).join(": ")}`;
          }
          return null;
        })
        .filter(Boolean)
        .join("\n");
    }
  }

  const today = new Date().toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const defaultTitle = `Plan ${BUILDER_FORMAT_LABEL[format]} — ${today}`;
  const ready = READY_FORMATS.has(format);
  const validatorDisabled = format === "texto";

  const save = saveBuilderV2.bind(null, id);
  const recommendIntercambios = recommendIntercambiosDistribution.bind(
    null,
    id,
    targets,
  );

  const header = (
    <div>
      <Link
        href={`/dashboard/patients/${id}/plans/new`}
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Cambiar formato
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
          {BUILDER_FORMAT_LABEL[format]}
        </h1>
        <span className="rounded-full bg-accent-glow px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-accent">
          {BUILDER_FORMAT_BADGE[format]}
        </span>
      </div>
      <p className="mt-1 text-ink-muted">Para {patient.full_name}.</p>
    </div>
  );

  const errorBanner = error ? (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
    >
      {error}
    </p>
  ) : null;

  // Builder principal según formato.
  const mainContent =
    format === "intercambios" ? (
      <BuilderIntercambiosMatriz
        groups={exchangeGroups}
        targets={targets}
        initialMeals={intercambiosInitialMeals}
        aiAssist={intercambiosAiAssist}
        recommend={recommendIntercambios}
      />
    ) : format === "flexible" ? (
      <BuilderFlexible library={equivLibrary} targets={targets} />
    ) : format === "estricto" ? (
      <BuilderEstricto foods={estrictoFoods} targets={targets} />
    ) : format === "texto" ? (
      <BuilderTexto targets={targets} typicalMealsText={typicalMealsText} />
    ) : (
      <BuilderIA generate={generateIaDraft.bind(null, id)} targets={targets} />
    );

  if (!ready) {
    // Placeholder + sidebar (preview), sin form hasta que el lote lo implemente.
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        {header}
        {errorBanner}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <main className="min-w-0 xl:col-span-2">{mainContent}</main>
          <div className="xl:col-span-1">
            <PlanBuilderSidebar
              targets={targets}
              patient={clinicalContext}
              validatorDisabled={validatorDisabled}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <form action={save} className="mx-auto max-w-7xl space-y-6">
      <input type="hidden" name="builder_format" value={format} />
      {sp.diet_preset ? (
        <input type="hidden" name="diet_preset" value={sp.diet_preset} />
      ) : null}
      {header}
      {errorBanner}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4">
        <label className="flex-1 space-y-1.5">
          <span className="text-xs font-medium text-ink-muted">
            Título del plan
          </span>
          <Input name="title" defaultValue={defaultTitle} required />
        </label>
        {format === "intercambios" ? (
          <p className="self-end pb-2 text-xs text-ink-faint">
            Distribuye los intercambios y pulsa{" "}
            <strong className="text-ink-muted">Continuar</strong> para asignar
            subtipos.
          </p>
        ) : (
          <Button type="submit">
            <Save aria-hidden="true" />
            Guardar plan
          </Button>
        )}
      </div>

      {format === "intercambios" ? (
        // Intercambios: el resumen del día va a la derecha de la matriz (dentro
        // del componente) y el validador / lista de compras / multi-semana van
        // a todo el ancho debajo.
        <div className="space-y-6">
          <div className="min-w-0">{mainContent}</div>
          <PlanBuilderSidebar
            targets={targets}
            patient={clinicalContext}
            layout="row"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <main className="min-w-0 xl:col-span-2">{mainContent}</main>
          <div className="xl:col-span-1">
            <PlanBuilderSidebar targets={targets} patient={clinicalContext} />
          </div>
        </div>
      )}
    </form>
  );
}
