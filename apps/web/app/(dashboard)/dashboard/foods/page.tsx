import Link from "next/link";
import { Plus } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { FoodsSearch } from "@/components/dashboard/foods-search";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";

export default function FoodsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catálogo"
        title="Alimentos"
        sub="Busca en tu BD, la Tabla Peruana (INS), USDA y Open Food Facts. Agrega externos a tu base o crea los tuyos."
        actions={
          <Link
            href="/dashboard/foods/new"
            className={cn(buttonVariants({ variant: "primary", size: "default" }))}
          >
            <Plus aria-hidden="true" />
            Nuevo alimento
          </Link>
        }
      />

      <FoodsSearch />
    </div>
  );
}
