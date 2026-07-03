-- 0077_meal_plan_format_v2.sql
-- Armador de Planes v2 — extiende meal_plans para soportar los 5 builders del
-- rediseño (intercambios, flexible, estricto, texto, ia), targets calóricos
-- editables, modo de macros, base inicial (plantilla / plan anterior) y
-- multi-semana con progresión.
--
-- 100% aditiva e idempotente. NO toca la columna `format` legacy
-- ('flexible' | 'strict'): los planes existentes siguen funcionando y se
-- mapean a `builder_format` por compatibilidad. Ningún DROP, ningún DELETE.

alter table public.meal_plans
  add column if not exists builder_format text
    check (builder_format in
      ('intercambios', 'flexible', 'estricto', 'texto', 'ia'))
    default 'intercambios',
  add column if not exists target_calories_override integer,
  add column if not exists macros_mode text
    check (macros_mode in ('pct', 'grams', 'grams_per_kg'))
    default 'pct',
  add column if not exists base_source text
    check (base_source in ('blank', 'template', 'previous_plan'))
    default 'blank',
  add column if not exists base_source_id uuid,
  add column if not exists weeks_total integer default 1,
  add column if not exists progression_strategy text
    check (progression_strategy in ('lineal', 'ondulada', 'plateau'));

-- Backfill de compatibilidad: deriva builder_format del `format` legacy en los
-- planes que aún no tengan el valor nuevo (default cubre inserts futuros).
update public.meal_plans
  set builder_format = case
    when format = 'strict' then 'estricto'
    when format = 'flexible' then 'flexible'
    else 'intercambios'
  end
  where builder_format is null;

comment on column public.meal_plans.builder_format is
  'Variante del armador v2 que generó el plan. format (legacy) se mantiene para el contrato existente.';
comment on column public.meal_plans.target_calories_override is
  'Target calórico fijado manualmente por el profesional (pisa el cálculo de la calculadora).';
comment on column public.meal_plans.macros_mode is
  'Modo de entrada de macros en el armador: pct (% del total), grams (g absolutos), grams_per_kg (g por kg corporal).';
comment on column public.meal_plans.base_source is
  'Origen de la base del plan: blank (desde cero), template (plantilla del profesional), previous_plan (plan anterior del paciente).';
comment on column public.meal_plans.weeks_total is
  'Cantidad de semanas del plan multi-semana (1-12). 1 = plan de una sola semana.';
comment on column public.meal_plans.progression_strategy is
  'Estrategia de progresión multi-semana: lineal, ondulada o plateau. NULL si weeks_total = 1.';
