-- ============================================
-- 0041 — Extender plan_templates (Lote 4)
--
-- La tabla plan_templates ya existe desde 0001 (id, professional_id, title,
-- total_calories, format, meals_json, times_used) y tiene RLS + el flujo de
-- "Guardar como plantilla" / "Usar plantilla" implementado.
--
-- Aquí solo AGREGAMOS columnas para soportar variantes de entrenamiento,
-- módulos de deportista, descripción y compartir. No tocamos las existentes
-- ni la RLS (ya está acotada por professional_id = auth.uid()).
-- ============================================

alter table public.plan_templates
  add column if not exists description text,
  add column if not exists mode text,
  add column if not exists has_training_variant boolean default false,
  add column if not exists athlete_modules jsonb,
  add column if not exists is_public boolean default false;
