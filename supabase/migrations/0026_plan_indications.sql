-- ============================================
-- 0026 — Indicaciones clínicas por plan + atribución de paciente en foods
--
-- plan_indications: bloques de indicaciones clínicas asociadas a un meal_plan
-- (horarios, reglas no negociables, digestión, hidratación, etc.). Se renderean
-- en el PDF y en el HTML compartible.
--
-- foods.contributed_by_patient_id: distingue alimentos aportados por un paciente
-- (vía escaneo en Daily Coach) de los aportados por un nutricionista (G1).
--
-- Aditiva e idempotente. RLS encadenada a meal_plans.professional_id.
-- ============================================

create table if not exists public.plan_indications (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null
    references public.meal_plans(id) on delete cascade,
  -- 'horarios','reglas','digestion','hidratacion','suplementos','recovery',
  -- 'vino_alcohol','trasnoche','consulta','otros'
  type text not null,
  title text,
  content text not null,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'plan_indications_type_valid'
  ) then
    alter table public.plan_indications
      add constraint plan_indications_type_valid
      check (type in (
        'horarios','reglas','digestion','hidratacion','suplementos',
        'recovery','vino_alcohol','trasnoche','consulta','otros'
      ));
  end if;
end $$;

create index if not exists plan_indications_meal_plan_idx
  on public.plan_indications (meal_plan_id, order_index);

alter table public.plan_indications enable row level security;

-- RLS: el plan debe pertenecer al profesional autenticado.
drop policy if exists "plan_indications_by_professional" on public.plan_indications;
create policy "plan_indications_by_professional" on public.plan_indications
  for all using (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = plan_indications.meal_plan_id
        and mp.professional_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = plan_indications.meal_plan_id
        and mp.professional_id = auth.uid()
    )
  );

-- Lectura por el paciente dueño del plan (consistente con meals_select_by_patient).
drop policy if exists "plan_indications_select_by_patient" on public.plan_indications;
create policy "plan_indications_select_by_patient" on public.plan_indications
  for select using (
    exists (
      select 1
      from public.meal_plans mp
      join public.patients p on p.id = mp.patient_id
      where mp.id = plan_indications.meal_plan_id
        and p.auth_user_id = auth.uid()
    )
  );

comment on table public.plan_indications is
  'Indicaciones clinicas por plan (horarios, reglas, hidratacion, etc.).';

-- ── G1: atribución de paciente en foods ─────────────────────────────
alter table public.foods
  add column if not exists contributed_by_patient_id uuid
    references public.patients(id) on delete set null;

comment on column public.foods.contributed_by_patient_id is
  'Paciente que aporto el alimento (escaneo via Daily Coach). Null si lo aporto un nutri.';

-- ── G2: registro de comida por escaneo (barcode) en meal_logs ───────
-- meal_logs gana food_id + quantity_g para soportar el evento
-- meal_logged_via_barcode del Daily Coach (paciente escanea un producto).
alter table public.meal_logs
  add column if not exists food_id uuid
    references public.foods(id) on delete set null,
  add column if not exists quantity_g numeric(7,2);

comment on column public.meal_logs.food_id is
  'Alimento del catalogo asociado al registro (ej. escaneo por barcode).';
comment on column public.meal_logs.quantity_g is
  'Cantidad consumida en gramos cuando el registro referencia un food.';
