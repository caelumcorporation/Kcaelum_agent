import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { FoodForm } from "@/components/dashboard/food-form";
import { PageHeader } from "@/components/dashboard/page-header";

import { createFood } from "../actions";

type SearchParams = Promise<{ error?: string }>;

export default async function NewFoodPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard/foods"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al catálogo
        </Link>
        <PageHeader
          eyebrow="Catálogo"
          title="Nuevo alimento"
          sub="Solo tú verás este alimento. Aparecerá en el selector del Plan Generator junto al catálogo público."
        />
      </div>

      <FoodForm
        action={createFood}
        submitLabel="Agregar al catálogo"
        cancelHref="/dashboard/foods"
        error={error}
      />
    </div>
  );
}
