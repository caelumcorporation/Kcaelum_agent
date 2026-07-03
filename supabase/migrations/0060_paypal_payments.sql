-- ============================================
-- 0060 — Cobros con PayPal sobre la tabla payments (Bloque 7, Almendra LATAM)
--
-- Reutiliza la tabla public.payments (migración 0033). No crea una tabla
-- nueva: solo la extiende para soportar cobros online vía PayPal.
--
--   1. Permite method = 'paypal' (el CHECK original no lo incluía).
--   2. Agrega external_order_id: el id de la orden de PayPal (/v2/checkout
--      /orders). El webhook lo usa para reconciliar el cobro y marcarlo
--      como 'paid' cuando el paciente paga.
--   3. Indexa external_order_id para la búsqueda del webhook.
--
-- La RLS por professional_id de 0033 sigue aplicando. El webhook escribe con
-- el cliente service-role (bypass RLS), igual que /api/events.
--
-- Aditiva e idempotente.
-- ============================================

-- 1. Permitir 'paypal' como método de pago.
alter table public.payments
  drop constraint if exists payments_method_check;

alter table public.payments
  add constraint payments_method_check
  check (method in ('cash','yape','plin','card','transfer','prepaid','paypal'));

-- 2. Id de la orden PayPal para reconciliar desde el webhook.
alter table public.payments
  add column if not exists external_order_id text;

-- 3. Indice para la búsqueda del webhook por id de orden.
create index if not exists payments_external_order_idx
  on public.payments (external_order_id)
  where external_order_id is not null;

comment on column public.payments.external_order_id is
  'Id de la orden externa (PayPal /v2/checkout/orders). Lo usa el webhook para marcar el pago como completado.';
