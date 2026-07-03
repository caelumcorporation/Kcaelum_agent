-- ════════════════════════════════════════════════════════════════════
-- 0055 · Cuentas vinculadas por OAuth (Google · Zoom · PayPal · Outlook)
-- Guarda los tokens OAuth de cada nutri para integraciones externas.
-- Los tokens (access_token / refresh_token) se almacenan ENCRIPTADOS por
-- la capa de aplicación (AES-256-GCM con OAUTH_ENCRYPTION_KEY); en BD
-- solo viven cadenas cifradas, nunca el token en claro.
-- Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

-- pgcrypto queda disponible por si se quiere cifrar/derivar a nivel BD en
-- el futuro. El cifrado actual de tokens ocurre en la app (node:crypto).
create extension if not exists pgcrypto;

create table if not exists public.professional_oauth_connections (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  provider text not null
    check (provider in ('google', 'zoom', 'paypal', 'outlook')),
  external_account_email text,
  access_token text,   -- cifrado (AES-256-GCM)
  refresh_token text,  -- cifrado (AES-256-GCM)
  expires_at timestamptz,
  scopes text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, provider)
);

alter table public.professional_oauth_connections enable row level security;

drop policy if exists "oauth_by_professional"
  on public.professional_oauth_connections;
create policy "oauth_by_professional"
  on public.professional_oauth_connections for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create index if not exists idx_oauth_connections_professional
  on public.professional_oauth_connections(professional_id);
