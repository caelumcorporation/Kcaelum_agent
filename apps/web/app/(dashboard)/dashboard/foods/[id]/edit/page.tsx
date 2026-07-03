import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FoodForm } from "@/components/dashboard/food-form";
import { PageHeader } from "@/components/dashboard/page-header";
import { createClient } from "@/lib/supabase/server";

import { updateFood, deleteFood } from "../../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string }>;

export default async function EditFoodPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: food } = await supabase
    .from("foods")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!food) notFound();

  async function update(formData: FormData) {
    "use server";
    await updateFood(id, formData);
  }
  async function remove() {
    "use server";
    await deleteFood(id);
  }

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
        <PageHeader eyebrow="Catálogo" title="Editar alimento" />
      </div>

      <FoodForm
        action={update}
        defaults={food}
        submitLabel="Guardar cambios"
        cancelHref="/dashboard/foods"
        error={error}
      />

      <form action={remove} className="border-t border-border pt-4">
        <Button type="submit" variant="outline" size="sm">
          <Trash2 className="size-4" aria-hidden="true" />
          Eliminar alimento
        </Button>
      </form>
    </div>
  );
}
