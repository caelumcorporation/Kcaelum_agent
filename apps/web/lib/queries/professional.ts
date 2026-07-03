import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// Perfil del profesional cacheado por request (React.cache). El layout del
// dashboard y la home pedían `professionals` por separado (hasta 3 queries por
// render); esto las unifica en una sola, deduplicada por `userId` dentro del
// mismo request. Crea su propio cliente desde cookies para que la clave de
// caché sea solo el userId (no la instancia del cliente).
export type ProfessionalRow = {
  full_name: string | null;
  subscription_plan: string | null;
  subscription_status: string | null;
  brand_name: string | null;
  accent_color: string | null;
  app_theme: string | null;
  display_font: string | null;
  scheduled_deletion_at: string | null;
};

export const getProfessional = cache(
  async (userId: string): Promise<ProfessionalRow | null> => {
    const supabase = createClient(await cookies());
    const { data } = await supabase
      .from("professionals")
      .select(
        "full_name, subscription_plan, subscription_status, brand_name, accent_color, app_theme, display_font, scheduled_deletion_at",
      )
      .eq("id", userId)
      .maybeSingle();
    return (data as ProfessionalRow | null) ?? null;
  },
);
