-- ============================================
-- 0013 — Horario opcional por comida
--
-- Permite asignar un rango horario sugerido por meal (ej. "08:00" para
-- desayuno). El PDF lo muestra al lado del nombre de la comida.
-- Solo guardamos la hora de INICIO; el nutricionista interpreta como
-- referencia, no como ventana rígida.
--
-- Aditiva, idempotente, nullable.
-- ============================================

alter table public.meals
  add column if not exists scheduled_time time;

comment on column public.meals.scheduled_time is
  'Hora sugerida de la comida (HH:MM). NULL si el nutri no la especifica.';
