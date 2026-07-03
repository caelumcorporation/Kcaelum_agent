-- ============================================
-- 0070 — Objetivos nutricionales del paciente (nutrition_targets)
--
-- Guarda en patients un objetivo nutricional libre y tolerante que la vista
-- del plan usa para comparar el VCT y los macros del plan contra lo que el
-- nutri definió para ese paciente. Si la columna no existe (migración no
-- aplicada), la UI degrada a los target del propio plan + GET estimado.
--
-- Forma esperada del jsonb (todos los campos opcionales):
--   {
--     "calories": 1800,
--     "protein_g": 110,
--     "carbs_g": 200,
--     "fat_g": 60,
--     "fiber_g": 30
--   }
--
-- Aditiva e idempotente.
-- ============================================

alter table public.patients
  add column if not exists nutrition_targets jsonb;

comment on column public.patients.nutrition_targets is
  'Objetivo nutricional libre del paciente (calories, protein_g, carbs_g, fat_g, fiber_g). Tolerante: cualquier campo puede faltar. Lo usa la vista del plan para comparar contra el plan.';
