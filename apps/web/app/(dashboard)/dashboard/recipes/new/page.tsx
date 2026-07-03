import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { RecipeForm } from "@/components/dashboard/recipe-form";

import { createRecipe } from "../actions";

type SearchParams = Promise<{ error?: string }>;

export default async function NewRecipePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard/recipes"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a recetas
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          Nueva receta
        </h1>
        <p className="mt-2 text-muted-foreground">
          Agrega ingredientes desde tu BD y la red Kcaelum; los nutrientes por
          porción se calculan solos.
        </p>
      </div>

      <RecipeForm
        action={createRecipe}
        submitLabel="Guardar receta"
        cancelHref="/dashboard/recipes"
        error={error}
      />
    </div>
  );
}
