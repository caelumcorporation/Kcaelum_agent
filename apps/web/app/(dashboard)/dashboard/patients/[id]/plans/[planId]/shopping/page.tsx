import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, ShoppingBasket, Sparkles } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import {
  buildShoppingList,
  type ShoppingItem,
} from "@/lib/plans/shopping-list";

type Params = Promise<{ id: string; planId: string }>;

const CATEGORY_LABEL: Record<string, string> = {
  frutas: "Frutas",
  verduras: "Verduras",
  tuberculos_andinos: "Tubérculos andinos",
  cereales: "Cereales",
  cereales_andinos: "Cereales andinos",
  legumbres: "Menestras",
  carnes: "Carnes",
  pescados: "Pescados y mariscos",
  lacteos: "Lácteos",
  huevos: "Huevos",
  bebidas: "Bebidas",
  grasas: "Grasas y semillas",
  azucares: "Azúcares",
  comidas_preparadas: "Comidas preparadas",
  snacks: "Snacks",
  otros: "Otros",
};

export default async function ShoppingListPage({
  params,
}: {
  params: Params;
}) {
  const { id, planId } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id, title, patient_id")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) notFound();

  const { data: patient } = await supabase
    .from("patients")
    .select("full_name")
    .eq("id", id)
    .maybeSingle();

  const list = await buildShoppingList(supabase, planId);

  // Agrupamos por categoría para la vista.
  const groupedByCategory = new Map<string, ShoppingItem[]>();
  (list?.items ?? []).forEach((it) => {
    const cat = it.category ?? "otros";
    const arr = groupedByCategory.get(cat) ?? [];
    arr.push(it);
    groupedByCategory.set(cat, arr);
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}/plans/${planId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al plan
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          Lista de compras
        </h1>
        <p className="mt-2 text-muted-foreground">
          {plan.title}
          {patient?.full_name ? ` · ${patient.full_name}` : ""}. Suma todos los
          alimentos de este plan en una sola lista, agrupada por categoría.
        </p>
      </div>

      {list?.protein_rotation && (
        <div className="rounded-lg border border-primary/30 bg-accent p-5 text-accent-foreground">
          <div className="flex items-start gap-3">
            <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-background text-primary">
              <Sparkles className="size-4" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">
                Sugerencia de rotación de proteínas
              </p>
              <p className="mt-1 text-sm leading-relaxed">
                El plan repite <strong>{list.protein_rotation.current_pick}</strong>{" "}
                en {list.protein_rotation.servings_in_plan} comidas. Para
                evitar monotonía y aportar variedad de aminoácidos, considera
                rotar con:
              </p>
              {list.protein_rotation.alternatives.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                  {list.protein_rotation.alternatives.map((a) => (
                    <li
                      key={a.id}
                      className="rounded-full border border-primary/40 bg-background px-2 py-0.5 text-accent-foreground"
                    >
                      {a.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs opacity-80">
                  (No encontramos alternativas en el catálogo. Agrega pescados,
                  menestras o huevos al catálogo del paciente para que aparezcan
                  acá.)
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {(!list || list.items.length === 0) && (
        <div className="rounded-lg border border-dashed border-border bg-secondary/50 p-12 text-center">
          <ShoppingBasket
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm text-muted-foreground">
            Este plan no tiene items para listar.
          </p>
        </div>
      )}

      {Array.from(groupedByCategory.entries()).map(([category, items]) => (
        <section
          key={category}
          className="rounded-lg border border-border bg-background p-5"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {CATEGORY_LABEL[category] ?? category}
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {items.map((it) => (
              <li
                key={`${it.food_id ?? it.name}`}
                className="flex items-baseline justify-between gap-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{it.name}</p>
                  {it.household_measures.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {it.household_measures.join(" · ")}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  {it.total_quantity_g > 0 && (
                    <p className="text-sm font-semibold text-foreground">
                      {Math.round(it.total_quantity_g)} g
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {it.appears_in_meals} comida{it.appears_in_meals === 1 ? "" : "s"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="text-xs text-muted-foreground">
        Esta lista suma los alimentos del plan tal cual están definidos.
        Cuando el plan se arme por intercambios (Etapa 2), las cantidades
        pueden ser indicativas (porción ≈ medida casera) más que exactas en
        gramos.
      </p>
    </div>
  );
}
