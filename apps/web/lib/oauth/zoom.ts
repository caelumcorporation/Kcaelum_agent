import {
  OAuthError,
  callbackUrl,
  expiresAtFromSeconds,
  type TokenExchangeResult,
} from "./providers";

// ── Zoom OAuth 2.0 (fetch puro) ───────────────────────────────────────
//
// Envs: ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET.
// Scope: meeting:write (crear reuniones para las consultas virtuales).

const AUTH_ENDPOINT = "https://zoom.us/oauth/authorize";
const TOKEN_ENDPOINT = "https://zoom.us/oauth/token";
const USER_ENDPOINT = "https://api.zoom.us/v2/users/me";

const SCOPES = ["meeting:write"];

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new OAuthError(
      "Zoom no está configurado. Define ZOOM_CLIENT_ID y ZOOM_CLIENT_SECRET.",
    );
  }
  return { clientId, clientSecret };
}

/** URL de consentimiento a la que redirigir al nutri. */
export function buildZoomAuthUrl(state: string): string {
  const { clientId } = credentials();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: callbackUrl("zoom"),
    scope: SCOPES.join(" "),
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

type ZoomTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  reason?: string;
};

type ZoomUser = { email?: string };

/** Intercambia el `code` por tokens y resuelve el email de la cuenta. */
export async function exchangeZoomCode(
  code: string,
): Promise<TokenExchangeResult> {
  const { clientId, clientSecret } = credentials();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl("zoom"),
    }),
  });

  const data = (await res.json()) as ZoomTokenResponse;
  if (!res.ok || !data.access_token) {
    throw new OAuthError(
      `Zoom rechazó el intercambio de tokens: ${
        data.reason ?? data.error ?? res.statusText
      }`,
    );
  }

  let externalEmail: string | null = null;
  try {
    const userRes = await fetch(USER_ENDPOINT, {
      headers: { authorization: `Bearer ${data.access_token}` },
    });
    if (userRes.ok) {
      const user = (await userRes.json()) as ZoomUser;
      externalEmail = user.email ?? null;
    }
  } catch {
    // Email informativo; si falla, seguimos sin él.
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: expiresAtFromSeconds(data.expires_in),
    scopes: data.scope ? data.scope.split(" ") : SCOPES,
    externalEmail,
  };
}
