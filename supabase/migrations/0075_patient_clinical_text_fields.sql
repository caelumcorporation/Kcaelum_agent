-- 0075_patient_clinical_text_fields.sql
-- Bugs #11 y #12 — Historia médica libre + contexto de alergias.
--
-- La anamnesis de primera consulta ahora captura:
--   - `medical_history`: texto libre con la historia clínica del paciente
--     (antecedentes, evolución, diagnósticos previos). Distinto de
--     `medical_conditions` (lista corta de condiciones) que ya existía en 0001.
--   - `allergies_context`: detalle de las alergias/intolerancias (severidad,
--     reacciones, alimentos específicos), complementa `allergies` (lista).
--
-- Aditivas e idempotentes.

alter table public.patients
  add column if not exists medical_history text,
  add column if not exists allergies_context text;
