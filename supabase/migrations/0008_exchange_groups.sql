-- ============================================
-- 0008 — Grupos de intercambio (Etapa 2 del armador de planes)
--
-- Sistema clinico estandar (ADA): los alimentos se agrupan por macros
-- equivalentes por porcion estandar. Decision documentada en
-- docs/exchange-groups.md.
--
-- Aditivo:
--   - Nueva tabla public.exchange_groups (7 filas seed).
--   - Nueva columna public.foods.exchange_group_id (FK nullable).
--   - Backfill: asignar exchange_group_id segun foods.category.
-- ============================================

create table if not exists public.exchange_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  -- 'starch', 'lean_protein', 'fat', 'fruit', 'vegetable', 'dairy', 'legume'
  name text not null,
  description text,
  kcal_per_serving numeric(5,1) not null,
  carbs_per_serving_g numeric(5,1) not null,
  protein_per_serving_g numeric(5,1) not null,
  fat_per_serving_g numeric(5,1) not null,
  order_index integer not null default 0,
  created_at timestamptz default now()
);

create index if not exists idx_exchange_groups_code
  on public.exchange_groups (code);

alter table public.exchange_groups enable row level security;

-- Catalogo publico: cualquier usuario autenticado puede leerlo.
-- Solo el dueno del sistema (no via dashboard) puede modificarlo, asi que no
-- exponemos politicas de UPDATE/INSERT/DELETE por ahora.
drop policy if exists "exchange_groups_select_all" on public.exchange_groups;
create policy "exchange_groups_select_all"
  on public.exchange_groups
  for select
  using (true);

-- ============================================
-- Seed: 7 grupos estandar (ADA)
-- ============================================

insert into public.exchange_groups
  (code, name, description, kcal_per_serving,
   carbs_per_serving_g, protein_per_serving_g, fat_per_serving_g, order_index)
values
  ('starch',       'Almidones',       '1/2 taza de cereal cocido, 1 papa mediana, 1 pan pequeno', 80,  15, 3, 1, 1),
  ('lean_protein', 'Proteina magra',  '30 g de carne/pollo/pescado, 1 huevo entero',              55,  0,  7, 2, 2),
  ('fat',          'Grasas',          '1 cda aceite, 1/4 palta, 6 almendras',                     45,  0,  0, 5, 3),
  ('fruit',        'Frutas',          '1 fruta mediana, 1/2 taza fruta picada',                   60,  15, 0, 0, 4),
  ('vegetable',    'Verduras',        '1 taza cruda, 1/2 taza cocida',                            25,  5,  2, 0, 5),
  ('dairy',        'Lacteos',         '1 taza leche descremada, 1 yogurt natural',                90,  12, 8, 0, 6),
  ('legume',       'Menestras',       '1/2 taza cocida (lentejas, frijoles, garbanzos)',          120, 20, 8, 1, 7)
on conflict (code) do nothing;

-- ============================================
-- Columna foods.exchange_group_id + backfill por category
-- ============================================

alter table public.foods
  add column if not exists exchange_group_id uuid
    references public.exchange_groups(id) on delete set null;

create index if not exists idx_foods_exchange_group
  on public.foods (exchange_group_id)
  where exchange_group_id is not null;

-- Backfill idempotente: solo asigna donde aun esta NULL. Si despues alguien
-- cambia un food a su criterio, no lo pisamos.

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'starch')
where f.exchange_group_id is null
  and f.category in ('cereales', 'cereales_andinos', 'tuberculos_andinos');

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'lean_protein')
where f.exchange_group_id is null
  and f.category in ('carnes', 'pescados', 'huevos');

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'fat')
where f.exchange_group_id is null
  and f.category = 'grasas';

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'fruit')
where f.exchange_group_id is null
  and f.category = 'frutas';

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'vegetable')
where f.exchange_group_id is null
  and f.category = 'verduras';

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'dairy')
where f.exchange_group_id is null
  and f.category = 'lacteos';

update public.foods f
set exchange_group_id = (select id from public.exchange_groups where code = 'legume')
where f.exchange_group_id is null
  and f.category = 'legumbres';

-- Las categorias 'bebidas', 'azucares', 'comidas_preparadas', 'snacks' y
-- 'otros' quedan con exchange_group_id NULL: no aplican al sistema de
-- intercambios estandar. El armador las omite; el catalogo libre las sigue
-- mostrando.
