-- ============================================
-- 0032 — Consultas (encuentros clinicos con el paciente)
--
-- consultations: cada consulta del profesional con un paciente, sea virtual,
-- presencial, a domicilio o por cuestionario. Guarda el progreso por pasos,
-- la anamnesis, los enlaces de videollamada y las notas internas.
--
-- Enums idempotentes via patron do$$. RLS por professional_id.
--
-- Aditiva e idempotente.
-- ============================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'consultation_type') then
    create type consultation_type as enum (
      'virtual','presencial','domicilio','cuestionario'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'consultation_status') then
    create type consultation_status as enum (
      'draft','in_progress','completed','cancelled'
    );
  end if;
end $$;

create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null
    references public.patients(id) on delete cascade,
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  type consultation_type not null,
  status consultation_status not null default 'draft',
  location_id uuid references public.professional_locations(id) on delete set null,
  video_app text,
  video_link text,
  domicile_address text,
  questionnaire_response_id uuid
    references public.onboarding_responses(id) on delete set null,
  started_at timestamptz,
  completed_at timestamptz,
  steps_completed jsonb default '{}'::jsonb,
  anamnesis_text text,
  next_appointment_id uuid references public.appointments(id) on delete set null,
  internal_notes text,
  created_at timestamptz not null default now()
);

create index if not exists consultations_patient_idx
  on public.consultations (patient_id, completed_at desc);
create index if not exists consultations_prof_idx
  on public.consultations (professional_id, status);

alter table public.consultations enable row level security;

drop policy if exists "consultations_by_professional" on public.consultations;
create policy "consultations_by_professional" on public.consultations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.consultations is
  'Encuentros clinicos del profesional con el paciente (virtual, presencial, domicilio, cuestionario).';
