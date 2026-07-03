import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Activity, MessageSquare } from "lucide-react";

import { accentStyle } from "@/lib/branding";
import { createServiceClient } from "@/lib/supabase/service";

// Pantalla de invitación / bienvenida del portal del paciente.
// Es la cara de conversión: quién te invita (marca del nutri) + qué ganas.
// Estática salvo el branding del profesional, resuelto por su public_slug con
// el service client. No hay auth de paciente: el acceso real es por token, así
// que aquí no inventamos creación de cuenta funcional (CTA orientativo).

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Te invitaron · KCAELUM Nutrition",
  robots: { index: false, follow: false },
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_ACCENT = "#1F4E3D";

function initials(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const a = parts[0]?.[0] ?? "";
  const b = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (a + b).toUpperCase();
}

const VALUE_PROPS = [
  { icon: FileText, text: "Tu plan, siempre a mano" },
  { icon: Activity, text: "Mira tu progreso real" },
  { icon: MessageSquare, text: "Habla con tu nutri cuando lo necesites" },
];

export default async function PortalInvitationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createServiceClient();

  const { data: pro } = await supabase
    .from("professionals")
    .select(
      "full_name, specialty, professional_license, brand_name, logo_url, accent_color, pdf_accent_color, display_font",
    )
    .eq("public_slug", slug)
    .maybeSingle();
  if (!pro) notFound();

  const accent =
    (pro.pdf_accent_color && HEX_RE.test(pro.pdf_accent_color)
      ? pro.pdf_accent_color
      : null) ??
    (pro.accent_color && HEX_RE.test(pro.accent_color)
      ? pro.accent_color
      : null) ??
    DEFAULT_ACCENT;
  const brandName = pro.brand_name?.trim() || pro.full_name;
  const license = pro.professional_license?.trim() || null;

  const rootStyle: CSSProperties = accentStyle(accent);

  return (
    <div
      className="dark relative flex min-h-screen flex-col overflow-hidden bg-cream text-ink"
      style={rootStyle}
    >
      {/* Glow ambiental */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-90px] h-72 w-72 -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, var(--accent-glow), transparent 70%)",
        }}
      />

      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-7 pb-10 pt-12">
        <p className="kc-enter-item mb-9 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-ink-faint" style={{ "--kc-i": 0 } as CSSProperties}>
          Te invitaron a Kcaelum
        </p>

        {/* Identidad del nutri */}
        <div
          className="kc-enter-item mb-7 flex flex-col items-center text-center"
          style={{ "--kc-i": 1 } as CSSProperties}
        >
          {pro.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pro.logo_url}
              alt={brandName}
              className="mb-4 h-[88px] w-[88px] rounded-[28px] object-cover"
            />
          ) : (
            <div
              className="mb-4 grid h-[88px] w-[88px] place-items-center rounded-[28px] font-display text-[34px] font-extrabold text-white"
              style={{
                background:
                  "linear-gradient(150deg, var(--accent-deep), var(--accent-bright))",
                boxShadow: "0 12px 30px -8px var(--accent-glow)",
              }}
            >
              {initials(brandName)}
            </div>
          )}
          <h1 className="font-display text-[34px] font-extrabold uppercase leading-[0.95] tracking-[-0.02em] text-ink">
            {brandName}
          </h1>
          <p className="mt-2.5 font-mono text-[11px] tracking-[0.04em] text-ink-muted">
            {[pro.specialty ?? "Nutricionista", license]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <p
          className="kc-enter-item mx-auto mb-7 max-w-xs text-center font-display-sans text-base leading-relaxed text-ink-muted"
          style={{ "--kc-i": 2 } as CSSProperties}
        >
          Te invitó a acompañarte en tu proceso. Aquí verás{" "}
          <span className="text-ink">
            tu plan, tu progreso y un canal directo
          </span>{" "}
          con tu nutricionista.
        </p>

        {/* Value props */}
        <div className="mb-auto flex flex-col gap-2.5">
          {VALUE_PROPS.map(({ icon: Icon, text }, i) => (
            <div
              key={text}
              className="kc-enter-item flex items-center gap-3.5 rounded-2xl border border-border bg-surface px-4 py-3.5"
              style={{ "--kc-i": i + 3 } as CSSProperties}
            >
              <Icon className="h-5 w-5 shrink-0 text-accent-bright" />
              <span className="font-display-sans text-[13.5px] text-ink">
                {text}
              </span>
            </div>
          ))}
        </div>

        {/* CTA → pantalla de creación de cuenta (mockup portal-inv · 08). El
            backend de signup del paciente se cablea aparte; la UI ya está. */}
        <div
          className="kc-enter-item pt-8"
          style={{ "--kc-i": 6 } as CSSProperties}
        >
          <Link
            href={`/p/${slug}/invitacion/signup`}
            className="block w-full rounded-2xl bg-accent py-4 text-center font-display-sans text-[15px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Crear mi cuenta →
          </Link>
          <p className="mt-4 text-center font-mono text-[10px] text-ink-faint">
            ¿Ya tienes cuenta?{" "}
            <Link href="/portal/login" className="text-accent hover:underline">
              Inicia sesión
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
