import Link from "next/link";

// CTA final (spec: Landing.dc.html) — único bloque dark del landing.
// Fondo ink con glow verde radial + título de impacto y botón bright.
// Usa valores dark explícitos para no depender de la clase .dark.
export function FinalCta() {
  return (
    <section className="w-full px-5 pb-24 sm:px-12">
      <div className="mx-auto max-w-[1500px]">
        <div className="relative overflow-hidden rounded-3xl bg-[#1A1714] px-6 py-16 text-center text-[#EFE9DC] sm:px-14">
          {/* glow verde radial */}
          <div className="pointer-events-none absolute -top-[60px] left-1/2 size-[300px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(79,181,140,0.18),transparent_70%)]" />
          <div className="relative">
            <h2 className="mx-auto mb-[18px] font-display text-[clamp(40px,5.5vw,72px)] font-extrabold uppercase leading-[0.92] tracking-[-0.025em] text-[#EFE9DC]">
              Tu consultorio,
              <br />
              <span className="text-[#4FB58C]">en otra liga.</span>
            </h2>
            <p className="mx-auto mb-[30px] max-w-[480px] font-display-sans text-lg leading-[1.5] text-[rgba(239,233,220,0.75)]">
              Prueba KCAELUM gratis 14 días. Sin tarjeta, sin compromiso.
            </p>
            <Link
              href="/signup"
              className="inline-block rounded-[10px] bg-[#4FB58C] px-[30px] py-[15px] font-sans text-[15px] font-semibold text-[#0E0D0B] transition-opacity hover:opacity-90"
            >
              Empezar gratis →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
