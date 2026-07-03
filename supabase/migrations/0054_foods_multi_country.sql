-- ════════════════════════════════════════════════════════════════════
-- 0054 · Bases de datos de alimentos multi-país (Almendra LATAM · Bloque 1)
--
-- Registra el catálogo de fuentes de alimentos por país (CENAN-PE, USDA,
-- SMAE-MX, INTA-CL, ARGENFOODS, UCUENCA-EC, TCAC-CO) y permite que cada
-- nutri elija qué bases activar. Los alimentos ganan procedencia
-- (country_code + data_source) para poder filtrarlos por base.
--
-- Aditiva e idempotente. No borra ni reescribe datos existentes.
-- ════════════════════════════════════════════════════════════════════

-- 1. Procedencia de cada alimento. Por defecto Perú / sin fuente declarada.
alter table public.foods
  add column if not exists country_code text default 'PE',
  add column if not exists data_source text;

-- 2. Catálogo global de bases de datos de alimentos (solo lectura desde el
--    cliente). Una fila por fuente nacional/internacional.
create table if not exists public.food_databases (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  country_code text not null,
  flag_emoji text,
  is_active boolean default true
);

-- 3. Seed de las 7 bases iniciales. Idempotente por (code).
insert into public.food_databases (code, name, country_code, flag_emoji) values
  ('cenan-pe',   'CENAN',           'PE', '🇵🇪'),
  ('usda-en-es', 'USDA (español)',  'US', '🇺🇸'),
  ('smae-mx',    'SMAE',            'MX', '🇲🇽'),
  ('inta-cl',    'INTA',            'CL', '🇨🇱'),
  ('argenfoods', 'ARGENFOODS',      'AR', '🇦🇷'),
  ('ucuenca-ec', 'UCUENCA',         'EC', '🇪🇨'),
  ('tcac-co',    'TCAC',            'CO', '🇨🇴')
on conflict (code) do nothing;

-- 4. Bases activas por nutri. Por defecto solo CENAN-PE.
alter table public.professionals
  add column if not exists active_food_databases text[] default array['cenan-pe'];

-- 5. RLS: catálogo global de solo-lectura para usuarios autenticados.
--    No se permite insert/update/delete desde el cliente (lo gestionan
--    migraciones/seeds con rol de servicio).
alter table public.food_databases enable row level security;

drop policy if exists "food_databases: lectura autenticados" on public.food_databases;
create policy "food_databases: lectura autenticados"
  on public.food_databases for select
  using (auth.role() = 'authenticated');

-- 6. Índice para filtrar alimentos por base activa en el buscador del plan.
create index if not exists idx_foods_data_source
  on public.foods(data_source);
