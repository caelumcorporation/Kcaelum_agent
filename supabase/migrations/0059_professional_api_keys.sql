-- ════════════════════════════════════════════════════════════════════
-- 0059 · Claves API públicas del profesional
-- Cada nutri puede generar claves API para consumir la API pública de la
-- Plataforma (p. ej. GET /api/public/v1/patients). Solo se guarda el hash
-- (sha256) del key; el valor en claro se muestra una sola vez al crearla.
-- Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.professional_api_keys (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  name text not null,
  key_hash text not null unique, -- sha256 del key real (nunca se guarda en claro)
  prefix text not null,          -- primeros ~12 chars visibles, para identificar
  scopes text[],
  last_used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.professional_api_keys enable row level security;

drop policy if exists "professional_api_keys: professional" on public.professional_api_keys;
create policy "professional_api_keys: professional"
  on public.professional_api_keys for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create index if not exists idx_professional_api_keys_professional
  on public.professional_api_keys(professional_id);

-- Lookup rápido por hash desde el endpoint público (vía service-role).
create index if not exists idx_professional_api_keys_key_hash
  on public.professional_api_keys(key_hash);
