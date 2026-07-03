import { cookies } from "next/headers";
import { Package as PackageIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  NewPackButton,
  EditPackButton,
} from "@/components/dashboard/packages/pack-form-modal";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { PackagePrice } from "./package-price";

export default async function PackagesPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: packages } = await supabase
    .from("packages")
    .select(
      "id, name, description, price_pen, duration_days, num_consultations, num_plans, active, created_at",
    )
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Comercial"
        title="Packs de venta"
        sub="Define los paquetes que ofreces a tus pacientes."
        actions={<NewPackButton />}
      />

      <div className="rounded-md border border-border bg-accent-glow p-3 text-xs text-accent">
        Los pagos automáticos vía Yape / Plin / tarjeta estarán disponibles
        pronto. Por ahora puedes registrar cobros manualmente desde Finanzas.
      </div>

      {(!packages || packages.length === 0) && (
        <EmptyState
          icon={PackageIcon}
          title="Aún no tienes packs"
          description="Los packs te ayudan a empaquetar consultas y plan en una sola oferta. Ejemplos: «Consulta única», «Pack 1 mes», «Pack 3 meses»."
          cta={<NewPackButton />}
        />
      )}

      {packages && packages.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(() => {
            // Pack destacado = el de mayor precio (card oscura del mockup),
            // solo si hay más de uno para que el contraste tenga sentido.
            const featuredId =
              packages.length > 1
                ? packages.reduce((a, b) =>
                    Number(b.price_pen ?? 0) > Number(a.price_pen ?? 0) ? b : a,
                  ).id
                : null;
            return packages.map((p, i) => {
              const featured = p.id === featuredId;
              return (
                <div
                  key={p.id}
                  className={cn(
                    "kc-enter-item kc-card-lift flex flex-col rounded-2xl p-6",
                    featured
                      ? "bg-accent text-white"
                      : "border border-border bg-surface",
                  )}
                  style={{ "--kc-i": Math.min(i, 11) } as React.CSSProperties}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3
                      className={cn(
                        "font-mono text-[9px] uppercase tracking-[0.14em]",
                        featured ? "text-white/60" : "text-ink-faint",
                      )}
                    >
                      {p.name}
                    </h3>
                    <Badge
                      variant={featured ? "muted" : p.active ? "accent" : "muted"}
                      size="sm"
                    >
                      {p.active ? "Activo" : "Pausado"}
                    </Badge>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-1">
                    <PackagePrice price={Number(p.price_pen ?? 0)} dark={featured} />
                    {p.duration_days ? (
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          featured ? "text-white/60" : "text-ink-faint",
                        )}
                      >
                        / {p.duration_days} días
                      </span>
                    ) : null}
                  </div>
                  {p.description ? (
                    <p
                      className={cn(
                        "mt-3 text-[12.5px] leading-[1.9]",
                        featured ? "text-white/85" : "text-ink-muted",
                      )}
                    >
                      {p.description}
                    </p>
                  ) : null}
                  <ul
                    className={cn(
                      "mt-3 space-y-1 text-[12.5px] leading-[1.9]",
                      featured ? "text-white/85" : "text-ink-muted",
                    )}
                  >
                    {p.num_consultations != null && (
                      <li>· {p.num_consultations} consultas incluidas</li>
                    )}
                    {p.num_plans != null && <li>· {p.num_plans} planes IA</li>}
                  </ul>
                  <div
                    className={cn(
                      "mt-4 flex items-center gap-3 border-t pt-3 text-xs",
                      featured ? "border-white/20" : "border-border",
                    )}
                  >
                    <EditPackButton
                      dark={featured}
                      pack={{
                        id: p.id,
                        name: p.name,
                        description: p.description,
                        price_pen:
                          p.price_pen == null ? null : Number(p.price_pen),
                        duration_days: p.duration_days,
                        num_consultations: p.num_consultations,
                        num_plans: p.num_plans,
                        active: p.active,
                      }}
                    />
                    <span
                      title="Próximamente — necesita CULQI_SECRET_KEY"
                      className={featured ? "text-white/50" : "text-ink-faint"}
                    >
                      Generar link de pago
                    </span>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}
    </div>
  );
}
