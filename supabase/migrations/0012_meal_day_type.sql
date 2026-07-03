-- ============================================
-- 0012 — Variantes día entreno / día descanso
--
-- Un plan puede tener dos variantes (e.g. una para días de entreno con más
-- carbos, otra para descanso). Cada comida queda marcada como:
--   - both     (default — sirve para ambos días)
--   - training (solo días de entreno)
--   - rest     (solo días de descanso)
--
-- Aditiva, idempotente. El default 'both' garantiza que planes existentes
-- siguen funcionando sin cambio de comportamiento.
-- ============================================

alter table public.meal_plans
  add column if not exists has_training_variant boolean not null default false;

comment on column public.meal_plans.has_training_variant is
  'Si true, el plan distingue comidas por day_type (training/rest). Si false, todas las comidas valen para cualquier dia.';

alter table public.meals
  add column if not exists day_type text not null default 'both';

-- Check constraint en alter es destructivo si hay filas con valores fuera de
-- rango. Como acabamos de poner default 'both', es seguro agregar el check
-- DESPUÉS del default. Usamos NOT VALID y luego VALIDATE para no bloquear
-- inserts existentes (defensivo).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'meals_day_type_valid'
  ) then
    alter table public.meals
      add constraint meals_day_type_valid
      check (day_type in ('both', 'training', 'rest')) not valid;
    alter table public.meals validate constraint meals_day_type_valid;
  end if;
end$$;

comment on column public.meals.day_type is
  'Para que tipo de dia aplica esta comida: both (default, todos los dias), training (solo entreno), rest (solo descanso).';

create index if not exists idx_meals_day_type
  on public.meals (meal_plan_id, day_type);
