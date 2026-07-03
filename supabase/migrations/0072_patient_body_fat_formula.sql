-- 0072_patient_body_fat_formula.sql
-- Bug #8 — Fórmula de % grasa por paciente.
--
-- Permite elegir, por paciente, con qué fórmula se estima el % de grasa
-- corporal a partir de los pliegues cutáneos en el paso de mediciones de la
-- consulta. Complementa el método global del profesional
-- (professionals.body_fat_method, migración 0056): si el paciente tiene una
-- fórmula propia, esa manda; si no, se usa la del profesional.
--
-- Fórmulas soportadas (todas parten de pliegues):
--   yuhasz             — Σ6 con coeficientes por sexo (orientativo, deporte)
--   durnin_womersley   — densidad por 4 pliegues + Siri (coef. por sexo/edad)
--   jackson_pollock_3  — densidad por 3 pliegues (JP3) + Siri
--   jackson_pollock_7  — densidad por 7 pliegues (JP7) + Siri
--   faulkner           — Σ4 × 0.153 + 5.783
--   carter             — Σ6 con coeficientes de Carter por sexo
--
-- Aditiva e idempotente.

alter table public.patients
  add column if not exists body_fat_formula text
    default 'yuhasz'
    check (body_fat_formula in (
      'yuhasz',
      'durnin_womersley',
      'jackson_pollock_3',
      'jackson_pollock_7',
      'faulkner',
      'carter'
    ));
