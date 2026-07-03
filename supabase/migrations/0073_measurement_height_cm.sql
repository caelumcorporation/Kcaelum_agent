-- 0073_measurement_height_cm.sql
-- Bug #1 — Altura por medición.
--
-- El paso de mediciones de la consulta ahora captura la talla (height_cm)
-- junto con el peso, para poder calcular el IMC en vivo y registrar la
-- evolución de la talla (relevante en pediatría / adolescentes). Antes la
-- talla solo vivía en patients.height_cm (un único valor). El action también
-- propaga el último valor a patients.height_cm para mantener la ficha al día.
--
-- Aditiva e idempotente.

alter table public.measurements
  add column if not exists height_cm numeric(5,2);
