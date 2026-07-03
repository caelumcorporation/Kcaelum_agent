-- ============================================
-- 0048 — Mensajería del portal del paciente (chat con el nutri)
--
-- Hilo simple paciente ↔ profesional. El paciente escribe desde el portal
-- (acceso por token, resuelto con el SERVICE CLIENT que bypassa RLS). El
-- profesional lee/responde desde el dashboard bajo RLS por auth.uid().
--
-- Aditiva e idempotente. Aplicar en Supabase → SQL Editor.
-- ============================================

create table if not exists public.portal_messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  sender text not null check (sender in ('patient', 'professional')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_portal_messages_patient
  on public.portal_messages (patient_id, created_at);

alter table public.portal_messages enable row level security;

-- El profesional ve y gestiona los mensajes de sus pacientes. El paciente NO
-- tiene sesión: opera vía service client por token (sin policy).
drop policy if exists "portal_messages_select_own" on public.portal_messages;
create policy "portal_messages_select_own"
  on public.portal_messages
  for select
  using (auth.uid() = professional_id);

drop policy if exists "portal_messages_modify_own" on public.portal_messages;
create policy "portal_messages_modify_own"
  on public.portal_messages
  for all
  using (auth.uid() = professional_id)
  with check (auth.uid() = professional_id);

comment on table public.portal_messages is
  'Hilo de chat paciente↔nutri del portal. Paciente escribe por token (service '
  'client); profesional lee/responde bajo RLS por auth.uid().';
