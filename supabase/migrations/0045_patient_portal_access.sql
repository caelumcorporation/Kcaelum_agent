-- ============================================
-- 0045 — Acceso al portal del paciente (por token)
--
-- El portal del paciente (web, /p/[slug]/portal/[token]) NO tiene login de
-- paciente. Igual que el plan compartido (/plan/[token]), el acceso es POR
-- TOKEN: una credencial opaca que el nutri comparte por WhatsApp.
--
-- La página del portal resuelve este token con el SERVICE CLIENT
-- (lib/supabase/server.ts → createServiceClient, bypassa RLS), por lo que NO
-- se agrega ninguna policy RLS nueva ni se expone vía RPC. El token mismo es
-- la barrera de autorización: quien lo tiene, ve la ficha de ese paciente.
-- Por eso debe ser un uuid impredecible (gen_random_uuid), único y server-only.
--
-- Aditiva e idempotente. Aplicar a mano en Supabase → SQL Editor.
-- ============================================

-- 1. Columna del token. Default genera uno por fila nueva automáticamente.
alter table public.patients
  add column if not exists portal_token uuid not null default gen_random_uuid();

-- 2. Backfill de filas existentes que pudieran tener null (defensivo: si la
--    columna se creó sin default en un intento previo). Con el default de
--    arriba las filas nuevas ya vienen pobladas.
update public.patients
  set portal_token = gen_random_uuid()
  where portal_token is null;

-- 3. Índice único: el token identifica a UN paciente y se busca por él.
create unique index if not exists uq_patients_portal_token
  on public.patients(portal_token);

comment on column public.patients.portal_token is
  'Credencial opaca del portal del paciente (/p/<slug>/portal/<token>). Se '
  'resuelve con el service client (sin RLS nueva), igual que el plan '
  'compartido. Quien posee el token ve la ficha de este paciente, por eso es '
  'un uuid impredecible y nunca debe filtrarse al cliente sin intención.';
