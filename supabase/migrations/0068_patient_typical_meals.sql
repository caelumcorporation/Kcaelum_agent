-- 0068_patient_typical_meals.sql
-- B7 · "Alimentación típica" dividida en comidas (con hora), persistida como
-- jsonb. La anamnesis de primera consulta ya guarda este array en
-- consultations.first_visit_lifestyle.typical_meals; esta columna en patients
-- queda lista para futura propagación a la ficha del paciente.
-- Idempotente.

alter table public.patients
  add column if not exists typical_meals jsonb default '[]'::jsonb;
