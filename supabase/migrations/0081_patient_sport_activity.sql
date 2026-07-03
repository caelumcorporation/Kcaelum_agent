-- 0081_patient_sport_activity.sql
-- Lote 2 (perfil) · tabs Estilo de vida y Hábitos alimenticios.
-- Columnas de texto libre, aditivas e idempotentes:
--   · sport_activity   → deporte/actividad principal (tab Estilo de vida)
--   · food_restrictions → restricciones alimentarias (tab Hábitos alimenticios)

alter table public.patients
  add column if not exists sport_activity text,
  add column if not exists food_restrictions text;

comment on column public.patients.sport_activity is
  'Texto libre describiendo deporte/actividad principal del paciente';
comment on column public.patients.food_restrictions is
  'Texto libre con restricciones alimentarias del paciente (religiosas, eticas, intolerancias no alergicas, etc.)';
