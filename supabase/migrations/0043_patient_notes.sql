-- ============================================
-- 0043 — Notas internas del nutri (append-only, con autor + timestamp)
--
-- La columna patients.notes guarda una nota libre única; esta tabla habilita
-- un historial de notas fechadas que alimenta el timeline cronológico.
-- ============================================

create table if not exists public.patient_notes (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  author_name text,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists patient_notes_patient_idx
  on public.patient_notes (patient_id, created_at desc);

alter table public.patient_notes enable row level security;

drop policy if exists "patient_notes_by_professional" on public.patient_notes;
create policy "patient_notes_by_professional"
  on public.patient_notes
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());
