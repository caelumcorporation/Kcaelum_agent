-- ════════════════════════════════════════════════════════════════════
-- 0063 · Galería de imágenes del paciente
-- Una fila por imagen subida por el nutri (antes/después/progreso/plato/
-- documento/otro). Los archivos viven en el bucket privado patient-images
-- y se sirven con signed URLs. Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.patient_images (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  storage_path    text not null,
  tag             text check (tag in
                    ('antes','despues','progreso','plato_comida','documento','otro')),
  caption         text,
  taken_at        date,
  size_bytes      int,
  mime            text,
  width           int,
  height          int,
  created_at      timestamptz not null default now()
);

comment on table public.patient_images is
  'Galería de imágenes del paciente. storage_path en bucket privado patient-images; se sirven con signed URLs.';

create index if not exists idx_patient_images_patient
  on public.patient_images (patient_id, taken_at desc);
create index if not exists idx_patient_images_professional
  on public.patient_images (professional_id);

-- ---------- RLS ----------
alter table public.patient_images enable row level security;

drop policy if exists "patient_images_by_professional" on public.patient_images;
create policy "patient_images_by_professional"
  on public.patient_images for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ---------- Storage: bucket privado + policy del profesional ----------
insert into storage.buckets (id, name, public)
values ('patient-images', 'patient-images', false)
on conflict (id) do nothing;

-- Ruta esperada: {professional_id}/{patient_id}/{uuid}.{ext}
--   foldername[1] = professional_id
drop policy if exists "storage patient-images: profesional" on storage.objects;
create policy "storage patient-images: profesional"
  on storage.objects for all
  using (
    bucket_id = 'patient-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'patient-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
