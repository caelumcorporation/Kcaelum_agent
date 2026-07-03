-- 0078_meal_plan_builder_content.sql
-- Armador v2 — guarda la estructura cruda del builder (para rehidratar al
-- editar) y el preset de dieta especial aplicado.
--
-- builder_content cubre estructuras que no encajan 1:1 en meals/meal_items,
-- como la grilla 7 días × comidas del builder Estricto (con días libres) o el
-- texto en prosa del builder de Texto libre. Es complementario: el plan se
-- sigue persistiendo en meals/meal_items para el resto del sistema (vista,
-- PDF, Daily Coach); builder_content solo permite reconstruir el editor.
--
-- 100% aditiva e idempotente.

alter table public.meal_plans
  add column if not exists builder_content jsonb,
  add column if not exists diet_preset text;

comment on column public.meal_plans.builder_content is
  'Estado crudo del builder v2 (jsonb) para rehidratar el editor. Estructura libre por builder_format. meals/meal_items siguen siendo la fuente de verdad del contenido.';
comment on column public.meal_plans.diet_preset is
  'Preset de dieta especial aplicado en el armador (sin_gluten, vegetariano, vegano, cetogenica, sin_lactosa, hipertension, diabetes, low_fodmap). NULL si no se aplicó ninguno.';
