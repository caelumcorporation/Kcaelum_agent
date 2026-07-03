-- ============================================
-- 0014 — Indicaciones clinicas por plan (jsonb)
--
-- meal_plans.clinical_notes guarda un objeto con 5 textos opcionales que
-- el nutricionista llena y que aparecen en el PDF al final del plan:
--   { "schedule":..., "non_negotiable":..., "digestion":...,
--     "hydration":..., "consultation":... }
--
-- jsonb permite agregar/quitar secciones sin migracion futura.
-- ============================================

alter table public.meal_plans
  add column if not exists clinical_notes jsonb;

comment on column public.meal_plans.clinical_notes is
  'Indicaciones clinicas del nutri para el paciente. Objeto jsonb con campos opcionales: schedule, non_negotiable, digestion, hydration, consultation. Aparecen en el PDF al final.';
