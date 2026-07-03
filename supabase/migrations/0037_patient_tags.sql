-- ============================================
-- 0037 — Tags de pacientes (catálogo por nutri + asignaciones)
--
-- Nota: ya existe una tabla legacy public.patient_tags (id, patient_id, tag)
-- de 0001 que quedó sin uso. Para no romperla ni reescribirla destructivamente,
-- creamos un catálogo nuevo `patient_tag_catalog` (tags reutilizables por
-- profesional) + tabla de asignación `patient_tag_assignments`.
-- ============================================

create table if not exists public.patient_tag_catalog (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null,
  color text default '#1F4E3D',
  created_at timestamptz not null default now()
);

create table if not exists public.patient_tag_assignments (
  patient_id uuid not null references public.patients(id) on delete cascade,
  tag_id uuid not null references public.patient_tag_catalog(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (patient_id, tag_id)
);

create index if not exists patient_tag_catalog_professional_idx
  on public.patient_tag_catalog (professional_id);
create index if not exists patient_tag_assignments_tag_idx
  on public.patient_tag_assignments (tag_id);

alter table public.patient_tag_catalog enable row level security;
alter table public.patient_tag_assignments enable row level security;

drop policy if exists "patient_tag_catalog_by_professional"
  on public.patient_tag_catalog;
create policy "patient_tag_catalog_by_professional"
  on public.patient_tag_catalog
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Las asignaciones se acotan por la propiedad del tag (que ya está acotado por
-- professional_id = auth.uid()).
drop policy if exists "patient_tag_assignments_by_professional"
  on public.patient_tag_assignments;
create policy "patient_tag_assignments_by_professional"
  on public.patient_tag_assignments
  for all
  using (
    exists (
      select 1 from public.patient_tag_catalog c
      where c.id = patient_tag_assignments.tag_id
        and c.professional_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.patient_tag_catalog c
      where c.id = patient_tag_assignments.tag_id
        and c.professional_id = auth.uid()
    )
  );
