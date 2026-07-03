"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// CRUD de indicaciones clínicas de un plan. El RLS de plan_indications ya
// restringe a planes del profesional autenticado, así que estas actions no
// reimplementan la verificación de propiedad (la BD la aplica).

const VALID_TYPES = new Set([
  "horarios",
  "reglas",
  "digestion",
  "hidratacion",
  "suplementos",
  "recovery",
  "vino_alcohol",
  "trasnoche",
  "consulta",
  "otros",
]);

function viewPath(patientId: string, planId: string) {
  return `/dashboard/patients/${patientId}/plans/${planId}`;
}

export async function addIndication(
  patientId: string,
  planId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const typeRaw = formData.get("type");
  const type =
    typeof typeRaw === "string" && VALID_TYPES.has(typeRaw) ? typeRaw : "otros";
  const title =
    typeof formData.get("title") === "string"
      ? (formData.get("title") as string).trim() || null
      : null;
  const content =
    typeof formData.get("content") === "string"
      ? (formData.get("content") as string).trim()
      : "";
  const orderRaw = formData.get("order_index");
  const order_index =
    typeof orderRaw === "string" && orderRaw.trim() !== ""
      ? Number(orderRaw)
      : 0;

  if (content === "") {
    revalidatePath(viewPath(patientId, planId));
    return;
  }

  await supabase.from("plan_indications").insert({
    meal_plan_id: planId,
    type,
    title,
    content,
    order_index: Number.isFinite(order_index) ? order_index : 0,
  });

  revalidatePath(viewPath(patientId, planId));
}

export async function deleteIndication(
  patientId: string,
  planId: string,
  indicationId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("plan_indications").delete().eq("id", indicationId);

  revalidatePath(viewPath(patientId, planId));
}

// Indicaciones estándar pre-cargables (Bruno las puede ajustar luego).
const STANDARD_TEMPLATE: { type: string; content: string }[] = [
  {
    type: "reglas",
    content:
      "La cena se hace todos los días, exista o no hambre. Es la palanca del plan.",
  },
  {
    type: "horarios",
    content:
      "Pesa los alimentos las primeras 2 semanas. Después, ojo entrenado.",
  },
  {
    type: "reglas",
    content:
      "Las verduras son de consumo ilimitado en todos los tiempos de comida.",
  },
  {
    type: "hidratacion",
    content: "Hidratación: 2.5 a 3 litros de agua al día.",
  },
  {
    type: "consulta",
    content:
      "Antes de consumir algo fuera del plan, escríbeme por WhatsApp.",
  },
];

export async function loadStandardIndications(
  patientId: string,
  planId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Continúa la numeración después de las existentes.
  const { data: existing } = await supabase
    .from("plan_indications")
    .select("order_index")
    .eq("meal_plan_id", planId)
    .order("order_index", { ascending: false })
    .limit(1);
  const base =
    existing && existing.length > 0 ? (existing[0]!.order_index ?? 0) + 1 : 0;

  await supabase.from("plan_indications").insert(
    STANDARD_TEMPLATE.map((t, idx) => ({
      meal_plan_id: planId,
      type: t.type,
      title: null,
      content: t.content,
      order_index: base + idx,
    })),
  );

  revalidatePath(viewPath(patientId, planId));
}
