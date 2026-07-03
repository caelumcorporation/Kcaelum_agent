-- ============================================
-- 0049 — Historial de importaciones de pacientes
--
-- Registra cada importación masiva de pacientes desde otras plataformas
-- (Almendra, Fitia, Nutrium, CSV/Excel genérico). Sirve de auditoría y permite
-- marcar de dónde vino cada paciente.
--
-- IDEMPOTENTE Y ADITIVA. No borra nada.
-- ============================================

create table if not exists public.patient_imports (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  source          text not null check (source in
                    ('almendra','fitia','nutrium','csv_generic','xlsx_generic','other')),
  file_name       text,
  total_rows      int not null,
  imported_rows   int not null,
  skipped_rows    int not null default 0,
  error_rows      int not null default 0,
  metadata        jsonb,
  created_at      timestamptz not null default now()
);

comment on table public.patient_imports is
  'Historial de importaciones masivas de pacientes desde otras plataformas.';

create index if not exists patient_imports_professional_idx
  on public.patient_imports (professional_id, created_at desc);

alter table public.patient_imports enable row level security;

-- Re-ejecutable: drop + create de la policy.
drop policy if exists "patient_imports_by_professional" on public.patient_imports;
create policy "patient_imports_by_professional"
  on public.patient_imports for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Marca de origen en cada paciente importado.
alter table public.patients
  add column if not exists imported_from text,
  add column if not exists imported_at   timestamptz;
