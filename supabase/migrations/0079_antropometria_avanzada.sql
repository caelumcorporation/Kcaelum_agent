-- 0079_antropometria_avanzada.sql
-- Antropometría avanzada (cobertura Almendra).
--
-- Agrega columnas calculadas/cacheadas a public.measurements para los índices
-- y masas derivadas que se muestran en la tab Antropometría del perfil. Se
-- persisten al guardar la medición (lib/anthropometry/calculations.ts) para no
-- recalcular en cada render y poder graficar la evolución temporal.
--
-- Aditiva e idempotente. Todas las columnas son nullable: si falta el input
-- (sexo, %grasa, cintura, cadera…) el derivado queda en NULL.

alter table public.measurements
  -- Hidratación (Watson 1980)
  add column if not exists body_water_total_kg numeric(5,2),
  add column if not exists body_water_pct numeric(5,2),
  -- Masas derivadas
  add column if not exists fat_mass_kg numeric(5,2),
  add column if not exists fat_free_mass_kg numeric(5,2),
  add column if not exists lean_body_mass_kg numeric(5,2),
  add column if not exists residual_mass_kg numeric(5,2),
  add column if not exists residual_mass_pct numeric(5,2),
  -- Índices
  add column if not exists ica numeric(4,3),   -- cintura/talla (WHtR)
  add column if not exists icc numeric(4,3),   -- cintura/cadera (WHR)
  -- Pesos teóricos
  add column if not exists ideal_weight_kg numeric(5,2),
  add column if not exists ideal_weight_formula text
    check (ideal_weight_formula in ('lorentz','hamwi','broca','devine'))
    default 'lorentz',
  add column if not exists corrected_weight_kg numeric(5,2);

comment on column public.measurements.body_water_total_kg is
  'Agua corporal total (kg) — fórmula Watson 1980.';
comment on column public.measurements.fat_free_mass_kg is
  'Masa libre de grasa (kg) = peso − masa grasa.';
comment on column public.measurements.lean_body_mass_kg is
  'Masa magra (kg) — fórmula Boer 1984 (por defecto).';
comment on column public.measurements.residual_mass_kg is
  'Masa residual (kg) — Würch/ISAK (0.2412 H / 0.2090 M).';
comment on column public.measurements.ica is
  'Índice cintura-talla (WHtR). Saludable < 0.5 (Ashwell 2005).';
comment on column public.measurements.icc is
  'Índice cintura-cadera (WHR). Riesgo según OMS 2008 por sexo.';
comment on column public.measurements.corrected_weight_kg is
  'Peso corregido (Wilkens) — solo si IMC > 25.';

-- Índice para queries por fecha (gráficos de evolución).
create index if not exists measurements_patient_date_idx
  on public.measurements (patient_id, measured_at desc);
