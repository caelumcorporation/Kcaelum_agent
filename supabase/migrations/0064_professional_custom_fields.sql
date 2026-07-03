-- ════════════════════════════════════════════════════════════════════
-- 0064 · Campos propios customizables del nutri
-- professional_custom_fields: definición de campos personalizados que el
-- nutri agrega a su ficha de paciente (o a la consulta).
-- patient_custom_field_values: el valor capturado por paciente.
-- Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.professional_custom_fields (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name            text not null,
  field_type      text not null default 'text'
                    check (field_type in ('text','number','select','date','boolean')),
  options         jsonb,                 -- para 'select': ["Op1","Op2",...]
  applies_to      text not null default 'patient'
                    check (applies_to in ('patient','consultation')),
  is_required     boolean not null default false,
  display_order   int not null default 0,
  created_at      timestamptz not null default now()
);

comment on table public.professional_custom_fields is
  'Definición de campos propios del nutri. Se renderizan dinámicamente en la ficha del paciente.';

create index if not exists idx_custom_fields_professional
  on public.professional_custom_fields (professional_id, display_order);

create table if not exists public.patient_custom_field_values (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references public.patients(id) on delete cascade,
  custom_field_id uuid not null references public.professional_custom_fields(id) on delete cascade,
  value_text      text,
  value_number    numeric,
  value_date      date,
  value_boolean   boolean,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (patient_id, custom_field_id)
);

comment on table public.patient_custom_field_values is
  'Valor capturado de un campo propio para un paciente concreto.';

create index if not exists idx_custom_field_values_patient
  on public.patient_custom_field_values (patient_id);

-- ---------- RLS ----------
alter table public.professional_custom_fields enable row level security;

drop policy if exists "custom_fields_by_professional"
  on public.professional_custom_fields;
create policy "custom_fields_by_professional"
  on public.professional_custom_fields for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

alter table public.patient_custom_field_values enable row level security;

-- El valor pertenece al nutri dueño del paciente. Comprobamos por subconsulta
-- contra patients (id = paciente, professional_id = auth.uid()).
drop policy if exists "custom_field_values_by_professional"
  on public.patient_custom_field_values;
create policy "custom_field_values_by_professional"
  on public.patient_custom_field_values for all
  using (
    patient_id in (
      select id from public.patients where professional_id = auth.uid()
    )
  )
  with check (
    patient_id in (
      select id from public.patients where professional_id = auth.uid()
    )
  );
