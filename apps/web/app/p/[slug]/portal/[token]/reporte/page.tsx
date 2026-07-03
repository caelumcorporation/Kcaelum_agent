import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { accentStyle } from "@/lib/branding";
import { createServiceClient } from "@/lib/supabase/service";
import { ReporteSemanalWizard } from "@/components/portal/reporte-semanal/wizard";

// Cuestionario de reporte semanal del paciente. Acceso por portal_token (sin
// login), igual que el resto del portal. El [slug] es solo branding.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reporte semanal · KCAELUM Nutrition",
  robots: { index: false, follow: false },
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_ACCENT = "#1F4E3D";

export default async function ReporteSemanalPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  const { data: patient } = await supabase
    .from("patients")
    .select("id, professional_id, full_name, gender")
    .eq("portal_token", token)
    .maybeSingle();
  if (!patient) notFound();

  const { data: professional } = await supabase
    .from("professionals")
    .select("full_name, brand_name, pdf_accent_color, accent_color")
    .eq("id", patient.professional_id)
    .maybeSingle();

  const rawAccent =
    (professional?.pdf_accent_color && HEX_RE.test(professional.pdf_accent_color)
      ? professional.pdf_accent_color
      : null) ??
    (professional?.accent_color && HEX_RE.test(professional.accent_color)
      ? professional.accent_color
      : null) ??
    DEFAULT_ACCENT;
  const brandName =
    professional?.brand_name?.trim() ||
    professional?.full_name ||
    "Tu nutricionista";

  const rootStyle: CSSProperties = accentStyle(rawAccent);

  return (
    <div className="min-h-screen bg-cream" style={rootStyle}>
      <ReporteSemanalWizard
        token={token}
        firstName={patient.full_name.split(" ")[0] ?? patient.full_name}
        isFemale={patient.gender === "female"}
        brandName={brandName}
        accent={rawAccent}
      />
    </div>
  );
}
