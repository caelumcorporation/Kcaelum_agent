-- 0083_exchange_group_macro_categories.sql
--
-- Agrupa los exchange_groups en 5 categorías de macronutriente
-- (Proteínas, Carbohidratos, Grasas, Frutas, Verduras) y agrega subtipos
-- clínicos estándar (lista de intercambios ADA/INTA) seleccionables dentro de
-- Proteínas / Carbohidratos / Grasas. Frutas y Verduras quedan como categoría
-- única. Soporta el rediseño del builder de intercambios.
--
-- Aditiva e idempotente: no borra datos y los ids existentes NO cambian
-- (foods.exchange_group_id ya backfilleado sigue válido). Solo se renombran
-- etiquetas de 5 filas existentes para coherencia de subtipo.

-- 1. Columnas nuevas -----------------------------------------------------------
alter table public.exchange_groups
  add column if not exists macro_category text
    check (macro_category in ('protein', 'carb', 'fat', 'fruit', 'vegetable'));

alter table public.exchange_groups
  add column if not exists is_default boolean not null default false;

comment on column public.exchange_groups.macro_category is
  'Categoría de macronutriente de nivel superior que agrupa al subtipo.';
comment on column public.exchange_groups.is_default is
  'Subtipo por defecto de la categoría (usado por la vista Matriz para carga rápida).';

-- 2. Clasificar y normalizar los 7 grupos existentes (ids intactos) ------------
update public.exchange_groups set macro_category = 'carb',      is_default = true,  name = 'Almidón'        where code = 'starch';
update public.exchange_groups set macro_category = 'carb',      is_default = false, name = 'Menestra'       where code = 'legume';
update public.exchange_groups set macro_category = 'protein',   is_default = true,  name = 'Magra'          where code = 'lean_protein';
update public.exchange_groups set macro_category = 'protein',   is_default = false, name = 'Lácteos'        where code = 'dairy';
update public.exchange_groups set macro_category = 'fat',       is_default = true,  name = 'Monoinsaturada' where code = 'fat';
update public.exchange_groups set macro_category = 'fruit',     is_default = true                           where code = 'fruit';
update public.exchange_groups set macro_category = 'vegetable', is_default = true                           where code = 'vegetable';

-- 3. Subtipos clínicos nuevos (valores por intercambio, lista ADA/INTA) --------
-- Proteínas: muy magra (35 kcal), magra=existente (55), intermedia (75), alta (100).
-- Grasas: monoinsaturada=existente, poliinsaturada y saturada (45 kcal / 5 g c/u).
insert into public.exchange_groups
  (code, name, description, kcal_per_serving,
   carbs_per_serving_g, protein_per_serving_g, fat_per_serving_g,
   order_index, macro_category, is_default)
values
  ('protein_very_lean',  'Muy magra',      'Clara de huevo, pescado blanco, pechuga sin piel',  35,  0, 7, 1, 21, 'protein', false),
  ('protein_medium_fat', 'Intermedia',     'Huevo entero, carne de res magra, queso fresco',     75,  0, 7, 5, 23, 'protein', false),
  ('protein_high_fat',   'Alta en grasa',  'Embutidos, quesos madurados, cortes con grasa',     100,  0, 7, 8, 24, 'protein', false),
  ('fat_poly',           'Poliinsaturada', 'Aceite de girasol, nueces, semillas, pescado azul',  45,  0, 0, 5, 32, 'fat',     false),
  ('fat_sat',            'Saturada',       'Mantequilla, crema, aceite de coco',                 45,  0, 0, 5, 33, 'fat',     false)
on conflict (code) do nothing;
