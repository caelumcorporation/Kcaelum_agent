-- ════════════════════════════════════════════════════════════════════
-- 0069 · Porciones de equivalencia por alimento + tiempos de comida típicos
--
-- B19 — Plan builder por intercambios:
--   · foods.typical_meal_times: en qué tiempos de comida suele aparecer un
--     alimento (sugerencias contextuales en el dropdown del armador).
--   · food_exchange_portions: gramaje real de 1 intercambio para un alimento
--     concreto + su medida casera, para auto-rellenar la cantidad.
--
-- Aditiva, idempotente y con seed CORTO (alimentos peruanos típicos). No
-- pretende cubrir todo el catálogo: solo siembra los más usados para que la
-- feature tenga datos de demostración. El resto se completa desde la UI.
-- ════════════════════════════════════════════════════════════════════

-- ---------- 1. Columna de tiempos de comida típicos ----------

alter table public.foods
  add column if not exists typical_meal_times text[] not null default '{}';

comment on column public.foods.typical_meal_times is
  'Tiempos de comida (meal_type) en que el alimento suele consumirse: '
  'breakfast, morning_snack, lunch, afternoon_snack, dinner, evening_snack.';

-- ---------- 2. Tabla de porciones de equivalencia ----------

create table if not exists public.food_exchange_portions (
  id                 uuid primary key default gen_random_uuid(),
  food_id            uuid not null references public.foods(id) on delete cascade,
  grams_per_exchange numeric(6,2) not null,
  household_measure  text,
  exchange_group     text not null,  -- code del exchange_group (starch, fat…)
  created_at         timestamptz not null default now()
);

comment on table public.food_exchange_portions is
  'Gramaje y medida casera de 1 intercambio para un alimento concreto.';

create index if not exists idx_food_exchange_portions_food
  on public.food_exchange_portions (food_id);

-- ---------- 3. RLS: catálogo de lectura pública ----------
-- Igual que exchange_groups: cualquier usuario autenticado puede leerlo. No
-- exponemos políticas de escritura (el catálogo se administra fuera del
-- dashboard); la siembra corre con privilegios de migración.

alter table public.food_exchange_portions enable row level security;

drop policy if exists "food_exchange_portions_select_all"
  on public.food_exchange_portions;
create policy "food_exchange_portions_select_all"
  on public.food_exchange_portions
  for select
  using (true);

-- ════════════════════════════════════════════════════════════════════
-- 4. Seed corto: tiempos de comida típicos por alimento
-- ════════════════════════════════════════════════════════════════════
-- Tolerante: solo actualiza filas que existan por nombre. Idempotente al
-- asignar siempre el mismo array.

update public.foods set typical_meal_times = '{breakfast,morning_snack}'
  where name = 'Avena en hojuelas';
update public.foods set typical_meal_times = '{breakfast,afternoon_snack}'
  where name = 'Pan integral';
update public.foods set typical_meal_times = '{lunch,dinner}'
  where name in ('Papa amarilla', 'Camote');
update public.foods set typical_meal_times = '{breakfast,morning_snack,afternoon_snack}'
  where name in ('Manzana', 'Plátano de seda');
update public.foods set typical_meal_times = '{lunch,dinner}'
  where name = 'Pechuga de pollo';
update public.foods set typical_meal_times = '{breakfast,lunch,dinner}'
  where name = 'Palta (aguacate)';
update public.foods set typical_meal_times = '{lunch,dinner}'
  where name = 'Aceite de oliva';

-- ════════════════════════════════════════════════════════════════════
-- 5. Seed corto: porciones de equivalencia (alimentos peruanos típicos)
-- ════════════════════════════════════════════════════════════════════
-- Insert tolerante: solo siembra si el alimento existe (subselect por nombre)
-- y aún no tiene porción cargada (where not exists). gramos por 1 intercambio
-- estándar (≈ macros del grupo); medida casera orientativa.

insert into public.food_exchange_portions
  (food_id, grams_per_exchange, household_measure, exchange_group)
select f.id, v.grams, v.measure, v.grp
from (values
  -- nombre exacto en foods         · g/intercambio · medida casera        · grupo
  ('Avena en hojuelas',                30.0,  '3 cucharadas',               'starch'),
  ('Pan integral',                     30.0,  '1 rebanada',                 'starch'),
  ('Papa amarilla',                    100.0, '1 papa mediana',             'starch'),
  ('Camote',                           90.0,  '1/2 unidad mediana',         'starch'),
  ('Pechuga de pollo',                 35.0,  '1 trozo (30 g cocido)',      'lean_protein'),
  ('Muslo de pollo (sin piel)',        35.0,  '1 trozo pequeño',            'lean_protein'),
  ('Manzana',                          120.0, '1 unidad pequeña',           'fruit'),
  ('Plátano de seda',                  65.0,  '1/2 unidad',                 'fruit'),
  ('Plátano de la isla',               65.0,  '1/2 unidad',                 'fruit'),
  ('Palta (aguacate)',                 30.0,  '1/4 de unidad',              'fat'),
  ('Aceite de oliva',                  5.0,   '1 cucharadita',              'fat')
) as v(food_name, grams, measure, grp)
join public.foods f on f.name = v.food_name
where not exists (
  select 1 from public.food_exchange_portions p where p.food_id = f.id
);
