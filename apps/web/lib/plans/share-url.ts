"use server";

import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// Genera (o reutiliza) un link público de compartir para un plan y devuelve la
// URL completa. Lo usa el botón "Compartir link" del modal de vista previa
// cuando el plan aún no tiene token activo. La RPC verifica propiedad.
export async function createPlanShareUrl(
  planId: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: token, error } = await supabase.rpc("generate_plan_share_token", {
    p_meal_plan_id: planId,
  });
  if (error || !token || typeof token !== "string") {
    return { ok: false, message: "No se pudo generar el link." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return { ok: true, url: `${siteUrl}/plan/${token}` };
}
