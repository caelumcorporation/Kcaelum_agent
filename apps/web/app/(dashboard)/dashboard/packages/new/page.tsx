import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PackageForm } from "@/components/dashboard/package-form";
import { PageHeader } from "@/components/dashboard/page-header";

import { createPackage } from "../actions";

type SearchParams = Promise<{ error?: string }>;

export default async function NewPackagePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;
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
        <PageHeader eyebrow="Comercial" title="Nuevo pack" />
      </div>
      <PackageForm
        action={createPackage}
        submitLabel="Crear pack"
        cancelHref="/dashboard/packages"
        error={error}
      />
    </div>
  );
}
