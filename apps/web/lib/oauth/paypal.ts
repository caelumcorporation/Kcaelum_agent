import {
  OAuthError,
  callbackUrl,
  expiresAtFromSeconds,
  type TokenExchangeResult,
} from "./providers";

// ── PayPal "Connect with PayPal" / Log In with PayPal (fetch puro) ─────
//
// Envs: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET.
// Opcional: PAYPAL_ENV ('sandbox' | 'live'). Por defecto 'sandbox'.
// Scopes: openid + email (identidad) + permisos de pagos para cobrar
// consultas en el Lote 7.

function isLive(): boolean {
  return (process.env.PAYPAL_ENV ?? "sandbox").toLowerCase() === "live";
}

function base(): { auth: string; api: string } {
  return isLive()
    ? { auth: "https://www.paypal.com", api: "https://api-m.paypal.com" }
    : {
        auth: "https://www.sandbox.paypal.com",
        api: "https://api-m.sandbox.paypal.com",
      };
}

const SCOPES = [
  "openid",
  "email",
  "https://uri.paypal.com/services/payments/payment",
  "https://uri.paypal.com/services/payments/realtimepayment",
];

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new OAuthError(
      "PayPal no está configurado. Define PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET.",
    );
  }
  return { clientId, clientSecret };
}

/** URL de consentimiento a la que redirigir al nutri. */
export function buildPaypalAuthUrl(state: string): string {
  const { clientId } = credentials();
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    scope: SCOPES.join(" "),
    redirect_uri: callbackUrl("paypal"),
    state,
  });
  return `${base().auth}/connect?${params.toString()}`;
}

type PaypalTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

type PaypalUserInfo = { email?: string };

/** Intercambia el `code` por tokens y resuelve el email de la cuenta. */
export async function exchangePaypalCode(
  code: string,
): Promise<TokenExchangeResult> {
  const { clientId, clientSecret } = credentials();
  const { api } = base();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(`${api}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl("paypal"),
    }),
  });

  const data = (await res.json()) as PaypalTokenResponse;
  if (!res.ok || !data.access_token) {
    throw new OAuthError(
      `PayPal rechazó el intercambio de tokens: ${
        data.error_description ?? data.error ?? res.statusText
      }`,
    );
  }

  let externalEmail: string | null = null;
  try {
    const userRes = await fetch(
      `${api}/v1/identity/oauth2/userinfo?schema=paypalv1.1`,
      { headers: { authorization: `Bearer ${data.access_token}` } },
    );
    if (userRes.ok) {
      const user = (await userRes.json()) as PaypalUserInfo;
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
