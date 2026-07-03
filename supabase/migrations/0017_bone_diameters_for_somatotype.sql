-- ============================================
-- 0017 — Diametros oseos y perimetro flexionado (Heath-Carter somatotipo)
--
-- El somatotipo de Heath-Carter requiere:
--   - Endomorfismo: Sigma3 pliegues (triceps + subescapular + suprailiaco)
--     corregido por talla. → todos los pliegues ya estan en migracion 0009.
--   - Mesomorfismo: diametros humero + femur + perimetros brazo flexionado +
--     pantorrilla, con correcciones. → faltan los diametros y brazo flexionado.
--   - Ectomorfismo: HWR (height/weight^(1/3)). → ya tenemos height y weight.
--
-- Aditiva: tres columnas nullable nuevas en measurements.
-- ============================================

alter table public.measurements
  add column if not exists humerus_diameter_cm numeric(4,2),
  add column if not exists femur_diameter_cm numeric(4,2),
  add column if not exists biceps_flexed_cm numeric(5,2);

comment on column public.measurements.humerus_diameter_cm is
  'Diametro biepicondileo del humero (cm). Heath-Carter mesomorfismo.';
comment on column public.measurements.femur_diameter_cm is
  'Diametro bicondileo del femur (cm). Heath-Carter mesomorfismo.';
comment on column public.measurements.biceps_flexed_cm is
  'Perimetro del brazo flexionado y contraido (cm). Heath-Carter mesomorfismo.';
