-- ════════════════════════════════════════════════════════════════════
-- 0051 · Anamnesis de primera consulta
-- Campos específicos para la anamnesis extendida de una primera consulta.
-- Aditiva e idempotente. RLS de consultations ya cubre estas columnas.
-- ════════════════════════════════════════════════════════════════════

alter table public.consultations
  add column if not exists first_visit_motivo text,
  add column if not exists first_visit_medical_history jsonb,
  add column if not exists first_visit_family_history text[],
  add column if not exists first_visit_lifestyle jsonb,
  add column if not exists first_visit_previous_treatments text,
  add column if not exists first_visit_patient_goals text,
  add column if not exists first_visit_expectations_timeframe text,
  add column if not exists is_first_visit boolean;

comment on column public.consultations.first_visit_medical_history is
  'JSONB: { conditions, hospitalizations, medications, allergies }';
comment on column public.consultations.first_visit_lifestyle is
  'JSONB: { typical_meals, exercise_level, sleep_hours, sleep_quality, stress, alcohol, tobacco }';
