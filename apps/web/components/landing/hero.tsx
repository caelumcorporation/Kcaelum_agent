import Link from "next/link";

import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const meta = ["Trial 14 días", "Sin tarjeta", "Yape · Plin · Culqi"];

export function Hero({
  proName,
  patientName,
}: {
  /** Nombre mostrado en el saludo del preview (fallback "Bruno"). */
  proName?: string;
  /** Nombre del paciente en la vista móvil del preview (fallback "Briana"). */
  patientName?: string;
} = {}) {
  return (
    <section className="relative flex min-h-screen items-center px-5 pb-16 pt-28 sm:px-12 sm:pt-32">
      <div className="mx-auto grid w-full max-w-[1500px] items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
        {/* Entrada escalonada kc-up: cada bloque del hero aparece con un
            stagger controlado por --kc-i. */}
        <div className="kc-enter">
          <div
            className="kc-enter-item kc-pill mb-7"
            style={{ "--kc-i": 0 } as React.CSSProperties}
          >
            <span className="kc-dot" /> Nuevo · portal del paciente
          </div>
          <h1
            className="kc-enter-item font-display text-[clamp(56px,7.5vw,104px)] font-extrabold uppercase leading-[0.9] tracking-[-0.025em] text-ink"
            style={{ "--kc-i": 1 } as React.CSSProperties}
          >
            Tu consulta
            <br />
            nutricional,
            <br />
            <span className="text-accent">amplificada.</span>
          </h1>
          <p
            className="kc-enter-item mt-6 max-w-[480px] font-display-sans text-lg leading-[1.55] text-ink-muted"
            style={{ "--kc-i": 2 } as React.CSSProperties}
          >
            Pacientes, planes clínicos y un portal premium donde tus pacientes
            ven su progreso. WhatsApp, Yape y Plin. Hecho en Perú.
          </p>
          <div
            className="kc-enter-item mt-9 flex flex-wrap gap-2.5"
            style={{ "--kc-i": 3 } as React.CSSProperties}
          >
            <Link
              href="/signup"
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              Empezar gratis →
            </Link>
            <Link
              href="#producto"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
              )}
            >
              Ver demo
            </Link>
          </div>
          <div
            className="kc-enter-item mt-7 flex flex-wrap gap-[22px] font-mono text-[11px] text-ink-muted"
            style={{ "--kc-i": 4 } as React.CSSProperties}
          >
            {meta.map((m) => (
              <span key={m}>
                <span className="text-accent">✓</span> {m}
              </span>
            ))}
          </div>
        </div>

        <div
          className="kc-enter-item"
          style={{ "--kc-i": 5 } as React.CSSProperties}
        >
          <DashboardPreview proName={proName} patientName={patientName} />
        </div>
      </div>
    </section>
  );
}
