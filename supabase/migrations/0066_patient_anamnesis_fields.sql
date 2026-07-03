-- 0066_patient_anamnesis_fields.sql
-- Columnas canónicas en patients para propagar la anamnesis de la consulta a la
-- ficha clínica del paciente (Lote consulta · Bloque 13). Antes, la anamnesis
-- vivía solo en consultations.first_visit_* (jsonb) y la ficha leía de patients,
-- por lo que todos los campos salían "—". Aditivas e idempotentes.

alter table public.patients
  add column if not exists family_history text,
  add column if not exists activity_level text,
  add column if not exists sleep_hours numeric(4,1),
  add column if not exists sleep_quality int,
  add column if not exists stress_level int,
  add column if not exists alcohol_frequency text,
  add column if not exists tobacco_frequency text,
  add column if not exists previous_nutritional_treatments text,
  add column if not exists objective_timeframe text,
  add column if not exists patient_goals text;
