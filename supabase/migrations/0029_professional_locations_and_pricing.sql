-- ============================================
-- 0029 — Sedes/consultorios del profesional + metodos de pago y tarifas
--
-- professional_locations: consultorios fisicos donde el profesional atiende
-- (para consultas presenciales). RLS por professional_id.
--
-- Amplia professionals con los metodos de pago aceptados y la estructura de
-- tarifas por tipo de consulta.
--
-- Aditiva e idempotente.
-- ============================================

create table if not exists public.professional_locations (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  name text not null,
  address text,
  maps_url text,
  hours jsonb,
  is_default boolean default false,
  created_at timestamptz not null default now()
);

create index if not exists professional_locations_prof_idx
  on public.professional_locations (professional_id);

alter table public.professional_locations enable row level security;

-- RLS: el profesional gestiona unicamente sus propias sedes.
drop policy if exists "professional_locations_by_professional"
  on public.professional_locations;
create policy "professional_locations_by_professional"
  on public.professional_locations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.professional_locations is
  'Consultorios fisicos del profesional para consultas presenciales.';

-- ── Metodos de pago aceptados y tarifas por tipo de consulta ─────────
alter table public.professionals
  add column if not exists accepted_payment_methods text[]
    default array['cash','yape','plin'],
  add column if not exists consultation_pricing jsonb
    default '{"first":150,"control":80,"home":200,"questionnaire":60}'::jsonb;

comment on column public.professionals.accepted_payment_methods is
  'Metodos de pago aceptados por el profesional (cash, yape, plin, card, transfer...).';
comment on column public.professionals.consultation_pricing is
  'Tarifas por tipo de consulta: first, control, home, questionnaire.';
