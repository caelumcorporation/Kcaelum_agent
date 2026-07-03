-- ============================================
-- 0024 — Modos de plan (básico / deportista) + perfil deportivo
--
-- Habilita el plan builder en dos modos:
--   - basic:   flujo estándar (lo de siempre).
--   - athlete: desbloquea los 10 sub-protocolos deportistas (0025) y exige
--              perfil deportivo + disclaimer clínico cuando aplica.
--
-- Aditiva e idempotente. RLS por professional_id en athlete_profiles.
-- ============================================

-- ── Perfil deportivo del paciente ───────────────────────────────────
create table if not exists public.athlete_profiles (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  patient_id uuid not null
    references public.patients(id) on delete cascade,
  -- 'futbol','crossfit','levantamiento_olimpico','fisicoculturismo','mma',
  -- 'running','natacion','triatlon','ciclismo','rugby','tenis','otro'
  sport text,
  -- 'recreational','amateur','semi_pro','pro'
  level text,
  -- 'off_season','pre_season','competition','recovery','peak_week'
  phase text,
  years_training int,
  competition_date date,
  weight_class_kg numeric(5,2),
  target_weight_kg numeric(5,2),
  medical_supervision_active boolean default false,
  coach_certification_self_declared boolean default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'athlete_profiles_level_valid'
  ) then
    alter table public.athlete_profiles
      add constraint athlete_profiles_level_valid
      check (level is null or level in (
        'recreational','amateur','semi_pro','pro'
      ));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'athlete_profiles_phase_valid'
  ) then
    alter table public.athlete_profiles
      add constraint athlete_profiles_phase_valid
      check (phase is null or phase in (
        'off_season','pre_season','competition','recovery','peak_week'
      ));
  end if;
end $$;

create index if not exists athlete_profiles_professional_idx
  on public.athlete_profiles (professional_id);
create index if not exists athlete_profiles_patient_idx
  on public.athlete_profiles (patient_id);

alter table public.athlete_profiles enable row level security;

drop policy if exists "athlete_profiles_by_professional" on public.athlete_profiles;
create policy "athlete_profiles_by_professional" on public.athlete_profiles
  for all using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.athlete_profiles is
  'Perfil deportivo del paciente: deporte, nivel, fase, categoria de peso.';

-- ── Modo de plan en meal_plans ──────────────────────────────────────
alter table public.meal_plans
  add column if not exists mode text not null default 'basic',
  add column if not exists athlete_profile_id uuid
    references public.athlete_profiles(id) on delete set null,
  add column if not exists requires_medical_supervision boolean not null
    default false,
  add column if not exists clinical_disclaimer_accepted_at timestamptz,
  add column if not exists clinical_disclaimer_accepted_by_name text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'meal_plans_mode_valid'
  ) then
    alter table public.meal_plans
      add constraint meal_plans_mode_valid
      check (mode in ('basic','athlete'));
  end if;
end $$;

comment on column public.meal_plans.mode is
  'Modo del plan: basic | athlete. athlete desbloquea sub-protocolos (0025).';
comment on column public.meal_plans.athlete_profile_id is
  'Perfil deportivo asociado cuando mode = athlete.';
comment on column public.meal_plans.requires_medical_supervision is
  'True si el plan incluye protocolos que exigen supervision medica (ej. water cut).';
comment on column public.meal_plans.clinical_disclaimer_accepted_at is
  'Timestamp en que el nutri acepto el disclaimer clinico del plan.';
comment on column public.meal_plans.clinical_disclaimer_accepted_by_name is
  'Snapshot del nombre del nutri que acepto el disclaimer.';
