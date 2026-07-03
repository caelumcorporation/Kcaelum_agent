-- 0074_patient_goals_array.sql
-- Bug #15 — Objetivos del paciente como lista (chips multi-selección).
--
-- Antes `patients.goal` era un único enum (lose_weight, gain_muscle, …). Ahora
-- el paciente puede tener varios objetivos a la vez (p. ej. "Bajar peso" +
-- "Mejorar relación con la comida"). Se agrega `goals` (array de texto libre
-- con la etiqueta legible) y `goal_other` para detalle del chip "Otro". Se
-- mantiene `goal` (enum) por compatibilidad con el motor adaptativo y la
-- formateadora de la ficha: el lector usa `goals` si está poblado y cae a
-- `goal` si no.
--
-- Aditiva e idempotente.

alter table public.patients
  add column if not exists goals text[] not null default '{}',
  add column if not exists goal_other text;
