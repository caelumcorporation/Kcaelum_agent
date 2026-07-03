-- ============================================
-- 0020 — Nutrientes extendidos + fuente (source) en foods
--
-- Prepara public.foods para la BD de alimentos profesional del lote 3:
--   - de donde viene cada alimento (kcaelum / peruana / usda / off),
--   - id y URL en la fuente externa (para dedup y atribucion),
--   - micronutrientes y nutrientes extendidos que las fuentes externas
--     (USDA FoodData Central, Open Food Facts) suelen traer.
--
-- Aditiva e idempotente: todos los add column if not exists. Algunas
-- columnas (fiber_g, sugar_g, sodium_mg) ya existen desde 0001; el
-- if not exists las deja intactas.
-- ============================================

alter table public.foods
  -- Fuente del alimento. Controla badges en la UI y la logica de dedup.
  --   kcaelum  = seed manual curado por Kcaelum
  --   peruana  = Tabla Peruana de Composicion de Alimentos (INS / CENAN)
  --   usda     = USDA FoodData Central (API)
  --   off      = Open Food Facts (API / barcode)
  add column if not exists source text not null default 'kcaelum',

  -- Identificador del alimento en su fuente externa (fdcId de USDA, code
  -- de barras de OFF, etc.). Null para alimentos propios/curados.
  add column if not exists external_id text,

  -- URL canonica a la ficha del alimento en la fuente externa.
  add column if not exists external_source_url text,

  -- Nutrientes extendidos (por 100 g salvo indicacion). fiber_g, sugar_g y
  -- sodium_mg ya existen desde 0001; se listan por claridad pero el
  -- if not exists los respeta.
  add column if not exists fiber_g numeric(6,2),
  add column if not exists sodium_mg numeric(7,2),
  add column if not exists sugar_g numeric(6,2),
  add column if not exists saturated_fat_g numeric(6,2),

  -- Micronutrientes (por 100 g, en la unidad indicada en el nombre).
  add column if not exists vitamin_d_iu numeric(7,2),
  add column if not exists vitamin_b12_ug numeric(6,2),
  add column if not exists iron_mg numeric(6,2),
  add column if not exists calcium_mg numeric(7,2),
  add column if not exists magnesium_mg numeric(7,2),
  add column if not exists zinc_mg numeric(6,2),
  add column if not exists omega3_g numeric(6,2);

-- Constraint de valores validos para source. Se agrega solo si no existe.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'foods_source_valid'
  ) then
    alter table public.foods
      add constraint foods_source_valid
      check (source in ('kcaelum', 'peruana', 'usda', 'off'));
  end if;
end $$;

-- Index parcial para deduplicar alimentos externos por (fuente, id externo).
create index if not exists foods_source_external_idx
  on public.foods (source, external_id)
  where external_id is not null;

-- Comentarios de documentacion.
comment on column public.foods.source is
  'Origen del alimento: kcaelum | peruana | usda | off. Controla badges y dedup.';
comment on column public.foods.external_id is
  'Identificador en la fuente externa (fdcId de USDA, barcode de OFF). Null si es propio.';
comment on column public.foods.external_source_url is
  'URL canonica a la ficha del alimento en la fuente externa.';
comment on column public.foods.saturated_fat_g is
  'Grasa saturada en gramos por 100 g.';
comment on column public.foods.vitamin_d_iu is
  'Vitamina D en UI (unidades internacionales) por 100 g.';
comment on column public.foods.vitamin_b12_ug is
  'Vitamina B12 en microgramos por 100 g.';
comment on column public.foods.iron_mg is
  'Hierro en miligramos por 100 g.';
comment on column public.foods.calcium_mg is
  'Calcio en miligramos por 100 g.';
comment on column public.foods.magnesium_mg is
  'Magnesio en miligramos por 100 g.';
comment on column public.foods.zinc_mg is
  'Zinc en miligramos por 100 g.';
comment on column public.foods.omega3_g is
  'Omega-3 (EPA+DHA+ALA) en gramos por 100 g.';
