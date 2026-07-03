// ── Cobros con PayPal (REST API v2, fetch puro) ───────────────────────
//
// Helper del Bloque 7 (Almendra LATAM): crea órdenes de pago para cobrar
// consultas. Independiente de lib/oauth/paypal.ts (ese maneja "Log In with
// PayPal" / vinculación de cuenta; este maneja el cobro en sí).
//
// Envs:
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET — credenciales de la app de la
//     plataforma. Se usan con grant_type=client_credentials para obtener un
//     access_token de aplicación con el que crear órdenes.
//   PAYPAL_ENV ('sandbox' | 'live') — por defecto 'sandbox'.
//
// Supuesto de diseño: el cobro se crea con las credenciales de la app de la
// plataforma (client_credentials). Si el nutri vinculó su cuenta PayPal en
// professional_oauth_connections, el caller puede pasar su merchant id en
// `payeeMerchantId` para asociar el cobro a su cuenta (PayPal Commerce
// Platform / payee.merchant_id). Sin merchant vinculado, el cobro va a la
// cuenta de la app — documentado como pendiente de onboarding del comerciante.
//
// Sin dependencias externas: solo fetch contra api-m(.sandbox).paypal.com.

import { appBaseUrl } from "@/lib/oauth/providers";

/** Falla controlada de un cobro PayPal (config faltante o error del API). */
export class PayPalPaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayPalPaymentError";
  }
}

function isLive(): boolean {
  return (process.env.PAYPAL_ENV ?? "sandbox").toLowerCase() === "live";
}

/** Base del API REST según el entorno. */
function apiBase(): string {
  return isLive()
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

function credentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new PayPalPaymentError(
      "PayPal no está configurado. Define PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET.",
    );
  }
  return { clientId, clientSecret };
}

type ClientCredentialsResponse = {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

/**
 * Obtiene un access_token de aplicación (client_credentials) para operar
 * contra el API de pagos de PayPal. No es el token OAuth del nutri: es el de
 * la app de la plataforma.
 */
export async function getAppAccessToken(): Promise<string> {
  const { clientId, clientSecret } = credentials();
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    cache: "no-store",
  });

  const data = (await res.json()) as ClientCredentialsResponse;
  if (!res.ok || !data.access_token) {
    throw new PayPalPaymentError(
      `PayPal rechazó las credenciales de la app: ${
        data.error_description ?? data.error ?? res.statusText
      }`,
    );
  }
  return data.access_token;
}

export type CreateOrderInput = {
  amount: number;
  /** ISO 4217. Por defecto 'PEN' (Sol peruano). */
  currency?: string;
  description?: string;
  /**
   * Merchant id del nutri (cuenta PayPal vinculada). Si se pasa, el cobro se
   * asocia a su cuenta (PayPal Commerce Platform). Si se omite, va a la cuenta
   * de la app de la plataforma.
   */
  payeeMerchantId?: string | null;
  /** Referencia interna (p. ej. el consultation_id) para conciliar. */
  referenceId?: string | null;
};

export type CreatedOrder = {
  /** Id de la orden de PayPal (guardar en payments.external_order_id). */
  orderId: string;
  /** Link de aprobación al que se redirige al paciente para pagar. */
  approveUrl: string;
};

type PayPalLink = { href?: string; rel?: string; method?: string };
type CreateOrderResponse = {
  id?: string;
  status?: string;
  links?: PayPalLink[];
  message?: string;
  name?: string;
  details?: { issue?: string; description?: string }[];
};

/**
 * Crea una orden de pago en PayPal (/v2/checkout/orders) y devuelve el link de
 * aprobación. El paciente abre ese link, paga, y PayPal dispara el webhook
 * (CHECKOUT.ORDER.APPROVED / PAYMENT.CAPTURE.COMPLETED) que marca el pago.
 */
export async function createPayPalOrder(
  input: CreateOrderInput,
): Promise<CreatedOrder> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new PayPalPaymentError("El monto debe ser mayor a 0.");
  }

  const accessToken = await getAppAccessToken();
  const currency = (input.currency ?? "PEN").toUpperCase();
  const value = input.amount.toFixed(2);
  const base = appBaseUrl();

  const purchaseUnit: Record<string, unknown> = {
    amount: { currency_code: currency, value },
  };
  if (input.description) {
    purchaseUnit.description = input.description.slice(0, 127);
  }
  if (input.referenceId) {
    purchaseUnit.reference_id = input.referenceId;
  }
  if (input.payeeMerchantId) {
    purchaseUnit.payee = { merchant_id: input.payeeMerchantId };
  }

  const body = {
    intent: "CAPTURE",
    purchase_units: [purchaseUnit],
    application_context: {
      brand_name: "KCAELUM NUTRITION",
      user_action: "PAY_NOW",
      return_url: `${base}/dashboard?paypal=ok`,
      cancel_url: `${base}/dashboard?paypal=cancel`,
    },
  };

  const res = await fetch(`${apiBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const data = (await res.json()) as CreateOrderResponse;
  if (!res.ok || !data.id) {
    const issue = data.details?.[0]?.description ?? data.message ?? res.statusText;
    throw new PayPalPaymentError(`PayPal no pudo crear la orden: ${issue}`);
  }

  const approve = data.links?.find((l) => l.rel === "approve")?.href;
  if (!approve) {
    throw new PayPalPaymentError(
      "PayPal creó la orden pero no devolvió el link de aprobación.",
    );
  }

  return { orderId: data.id, approveUrl: approve };
}
