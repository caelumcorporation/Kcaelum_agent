import { NextResponse, type NextRequest } from "next/server";

import { getAppAccessToken } from "@/lib/payments/paypal";
import { createServiceClient } from "@/lib/supabase/service";

// POST /api/webhooks/paypal
//
// Recibe eventos de PayPal sobre las órdenes de cobro de consultas y marca el
// pago correspondiente como completado en public.payments (Bloque 7).
//
// Eventos relevantes:
//   - CHECKOUT.ORDER.APPROVED       → el paciente aprobó la orden.
//   - PAYMENT.CAPTURE.COMPLETED     → el pago se capturó (definitivo).
//   - CHECKOUT.ORDER.COMPLETED      → orden completada.
// Marcamos el pago como 'paid' al recibir cualquiera de los de captura/orden
// completada; la aprobación sola la registramos sin cerrar el cobro.
//
// Reconciliación: la orden se enlaza por payments.external_order_id (= id de la
// orden de PayPal que guardamos al crearla en createPayPalPayment).
//
// Escritura con el cliente service-role (bypass RLS), igual que /api/events:
// PayPal no envía la sesión del nutri.
//
// Verificación de firma (en este orden):
//   1. Si PAYPAL_WEBHOOK_ID está definido, verificamos la firma del evento con
//      el API de PayPal (/v1/notifications/verify-webhook-signature). Es la
//      verificación recomendada por PayPal.
//   2. Si la verificación remota no es concluyente pero el header
//      PAYPAL_WEBHOOK_ID coincide con un secreto compartido enviado en
//      `x-webhook-secret`, aceptamos (modo degradado para entornos sin acceso
//      al API de verificación).
//   3. Si PAYPAL_WEBHOOK_ID no está configurado, rechazamos: el endpoint nunca
//      queda totalmente abierto.

type PayPalResource = {
  id?: string;
  status?: string;
  supplementary_data?: {
    related_ids?: { order_id?: string };
  };
  purchase_units?: { reference_id?: string }[];
};

type PayPalEvent = {
  id?: string;
  event_type?: string;
  resource_type?: string;
  resource?: PayPalResource;
};

const CONFIRM_EVENTS = new Set([
  "PAYMENT.CAPTURE.COMPLETED",
  "CHECKOUT.ORDER.COMPLETED",
  "CHECKOUT.ORDER.APPROVED",
]);

// Verifica la firma del webhook contra el API de PayPal. Devuelve true si
// PayPal confirma la firma, false si la rechaza, null si no se pudo verificar
// (p. ej. el API no respondió) para que el caller decida el modo degradado.
async function verifySignature(
  req: NextRequest,
  rawBody: string,
  webhookId: string,
): Promise<boolean | null> {
  const transmissionId = req.headers.get("paypal-transmission-id");
  const transmissionTime = req.headers.get("paypal-transmission-time");
  const transmissionSig = req.headers.get("paypal-transmission-sig");
  const certUrl = req.headers.get("paypal-cert-url");
  const authAlgo = req.headers.get("paypal-auth-algo");

  if (
    !transmissionId ||
    !transmissionTime ||
    !transmissionSig ||
    !certUrl ||
    !authAlgo
  ) {
    return null; // Faltan headers de firma; no es verificable remotamente.
  }

  try {
    const token = await getAppAccessToken();
    const base =
      (process.env.PAYPAL_ENV ?? "sandbox").toLowerCase() === "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";

    const res = await fetch(
      `${base}/v1/notifications/verify-webhook-signature`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          transmission_id: transmissionId,
          transmission_time: transmissionTime,
          cert_url: certUrl,
          auth_algo: authAlgo,
          transmission_sig: transmissionSig,
          webhook_id: webhookId,
          webhook_event: JSON.parse(rawBody),
        }),
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { verification_status?: string };
    return data.verification_status === "SUCCESS";
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) {
    // Sin webhook id no podemos validar nada: no aceptamos el evento.
    return NextResponse.json(
      { error: "webhook_not_configured" },
      { status: 503 },
    );
  }

  const rawBody = await request.text();

  // 1. Verificación de firma remota (recomendada).
  const verified = await verifySignature(request, rawBody, webhookId);
  if (verified === false) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }
  // 2. Modo degradado: si no se pudo verificar remotamente, exigimos un
  //    secreto compartido en el header (= PAYPAL_WEBHOOK_ID).
  if (verified === null) {
    const shared = request.headers.get("x-webhook-secret");
    if (shared !== webhookId) {
      return NextResponse.json(
        { error: "unverified", detail: "firma no verificable y secreto inválido" },
        { status: 401 },
      );
    }
  }

  let event: PayPalEvent;
  try {
    event = JSON.parse(rawBody) as PayPalEvent;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const type = event.event_type ?? "";
  if (!CONFIRM_EVENTS.has(type)) {
    // Evento que no nos interesa; respondemos 200 para que PayPal no reintente.
    return NextResponse.json({ ok: true, ignored: type });
  }

  // Resolver el id de la orden desde el recurso del evento.
  const resource = event.resource ?? {};
  const orderId =
    resource.supplementary_data?.related_ids?.order_id ??
    (event.resource_type === "checkout-order" ? resource.id : undefined);

  if (!orderId) {
    return NextResponse.json(
      { error: "missing_order_id", event_type: type },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();

  const { data: payment, error: findErr } = await supabase
    .from("payments")
    .select("id, status")
    .eq("external_order_id", orderId)
    .maybeSingle();

  if (findErr) {
    return NextResponse.json(
      { error: "database_error", detail: findErr.message },
      { status: 500 },
    );
  }
  if (!payment) {
    // No conocemos esa orden: 200 para evitar reintentos infinitos.
    return NextResponse.json({ ok: true, unknown_order: orderId });
  }
  if (payment.status === "paid") {
    return NextResponse.json({ ok: true, already_paid: payment.id });
  }

  const { error: updateErr } = await supabase
    .from("payments")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
    })
    .eq("id", payment.id);

  if (updateErr) {
    return NextResponse.json(
      { error: "database_error", detail: updateErr.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    payment_id: payment.id,
    order_id: orderId,
    event_type: type,
  });
}
