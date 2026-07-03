import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PackageForm } from "@/components/dashboard/package-form";
import { PageHeader } from "@/components/dashboard/page-header";
import { createClient } from "@/lib/supabase/server";

import { deletePackage, updatePackage } from "../../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string }>;

export default async function EditPackagePage({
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

  const { data: pack } = await supabase
    .from("packages")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!pack) notFound();

  async function update(formData: FormData) {
    "use server";
    await updatePackage(id, formData);
  }
  async function remove() {
    "use server";
    await deletePackage(id);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/packages"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a packs
        </Link>
        <PageHeader eyebrow="Comercial" title="Editar pack" />
      </div>

      <PackageForm
        action={update}
        defaults={pack}
        submitLabel="Guardar cambios"
        cancelHref="/dashboard/packages"
        error={error}
      />

      <form action={remove} className="border-t border-border pt-4">
        <Button type="submit" variant="outline" size="sm">
          <Trash2 className="size-4" aria-hidden="true" />
          Eliminar pack
        </Button>
      </form>
    </div>
  );
}
