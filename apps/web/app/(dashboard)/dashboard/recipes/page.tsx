import Link from "next/link";
import { cookies } from "next/headers";
import { ChefHat, Plus } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { formatRecipeCategory } from "@/components/dashboard/recipe-form";

type SearchParams = Promise<{ scope?: string; category?: string }>;

type IngredientRow = {
  quantity_g: number | null;
  food: { calories_per_100g: number | null } | null;
};
type RecipeRow = {
  id: string;
  name: string;
  category: string;
  difficulty: string;
  visibility: string;
  servings: number | null;
  professional_id: string;
  created_at: string;
  recipe_ingredients: IngredientRow[] | null;
};

const SCOPES: { value: string; label: string }[] = [
  { value: "mine", label: "Mis recetas" },
  { value: "community", label: "Comunidad Kcaelum" },
  { value: "verified", label: "Verificadas" },
  { value: "official", label: "Oficiales" },
];

const DIFFICULTY_LABEL: Record<string, string> = {
  facil: "Fácil",
  medio: "Medio",
  dificil: "Difícil",
};

function sourceBadge(r: RecipeRow, userId: string) {
  if (r.visibility === "kcaelum_official") {
    return { label: "Oficial", className: "bg-emerald-100 text-emerald-800" };
  }
  if (r.visibility === "kcaelum_verified") {
    return { label: "✓ Verificada", className: "bg-accent text-accent-foreground" };
  }
  if (r.professional_id === userId) {
    return { label: "👤 Mía", className: "bg-secondary text-foreground" };
  }
  if (r.visibility === "community") {
    return { label: "🌍 Comunidad", className: "bg-orange-100 text-orange-800" };
  }
  return { label: "—", className: "bg-secondary text-muted-foreground" };
}

function kcalPerServing(r: RecipeRow): number {
  const total = (r.recipe_ingredients ?? []).reduce((acc, ing) => {
    const cal = ing.food?.calories_per_100g ?? 0;
    const q = ing.quantity_g ?? 0;
    return acc + (cal * q) / 100;
  }, 0);
  const s = r.servings && r.servings > 0 ? r.servings : 1;
  return total / s;
}

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { scope = "mine", category = "" } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id ?? "";

  let query = supabase
    .from("recipes")
    .select(
      "id, name, category, difficulty, visibility, servings, professional_id, created_at, " +
        "recipe_ingredients(quantity_g, food:foods(calories_per_100g))",
    )
    .order("created_at", { ascending: false });

  // El RLS ya restringe a propias + comunidad. Afinamos por scope.
  if (scope === "mine") {
    query = query.eq("professional_id", userId);
  } else if (scope === "community") {
    query = query.eq("visibility", "community");
  } else if (scope === "verified") {
    query = query.eq("visibility", "kcaelum_verified");
  } else if (scope === "official") {
    query = query.eq("visibility", "kcaelum_official");
  }
  if (category) {
    query = query.eq("category", category);
  }

  const { data } = await query;
  const recipes = (data ?? []) as unknown as RecipeRow[];

  const categories = Array.from(
    new Set(recipes.map((r) => r.category)),
  ).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kc-eyebrow mb-2">Recetas</p>
          <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
            Recetas
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Tus recetas y las que comparte la red Kcaelum.
          </p>
        </div>
        <Link
          href="/dashboard/recipes/new"
          className={cn(buttonVariants({ variant: "default" }))}
        >
          <Plus aria-hidden="true" />
          Añadir receta
        </Link>
      </div>

      {/* Filtros de scope */}
      <div className="flex flex-wrap gap-2">
        {SCOPES.map((s) => {
          const active = scope === s.value;
          const params = new URLSearchParams();
          params.set("scope", s.value);
          if (category) params.set("category", category);
          return (
            <Link
              key={s.value}
              href={`/dashboard/recipes?${params.toString()}`}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </Link>
          );
        })}
      </div>

      {/* Filtro de categoría */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Link
            href={`/dashboard/recipes?scope=${scope}`}
            className={cn(
              "rounded-md px-2 py-1",
              !category
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Todas
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              href={`/dashboard/recipes?scope=${scope}&category=${c}`}
              className={cn(
                "rounded-md px-2 py-1",
                category === c
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {formatRecipeCategory(c)}
            </Link>
          ))}
        </div>
      )}

      {recipes.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Aún no hay recetas en esta vista"
          description="Crea tu primera receta para reutilizarla en los planes y ahorrar tiempo en cada consulta."
          cta={
            <Link
              href="/dashboard/recipes/new"
              className={cn(buttonVariants({ variant: "primary" }))}
            >
              <Plus aria-hidden="true" /> Nueva receta
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {recipes.map((r) => {
            const badge = sourceBadge(r, userId);
            const editable = r.professional_id === userId;
            const href = editable
              ? `/dashboard/recipes/${r.id}/edit`
              : `/dashboard/recipes/${r.id}`;
            return (
              <Link
                key={r.id}
                href={href}
                className="kc-card-lift overflow-hidden rounded-2xl border border-border bg-surface"
              >
                <div className="relative grid h-24 place-items-center bg-gradient-to-br from-[#e8dfc8] to-[#d8cfb8] text-ink-faint">
                  <ChefHat className="size-7" aria-hidden="true" />
                  {r.professional_id !== userId ? (
                    <span className="absolute right-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-ink-muted">
                      {badge.label}
                    </span>
                  ) : null}
                </div>
                <div className="px-4 py-3">
                  <div className="font-display-sans text-[14px] font-semibold text-ink">
                    {r.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-ink-faint">
                    {kcalPerServing(r).toFixed(0)} kcal ·{" "}
                    {r.servings ?? 1} {(r.servings ?? 1) === 1 ? "porc." : "porc."}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-ink-faint">
                    {formatRecipeCategory(r.category)} ·{" "}
                    {DIFFICULTY_LABEL[r.difficulty] ?? r.difficulty}
                  </div>
                </div>
              </Link>
            );
          })}
          <Link
            href="/dashboard/recipes/new"
            className="grid min-h-[155px] place-items-center rounded-2xl border border-dashed border-border-strong text-sm text-ink-muted transition-colors hover:border-accent hover:text-ink"
          >
            + Nueva receta
          </Link>
        </div>
      )}
    </div>
  );
}
