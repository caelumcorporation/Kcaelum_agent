-- ============================================
-- 0039 — Soft-delete de pacientes (archived_at)
--
-- Complementa la columna `active` existente con un timestamp de archivado, que
-- habilita la regla "eliminar permanentemente solo si lleva >30 días
-- archivado".
-- ============================================

alter table public.patients
  add column if not exists archived_at timestamptz;

create index if not exists patients_archived_at_idx
  on public.patients (archived_at);
