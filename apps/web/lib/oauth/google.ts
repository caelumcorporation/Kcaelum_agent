import {
  OAuthError,
  callbackUrl,
  expiresAtFromSeconds,
  type TokenExchangeResult,
} from "./providers";

// ── Google OAuth 2.0 (sin SDK: fetch puro al endpoint OAuth) ──────────
//
// Envs: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// Scopes: Calendar (lo usará el Lote 5) + userinfo.email.

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new OAuthError(
      "Google no está configurado. Define GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET.",
    );
  }
  return { clientId, clientSecret };
}

/** URL de consentimiento a la que redirigir al nutri. */
export function buildGoogleAuthUrl(state: string): string {
  const { clientId } = credentials();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl("google"),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // pide refresh_token
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

type GoogleUserInfo = { email?: string };

/** Intercambia el `code` por tokens y resuelve el email de la cuenta. */
export async function exchangeGoogleCode(
  code: string,
): Promise<TokenExchangeResult> {
  const { clientId, clientSecret } = credentials();

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: callbackUrl("google"),
      grant_type: "authorization_code",
    }),
  });

  const data = (await res.json()) as GoogleTokenResponse;
  if (!res.ok || !data.access_token) {
    throw new OAuthError(
      `Google rechazó el intercambio de tokens: ${
        data.error_description ?? data.error ?? res.statusText
      }`,
    );
  }

  let externalEmail: string | null = null;
  try {
    const userRes = await fetch(USERINFO_ENDPOINT, {
      headers: { authorization: `Bearer ${data.access_token}` },
    });
    if (userRes.ok) {
      const user = (await userRes.json()) as GoogleUserInfo;
      externalEmail = user.email ?? null;
    }
  } catch {
    // El email es informativo; si falla, seguimos sin él.
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: expiresAtFromSeconds(data.expires_in),
    scopes: data.scope ? data.scope.split(" ") : SCOPES,
    externalEmail,
  };
}
