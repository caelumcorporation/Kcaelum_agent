import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";

import { accentStyle } from "@/lib/branding";
import { createServiceClient } from "@/lib/supabase/service";

import { SignupForm } from "@/components/portal/patient-signup-form";

// Pantalla "Crear cuenta" del paciente (mockup portal-inv · 08). La UI está
// completa; el server action `registerPatientAccount` es un stub que se cablea
// cuando exista el backend de auth de pacientes.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crear cuenta · KCAELUM Nutrition",
  robots: { index: false, follow: false },
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_ACCENT = "#1F4E3D";

export default async function PatientSignupPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { error } = await searchParams;
  const supabase = createServiceClient();

  const { data: pro } = await supabase
    .from("professionals")
    .select("full_name, brand_name, accent_color, pdf_accent_color")
    .eq("public_slug", slug)
    .maybeSingle();
  if (!pro) notFound();

  const accent =
    (pro.pdf_accent_color && HEX_RE.test(pro.pdf_accent_color)
      ? pro.pdf_accent_color
      : null) ??
    (pro.accent_color && HEX_RE.test(pro.accent_color) ? pro.accent_color : null) ??
    DEFAULT_ACCENT;
  const proName = pro.full_name;
  const rootStyle: CSSProperties = accentStyle(accent);

  return (
    <div
      className="dark relative flex min-h-screen flex-col bg-cream text-ink"
      style={rootStyle}
    >
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-7 pb-10 pt-8">
        <Link
          href={`/p/${slug}/invitacion`}
          className="mb-7 inline-flex size-9 items-center justify-center rounded-full border border-border text-ink-muted transition-colors hover:text-ink"
          aria-label="Volver"
        >
          <ArrowLeft className="size-4" />
        </Link>

        <h1 className="font-display-sans text-[26px] font-semibold tracking-[-0.02em] text-ink">
          Crea tu cuenta
        </h1>
        <p className="mt-1.5 font-mono text-[11px] text-ink-faint">
          Con Lic. {proName} · te toma 30 segundos.
        </p>

        <div className="mt-7">
          <SignupForm slug={slug} error={error} />
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center font-mono text-[10px] text-ink-faint">
          <Lock className="size-3" aria-hidden="true" />
          Tus datos están cifrados y son privados
        </p>
      </main>
    </div>
  );
}
