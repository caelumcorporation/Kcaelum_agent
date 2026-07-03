import "server-only";

import { createServiceClient } from "@/lib/supabase/service";

// Resuelve el portal_token (migración 0045) → paciente. El token es la
// credencial: quien lo tiene, opera sobre ESE paciente. Server-only, service
// client (sin RLS). Devuelve null si el token no corresponde a nadie.
export async function resolvePortalPatient(token: string): Promise<{
  id: string;
  professional_id: string;
  full_name: string;
} | null> {
  if (!token || !/^[0-9a-fA-F-]{36}$/.test(token)) return null;
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("patients")
    .select("id, professional_id, full_name")
    .eq("portal_token", token)
    .maybeSingle();
  return data ?? null;
}
