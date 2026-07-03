import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de privacidad · KCAELUM",
  description:
    "Política de privacidad de KCAELUM Nutrición, conforme a la Ley N° 29733 de Protección de Datos Personales del Perú.",
};

// Página legal pública (mockup bloque D · 15). Server component estático:
// card cream con elevación + header Kcaelum + TOC lateral + secciones.
const SECTIONS = [
  { id: "datos", n: "1", title: "Datos que recogemos" },
  { id: "finalidad", n: "2", title: "Finalidad del tratamiento" },
  { id: "salud", n: "3", title: "Datos de salud" },
  { id: "terceros", n: "4", title: "Encargados y terceros" },
  { id: "arco", n: "5", title: "Tus derechos ARCO" },
  { id: "seguridad", n: "6", title: "Seguridad" },
  { id: "conservacion", n: "7", title: "Conservación" },
  { id: "contacto", n: "8", title: "Contacto" },
] as const;

export default function PrivacidadPage() {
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
              Política de privacidad
            </h1>
            <p className="mt-3 font-mono text-xs text-ink-faint">
              Última actualización: 12 jun 2026 · conforme a la Ley N° 29733 de
              Protección de Datos Personales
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
                <Section id="datos" n="1" title="Datos que recogemos">
                  Recopilamos datos del nutricionista (cuenta, facturación) y datos
                  de pacientes que el profesional ingresa, incluidos datos de salud
                  (antropometría, antecedentes), tratados bajo su responsabilidad
                  como titular del tratamiento.
                </Section>
                <Section id="finalidad" n="2" title="Finalidad del tratamiento">
                  Usamos los datos para prestar el servicio: gestionar pacientes,
                  generar planes y reportes, agendar citas, procesar cobros y
                  brindar soporte. No vendemos tus datos ni los de tus pacientes.
                </Section>
                <Section id="salud" n="3" title="Datos de salud">
                  Los datos sensibles se cifran en tránsito y en reposo. Solo el
                  nutricionista propietario y las personas que él autorice pueden
                  acceder a la ficha de un paciente.
                </Section>
                <Section id="terceros" n="4" title="Encargados y terceros">
                  Trabajamos con proveedores de infraestructura, almacenamiento y
                  procesamiento de pagos que actúan como encargados bajo acuerdos de
                  confidencialidad. Solo acceden a los datos necesarios para prestar
                  su parte del servicio.
                </Section>
                <Section id="arco" n="5" title="Tus derechos ARCO">
                  Puedes ejercer acceso, rectificación, cancelación y oposición
                  escribiendo a{" "}
                  <a
                    href="mailto:privacidad@kcaelum.com"
                    className="text-accent underline underline-offset-2"
                  >
                    privacidad@kcaelum.com
                  </a>
                  . Respondemos en un plazo máximo de 10 días hábiles.
                </Section>
                <Section id="seguridad" n="6" title="Seguridad">
                  Aplicamos controles de acceso por fila (RLS), cifrado y
                  verificación en dos pasos opcional. Aun así, ningún sistema es
                  100% infalible; te pedimos proteger tus credenciales y
                  notificarnos cualquier acceso sospechoso.
                </Section>
                <Section id="conservacion" n="7" title="Conservación">
                  Conservamos los datos mientras la cuenta esté activa. Al eliminar
                  la cuenta, los datos se borran tras un periodo de gracia de 30
                  días, salvo aquellos que la ley exija conservar.
                </Section>
                <Section id="contacto" n="8" title="Contacto" last>
                  Para cualquier consulta sobre el tratamiento de tus datos,
                  escríbenos a{" "}
                  <a
                    href="mailto:privacidad@kcaelum.com"
                    className="text-accent underline underline-offset-2"
                  >
                    privacidad@kcaelum.com
                  </a>
                  . KCAELUM Nutrición S.A.C., Lima, Perú.
                </Section>
              </div>
            </div>
          </div>
        </article>

        <p className="mt-6 text-center text-sm text-ink-muted">
          Consulta también nuestros{" "}
          <Link
            href="/terminos"
            className="text-accent underline underline-offset-2"
          >
            Términos y condiciones
          </Link>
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
