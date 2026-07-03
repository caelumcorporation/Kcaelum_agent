"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// Generación/revocación de tokens para el HTML compartible. La RPC
// generate_plan_share_token verifica propiedad; la revocación pasa por RLS
// (plan_share_tokens_by_professional).

function viewPath(patientId: string, planId: string) {
  return `/dashboard/patients/${patientId}/plans/${planId}`;
}

export async function generateShareToken(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.rpc("generate_plan_share_token", { p_meal_plan_id: planId });

  revalidatePath(viewPath(patientId, planId));
}

export async function revokeShareToken(
  patientId: string,
  planId: string,
  tokenId: string,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase
    .from("plan_share_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", tokenId);

  revalidatePath(viewPath(patientId, planId));
}
