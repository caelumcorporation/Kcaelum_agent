import type { SupabaseClient } from "@supabase/supabase-js";

import { encryptToken } from "./crypto";
import type { OAuthProvider, TokenExchangeResult } from "./providers";

// ── Upsert de una conexión OAuth (tokens cifrados) ────────────────────
//
// Usa el cliente Supabase autenticado del nutri (RLS aplica: la policy
// `oauth_by_professional` exige professional_id = auth.uid()).

export async function upsertOAuthConnection(
  supabase: SupabaseClient,
  professionalId: string,
  provider: OAuthProvider,
  tokens: TokenExchangeResult,
): Promise<{ error: string | null }> {
  const payload = {
    professional_id: professionalId,
    provider,
    external_account_email: tokens.externalEmail,
    access_token: encryptToken(tokens.accessToken),
    refresh_token: encryptToken(tokens.refreshToken),
    expires_at: tokens.expiresAt ? tokens.expiresAt.toISOString() : null,
    scopes: tokens.scopes,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("professional_oauth_connections")
    .upsert(payload, { onConflict: "professional_id,provider" });

  if (error) {
    console.error(`[oauth/upsert:${provider}]`, error);
    return { error: error.message };
  }
  return { error: null };
}
