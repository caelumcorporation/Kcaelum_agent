import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Términos y condiciones · KCAELUM",
  description:
    "Términos y condiciones del servicio de KCAELUM Nutrición, plataforma de gestión para nutricionistas.",
};

// Página legal pública (mockup bloque D · 15). Server component estático:
// card cream con elevación + header Kcaelum + TOC lateral + secciones.
const SECTIONS = [
  { id: "objeto", n: "1", title: "Objeto del servicio" },
  { id: "cuenta", n: "2", title: "Cuenta y acceso" },
  { id: "pagos", n: "3", title: "Planes y pagos" },
  { id: "uso", n: "4", title: "Uso aceptable" },
  { id: "datos", n: "5", title: "Datos de pacientes" },
  { id: "responsabilidad", n: "6", title: "Responsabilidad clínica" },
  { id: "cancelacion", n: "7", title: "Cancelación" },
  { id: "ley", n: "8", title: "Ley aplicable" },
] as const;

export default function TerminosPage() {
  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <article className="overflow-hidden rounded-xl border border-[color:var(--border-strong)] bg-surface shadow-[0_2px_8px_rgba(26,23,20,0.16)]">
          {/* Header público Kcaelum */}
          <header className="flex items-center justify-between border-b border-border bg-[rgba(245,239,228,0.7)] px-6 py-[18px] sm:px-8">
            <Link
              href="/"
              className="font-display text-xl font-extrabold uppercase tracking-[-0.01em] text-ink"
            >
              Kcaelum
            </Link>
            <nav className="flex items-center gap-5 text-[13px] text-ink-muted sm:gap-6">
              <Link href="/#producto" className="hidden hover:text-ink sm:inline">
                Producto
              </Link>
              <Link href="/#precios" className="hidden hover:text-ink sm:inline">
                Precios
              </Link>
              <Link href="/login" className="font-medium text-ink hover:text-accent">
                Iniciar sesión
              </Link>
            </nav>
          </header>

          {/* Cuerpo */}
          <div className="px-6 py-10 sm:px-12 sm:py-12">
            <p className="kc-eyebrow mb-3.5 text-accent">Legal</p>
            <h1 className="font-display text-4xl font-black uppercase leading-[0.9] tracking-[-0.025em] text-ink sm:text-5xl">
              Términos y condiciones
            </h1>
            <p className="mt-3 font-mono text-xs text-ink-faint">
              Última actualización: 12 jun 2026 · KCAELUM Nutrición S.A.C., Lima,
              Perú
            </p>

            <div className="mt-8 grid gap-10 sm:grid-cols-[200px_1fr] sm:items-start">
              {/* TOC */}
              <nav
                aria-label="Índice"
                className="border-l-2 border-border pl-4 font-sans text-[12.5px] leading-[2.1] text-ink-muted sm:sticky sm:top-10"
              >
                {SECTIONS.map((s, i) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className={`block hover:text-ink ${i === 0 ? "font-semibold text-accent" : ""}`}
                  >
                    {s.n} · {s.title}
                  </a>
                ))}
              </nav>

              {/* Secciones */}
              <div className="text-ink">
                <Section id="objeto" n="1" title="Objeto del servicio">
                  KCAELUM es una plataforma de gestión para profesionales de la
                  nutrición. Permite administrar pacientes, elaborar planes
                  alimenticios, agendar citas y gestionar cobros. El servicio es
                  una herramienta de apoyo y no sustituye el criterio profesional
                  del nutricionista.
                </Section>
                <Section id="cuenta" n="2" title="Cuenta y acceso">
                  El usuario es responsable de mantener la confidencialidad de sus
                  credenciales y de toda actividad realizada desde su cuenta. Debe
                  notificar de inmediato cualquier uso no autorizado. Recomendamos
                  activar la verificación en dos pasos desde Configuración &gt;
                  Seguridad.
                </Section>
                <Section id="pagos" n="3" title="Planes y pagos">
                  Los pagos se procesan en soles (S/) mediante Yape, Plin o Culqi.
                  La suscripción se renueva automáticamente salvo cancelación
                  previa al cierre del ciclo. Los precios pueden actualizarse con
                  aviso previo razonable.
                </Section>
                <Section id="uso" n="4" title="Uso aceptable">
                  Te comprometes a usar la plataforma conforme a la ley y a no
                  registrar información de terceros sin su consentimiento. Está
                  prohibido intentar vulnerar la seguridad del servicio o acceder a
                  datos que no te pertenecen.
                </Section>
                <Section id="datos" n="5" title="Datos de pacientes">
                  El nutricionista actúa como titular del tratamiento de los datos
                  de sus pacientes. KCAELUM opera como encargado del tratamiento y
                  aplica medidas de seguridad para proteger esa información. El
                  detalle se describe en la{" "}
                  <Link
                    href="/privacidad"
                    className="text-accent underline underline-offset-2"
                  >
                    Política de privacidad
                  </Link>
                  .
                </Section>
                <Section id="responsabilidad" n="6" title="Responsabilidad clínica">
                  Las decisiones clínicas y nutricionales son responsabilidad
                  exclusiva del profesional. Las sugerencias generadas por
                  herramientas de inteligencia artificial son de apoyo y deben ser
                  revisadas antes de compartirse con el paciente. KCAELUM no presta
                  atención médica ni reemplaza una consulta médica.
                </Section>
                <Section id="cancelacion" n="7" title="Cancelación">
                  Puedes cancelar tu suscripción en cualquier momento desde tu
                  cuenta; el acceso continúa hasta el final del ciclo ya pagado. La
                  eliminación de la cuenta sigue un periodo de gracia de 30 días
                  antes de borrar definitivamente los datos.
                </Section>
                <Section id="ley" n="8" title="Ley aplicable" last>
                  Estos términos se rigen por las leyes de la República del Perú.
                  Cualquier controversia se someterá a los jueces y tribunales de
                  Lima, Perú.
                </Section>
              </div>
            </div>
          </div>
        </article>

        <p className="mt-6 text-center text-sm text-ink-muted">
          ¿Preguntas? Escríbenos a{" "}
          <a
            href="mailto:legal@kcaelum.com"
            className="text-accent underline underline-offset-2"
          >
            legal@kcaelum.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}

function Section({
  id,
  n,
  title,
  children,
  last = false,
}: {
  id: string;
  n: string;
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-10">
      <h2 className="font-display-sans text-lg font-semibold text-ink">
        {n} · {title}
      </h2>
      <p
        className={`mt-2.5 text-sm leading-relaxed text-ink-muted ${last ? "" : "mb-6"}`}
      >
        {children}
      </p>
    </section>
  );
}
