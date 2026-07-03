-- ============================================
-- 0016 — Tablas de referencia Σ6 (Holway / ARGOREF) por edad y sexo
--
-- Estructura para almacenar percentiles de sumatoria de 6 pliegues por
-- grupo etario y sexo. Hoy el componente anthropometry-fields usa un
-- vector global por sexo (HOLWAY hardcoded del HTML clinico); esta tabla
-- permitira refinar por edad cuando se actualice el componente.
--
-- Seed inicial: replica el vector global del HTML para 4 grupos etarios
-- estandar (18-30, 31-45, 46-60, 61+). Marcado como "aproximado" en
-- description hasta que carguemos las tablas oficiales de Holway et al.
--
-- Para usar desde la UI: el page de mediciones puede consultar las filas
-- que matcheen sex + edad del paciente y pasarlas al componente.
-- ============================================

create table if not exists public.anthropometry_holway_reference (
  id uuid primary key default gen_random_uuid(),
  sex text not null check (sex in ('M', 'F')),
  age_min integer not null check (age_min >= 0),
  age_max integer not null check (age_max >= age_min),
  -- Percentiles 5, 15, 25, 50, 75, 85, 95 en este orden (array fijo).
  pct_5 numeric(5,1) not null,
  pct_15 numeric(5,1) not null,
  pct_25 numeric(5,1) not null,
  pct_50 numeric(5,1) not null,
  pct_75 numeric(5,1) not null,
  pct_85 numeric(5,1) not null,
  pct_95 numeric(5,1) not null,
  source text default 'aproximado (vector global del HTML clinico)',
  notes text,
  created_at timestamptz default now()
);

create unique index if not exists uq_holway_sex_age
  on public.anthropometry_holway_reference (sex, age_min, age_max);

alter table public.anthropometry_holway_reference enable row level security;
drop policy if exists "holway_select_all" on public.anthropometry_holway_reference;
create policy "holway_select_all"
  on public.anthropometry_holway_reference
  for select using (true);

-- Seed: 4 grupos etarios x 2 sexos = 8 filas. Valores del HTML clinico
-- replicados; reemplazar por tablas oficiales en migracion futura.

insert into public.anthropometry_holway_reference
  (sex, age_min, age_max, pct_5, pct_15, pct_25, pct_50, pct_75, pct_85, pct_95)
values
  ('M', 18, 30, 33.6, 47.1, 52.6, 65.6, 84.2, 94.3, 115.9),
  ('M', 31, 45, 33.6, 47.1, 52.6, 65.6, 84.2, 94.3, 115.9),
  ('M', 46, 60, 33.6, 47.1, 52.6, 65.6, 84.2, 94.3, 115.9),
  ('M', 61, 120, 33.6, 47.1, 52.6, 65.6, 84.2, 94.3, 115.9),
  ('F', 18, 30, 61.9, 69.5, 76.4, 91.5, 112.4, 121.6, 145.2),
  ('F', 31, 45, 61.9, 69.5, 76.4, 91.5, 112.4, 121.6, 145.2),
  ('F', 46, 60, 61.9, 69.5, 76.4, 91.5, 112.4, 121.6, 145.2),
  ('F', 61, 120, 61.9, 69.5, 76.4, 91.5, 112.4, 121.6, 145.2)
on conflict (sex, age_min, age_max) do nothing;

comment on table public.anthropometry_holway_reference is
  'Percentiles de Sigma6 (Yuhasz/Holway/ARGOREF) por sexo y grupo etario. Hoy con valores aproximados; reemplazar con tablas oficiales cuando esten cargadas.';
