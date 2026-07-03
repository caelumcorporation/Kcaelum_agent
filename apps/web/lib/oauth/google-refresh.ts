import type { createClient } from "@/lib/supabase/server";
import { decryptToken, encryptToken } from "@/lib/oauth/crypto";

// ── Refresco del access_token de Google ───────────────────────────────
//
// Lee la conexión OAuth del nutri (professional_oauth_connections,
// provider='google'), descifra los tokens y, si el access_token venció o
// está por vencer (<60s), lo refresca con el refresh_token contra el
// endpoint de Google. Persiste cifrado el token nuevo y su expires_at.
//
// Envs: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (server-only).
// Devuelve el access_token vigente, o null ante cualquier problema (no lanza).

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const REFRESH_SKEW_MS = 60_000; // refresca si vence en <60s

type DbClient = ReturnType<typeof createClient>;

type GoogleRefreshResponse = {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

function googleCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

/**
 * Devuelve un access_token de Google válido para el profesional, refrescándolo
 * si hace falta. Devuelve null si no hay conexión, no hay token, o algo falla.
 */
export async function getValidGoogleAccessToken(
  supabase: DbClient,
  professionalId: string,
): Promise<string | null> {
  try {
    const { data: row, error } = await supabase
      .from("professional_oauth_connections")
      .select("access_token, refresh_token, expires_at")
      .eq("professional_id", professionalId)
      .eq("provider", "google")
      .maybeSingle();

    if (error || !row) return null;

    const access = decryptToken(row.access_token as string | null);
    if (!access) return null;
    const refresh = decryptToken(row.refresh_token as string | null);

    const expiresAtRaw = row.expires_at as string | null;
    const expiresMs = expiresAtRaw ? new Date(expiresAtRaw).getTime() : null;
    const needsRefresh =
      expiresMs != null &&
      Number.isFinite(expiresMs) &&
      expiresMs - Date.now() < REFRESH_SKEW_MS;

    if (!needsRefresh) return access;

    // Necesita refresco: requiere refresh_token y credenciales de la app.
    if (!refresh) return access; // sin refresh_token, devolvemos lo que haya.
    const creds = googleCredentials();
    if (!creds) return access;

    const res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        refresh_token: refresh,
      }),
    });

    const data = (await res.json()) as GoogleRefreshResponse;
    if (!res.ok || !data.access_token) return null;

    const newToken = data.access_token;
    const newExpiresAt =
      typeof data.expires_in === "number" && Number.isFinite(data.expires_in)
        ? new Date(Date.now() + data.expires_in * 1000).toISOString()
        : null;

    // Persiste el token nuevo cifrado (best-effort; si falla, igual lo usamos).
    await supabase
      .from("professional_oauth_connections")
      .update({
        access_token: encryptToken(newToken),
        expires_at: newExpiresAt,
        updated_at: new Date().toISOString(),
      })
      .eq("professional_id", professionalId)
      .eq("provider", "google");

    return newToken;
  } catch {
    return null;
  }
}
