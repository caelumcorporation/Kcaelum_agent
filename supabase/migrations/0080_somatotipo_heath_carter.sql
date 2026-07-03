-- 0080_somatotipo_heath_carter.sql
-- Somatotipo Heath-Carter + selector de fórmula de masa muscular por paciente.
--
-- Agrega a measurements los 3 componentes del somatotipo y las coordenadas de
-- la somatocarta (se persisten al calcularse en la tab Antropometría / consulta
-- para graficar el histórico sin recalcular).
--
-- Agrega a patients el selector lean_mass_formula (réplica del patrón de
-- body_fat_formula, migración 0072).
--
-- Nota de alcance: el check de lean_mass_formula cubre solo las fórmulas
-- efectivamente implementadas y reproducibles con la antropometría que se
-- captura hoy (boer/james/hume/lee/matiegka). 'doupe' y 'kim' quedan fuera:
-- Kim (2002) es un método DXA (no antropométrico) y Doupe (1997) requiere
-- variables no recogidas. Ver docs/handoff-context.md.
--
-- Aditiva e idempotente.

alter table public.measurements
  add column if not exists somatotype_endomorphy numeric(4,2),
  add column if not exists somatotype_mesomorphy numeric(4,2),
  add column if not exists somatotype_ectomorphy numeric(4,2),
  add column if not exists somatotype_x numeric(5,2),  -- coord X de la somatocarta
  add column if not exists somatotype_y numeric(5,2);  -- coord Y

comment on column public.measurements.somatotype_endomorphy is
  'Endomorfia Heath-Carter (relativa adiposidad).';
comment on column public.measurements.somatotype_mesomorphy is
  'Mesomorfia Heath-Carter (robustez musculoesquelética).';
comment on column public.measurements.somatotype_ectomorphy is
  'Ectomorfia Heath-Carter (relativa linealidad).';
comment on column public.measurements.somatotype_x is
  'Coordenada X de la somatocarta = ecto − endo.';
comment on column public.measurements.somatotype_y is
  'Coordenada Y de la somatocarta = 2·meso − (endo + ecto).';

alter table public.patients
  add column if not exists lean_mass_formula text
    default 'boer'
    check (lean_mass_formula in (
      'boer',
      'james',
      'hume',
      'lee',
      'matiegka'
    ));

comment on column public.patients.lean_mass_formula is
  'Fórmula de masa magra/muscular elegida por paciente (selector en el perfil).';
