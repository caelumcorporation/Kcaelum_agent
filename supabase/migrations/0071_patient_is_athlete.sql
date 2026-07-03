-- ============================================
-- 0071 — Flag is_athlete en patients (modo deportista)
--
-- Marca un paciente como deportista para exponer el perfil deportivo
-- (athlete_profiles, migración 0024) en la ficha, el filtro de la lista y la
-- anamnesis de consulta. El detalle deportivo (deporte, nivel, fase…) vive en
-- athlete_profiles; esta columna es solo el switch booleano que dispara la UI.
--
-- Tolerante: si esta migración no se aplicó, la UI degrada a is_athlete=false.
-- Aditiva e idempotente.
-- ============================================

alter table public.patients
  add column if not exists is_athlete boolean not null default false;

-- Índice parcial: la mayoría de pacientes NO son deportistas, así que solo
-- indexamos los que sí lo son (el filtro "Deportistas" de la lista).
create index if not exists patients_is_athlete_idx
  on public.patients (professional_id)
  where is_athlete = true;

comment on column public.patients.is_athlete is
  'True si el paciente está marcado como deportista (modo deportista). El perfil deportivo detallado vive en athlete_profiles.';
