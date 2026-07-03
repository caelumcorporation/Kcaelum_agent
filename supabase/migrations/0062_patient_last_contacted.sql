-- ════════════════════════════════════════════════════════════════════
-- 0062 · Última fecha de contacto del paciente
-- Columna last_contacted_at en patients para alimentar el widget
-- "Pacientes sin contactar +30d" del dashboard. Se actualiza cada vez
-- que se envía WhatsApp / email o se crea una consulta.
-- Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

alter table public.patients
  add column if not exists last_contacted_at timestamptz;

comment on column public.patients.last_contacted_at is
  'Último contacto saliente con el paciente (WhatsApp/email/consulta). Alimenta el widget "sin contactar +30d".';

-- Índice parcial para listar rápido a los activos por antigüedad de contacto.
create index if not exists idx_patients_last_contacted
  on public.patients (professional_id, last_contacted_at)
  where active = true;
