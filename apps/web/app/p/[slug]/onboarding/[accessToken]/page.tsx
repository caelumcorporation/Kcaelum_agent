import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";

import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import {
  parseResponses,
  parseSections,
  type OnboardingByToken,
} from "@/components/onboarding/types";
import { accentStyle } from "@/lib/branding";
import { createClient } from "@/lib/supabase/server";

import { acceptConsent } from "./actions";

type Params = Promise<{ slug: string; accessToken: string }>;

export const metadata: Metadata = {
  title: "Cuestionario · KCAELUM Nutrition",
  robots: { index: false, follow: false },
};

// Mapea el display_font del profesional (enum BD) a una familia CSS concreta.
// Fallback a la display por defecto del sistema (Big Shoulders) si no hay match.
function displayFontFamily(font: string | null): string | null {
  switch (font) {
    case "fraunces":
      return "'Fraunces', serif";
    case "editorial-new":
      return "'PP Editorial New', serif";
    case "dm-serif":
      return "'DM Serif Display', serif";
    case "big-shoulders":
    default:
      return null;
  }
}

export default async function OnboardingPublicPage({
  params,
}: {
  params: Params;
}) {
  const { accessToken } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // RPC público SECURITY DEFINER: el token actúa como credencial.
  const { data, error } = await supabase
    .rpc("get_onboarding_by_token", { token: accessToken })
    .maybeSingle<OnboardingByToken>();

  if (error || !data) {
    return <ErrorState />;
  }

  const sections = parseSections(data.sections);
  const initialResponses = parseResponses(data.responses);
  const brandName = data.brand_name?.trim() || "KCAELUM · NUTRICIÓN";
  const accent = data.accent_color?.trim() || null;
  const fontFamily = displayFontFamily(data.display_font);

  // Portal del paciente = modo oscuro cinemático (handoff §06). Envolvemos en
  // `.dark` para que todos los tokens semánticos (surface, ink, accent…)
  // resuelvan al palette oscuro. El acento del nutri hereda como par
  // deep/bright vía accentStyle; la fuente display se aplica como override.
  const rootStyle: CSSProperties = {
    ...accentStyle(accent),
    ...(fontFamily ? ({ "--font-display": fontFamily } as CSSProperties) : {}),
  };

  return (
    <div className="dark min-h-screen bg-cream" style={rootStyle}>
      <OnboardingForm
        accessToken={accessToken}
        sections={sections}
        initialResponses={initialResponses}
        initialStepsCompleted={data.steps_completed ?? 0}
        completed={data.status === "completed"}
        brand={{
          brandName,
          fullName: data.full_name,
          logoUrl: data.logo_url,
        }}
        acceptConsent={acceptConsent.bind(null, accessToken)}
      />
    </div>
  );
}

function ErrorState() {
  return (
    <div className="dark flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
      <p className="kc-eyebrow mb-3">Enlace no válido</p>
      <h1 className="font-display text-5xl font-extrabold tracking-tight text-ink">
        No encontramos este cuestionario
      </h1>
      <p className="mt-4 max-w-md text-sm text-ink-muted md:text-base">
        El enlace puede haber expirado o ser incorrecto. Pídele a tu
        nutricionista que te envíe uno nuevo.
      </p>
    </div>
  );
}
