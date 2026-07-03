-- ============================================
-- 0009 — Antropometria clinica (Etapa 3)
--
-- Extiende public.measurements con pliegues cutaneos y perimetros adicionales
-- para hacer evaluacion antropometrica completa estilo ISAK / Holway. Todos
-- los campos son OPCIONALES (nullable) — el form basico de mediciones sigue
-- funcionando exactamente igual.
--
-- Pliegues (skinfolds) en mm:
--   triceps, subescapular, biceps, suprailiaco, supraespinal,
--   abdominal, muslo, pantorrilla.
--
-- Perimetros adicionales en cm (los basicos ya estan en 0001: waist, hip, arm):
--   chest, forearm, thigh, calf, neck.
--
-- La sumatoria Sigma6 (Yuhasz) se calcula en vivo en la UI a partir de los
-- pliegues; no se persiste. Los percentiles Holway requieren tablas de
-- referencia que se agregaran en una migracion posterior cuando esten cargadas.
-- ============================================

alter table public.measurements
  -- Pliegues
  add column if not exists triceps_skinfold_mm     numeric(5,2),
  add column if not exists subscapular_skinfold_mm numeric(5,2),
  add column if not exists biceps_skinfold_mm      numeric(5,2),
  add column if not exists suprailiac_skinfold_mm  numeric(5,2),
  add column if not exists supraspinal_skinfold_mm numeric(5,2),
  add column if not exists abdominal_skinfold_mm   numeric(5,2),
  add column if not exists thigh_skinfold_mm       numeric(5,2),
  add column if not exists calf_skinfold_mm        numeric(5,2),
  -- Perimetros adicionales
  add column if not exists chest_cm    numeric(5,2),
  add column if not exists forearm_cm  numeric(5,2),
  add column if not exists thigh_cm    numeric(5,2),
  add column if not exists calf_cm     numeric(5,2),
  add column if not exists neck_cm     numeric(5,2);

comment on column public.measurements.triceps_skinfold_mm is
  'Pliegue tricipital (mm). Usado en Sigma6 (Yuhasz).';
comment on column public.measurements.subscapular_skinfold_mm is
  'Pliegue subescapular (mm). Usado en Sigma6 (Yuhasz).';
comment on column public.measurements.suprailiac_skinfold_mm is
  'Pliegue suprailiaco (mm). Diferente del supraespinal en ISAK.';
comment on column public.measurements.supraspinal_skinfold_mm is
  'Pliegue supraespinal (mm). Punto de referencia ISAK.';
comment on column public.measurements.abdominal_skinfold_mm is
  'Pliegue abdominal (mm). Usado en Sigma6 (Yuhasz).';
comment on column public.measurements.thigh_skinfold_mm is
  'Pliegue del muslo, cara anterior (mm). Usado en Sigma6 (Yuhasz).';
comment on column public.measurements.calf_skinfold_mm is
  'Pliegue de pantorrilla medial (mm). Usado en Sigma6 (Yuhasz).';
