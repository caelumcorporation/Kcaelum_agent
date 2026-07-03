-- 0076_consultation_tasks.sql
-- Bug #3 — Tareas flotantes en el workspace de consulta.
--
-- Tareas estructuradas por consulta: una lista para el paciente (hábitos,
-- mediciones, hidratación a trabajar entre consultas) y otra para el
-- profesional (recordatorios internos: revisar examen, llamar, ajustar plan).
-- Se almacenan como texto plano con numeración tipo "1.- foo\n2.- bar" para
-- evolución simple a UI estructurada más adelante.
--
-- Aditivas e idempotentes.

alter table public.consultations
  add column if not exists tasks_patient text,
  add column if not exists tasks_professional text;
