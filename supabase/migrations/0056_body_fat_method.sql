-- 0056_body_fat_method.sql
-- Bloque 3 — Métodos de % grasa configurables (Almendra LATAM).
--
-- Cada profesional elige con qué fórmula se calcula el porcentaje de grasa
-- corporal a partir de los pliegues cutáneos. Default 'yuhasz' para no cambiar
-- el comportamiento de quien no haya elegido otro método.
--
-- Métodos soportados:
--   yuhasz             — sumatoria de pliegues por sexo (orientativo)
--   siri               — % grasa a partir de densidad corporal (Siri 1961)
--   brozek             — % grasa a partir de densidad corporal (Brozek 1963)
--   jackson_pollock_3  — densidad por 3 pliegues (JP3) + Siri
--   jackson_pollock_7  — densidad por 7 pliegues (JP7) + Siri
--
-- Aditiva e idempotente.

alter table public.professionals
  add column if not exists body_fat_method text default 'yuhasz'
    check (body_fat_method in (
      'yuhasz',
      'siri',
      'brozek',
      'jackson_pollock_3',
      'jackson_pollock_7'
    ));
