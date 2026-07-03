import Link from "next/link";

// Pricing v8 (spec: Landing.dc.html) — tres planes. Pro destacado en card
// verde accent con badge "Popular". Encabezado centrado.
type Plan = {
  name: string;
  price: string;
  priceSuffix?: string;
  note?: string;
  features: string[];
  highlighted?: boolean;
};

const plans: Plan[] = [
  {
    name: "Starter",
    price: "S/ 0",
    note: "trial 14 días",
    features: ["Hasta 10 pacientes", "Planes manuales", "WhatsApp manual"],
  },
  {
    name: "Pro",
    price: "S/ 79",
    priceSuffix: "/mes",
    features: [
      "Pacientes ilimitados",
      "Planes con IA + portal",
      "Agentes de WhatsApp",
    ],
    highlighted: true,
  },
  {
    name: "Clínica",
    price: "S/ 199",
    priceSuffix: "/mes",
    features: ["Todo lo de Pro", "Multi-nutricionista", "Subdominio propio"],
  },
];

export function Pricing() {
  return (
    <section id="precios" className="w-full px-5 py-24 sm:px-12">
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-12 text-center">
          <p className="mb-3.5 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            Precios
          </p>
          <h2 className="font-display text-[clamp(36px,4.5vw,56px)] font-extrabold uppercase leading-none tracking-[-0.025em] text-ink">
            Empieza gratis, escala cuando crezcas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const accent = plan.highlighted;
            return (
              <div
                key={plan.name}
                className={
                  accent
                    ? "ln-price relative flex flex-col rounded-2xl bg-accent p-7 text-white transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_-18px_rgba(26,23,20,0.32)]"
                    : "ln-price relative flex flex-col rounded-2xl border border-border bg-surface p-7 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_-18px_rgba(26,23,20,0.32)]"
                }
              >
                {accent && (
                  <span className="absolute right-[18px] top-[18px] rounded-full bg-white/[0.16] px-[9px] py-1 font-mono text-[9px] uppercase tracking-wide text-white">
                    Popular
                  </span>
                )}
                <p
                  className={
                    accent
                      ? "mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60"
                      : "mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint"
                  }
                >
                  {plan.name}
                </p>
                <div className="flex items-baseline gap-1">
                  <span
                    className={
                      accent
                        ? "font-display text-[48px] font-black leading-[0.85] text-white"
                        : "font-display text-[48px] font-black leading-[0.85] text-ink"
                    }
                  >
                    {plan.price}
                  </span>
                  {plan.priceSuffix && (
                    <span
                      className={
                        accent
                          ? "font-mono text-[13px] text-white/60"
                          : "font-mono text-[13px] text-ink-faint"
                      }
                    >
                      {plan.priceSuffix}
                    </span>
                  )}
                </div>
                {plan.note && (
                  <p className="mt-1 font-mono text-[11px] text-ink-faint">
                    {plan.note}
                  </p>
                )}

                <ul
                  className={
                    accent
                      ? "mt-[18px] flex-1 space-y-2 text-[13px] leading-[2] text-white/85"
                      : "mt-[18px] flex-1 space-y-2 text-[13px] leading-[2] text-ink-muted"
                  }
                >
                  {plan.features.map((feature) => (
                    <li key={feature}>· {feature}</li>
                  ))}
                </ul>

                <Link
                  href="/signup"
                  className={
                    accent
                      ? "mt-7 inline-flex w-full items-center justify-center rounded-lg bg-accent-bright px-6 py-3 font-sans text-sm font-medium text-[#0E0D0B] transition-opacity hover:opacity-90"
                      : "mt-7 inline-flex w-full items-center justify-center rounded-lg border border-foreground bg-foreground px-6 py-3 font-sans text-sm font-medium text-background transition-colors hover:border-accent hover:bg-accent"
                  }
                >
                  Empezar gratis →
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
