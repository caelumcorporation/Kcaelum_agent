-- ============================================
-- 0047 — Motivación del paciente (card "Objetivo" del mockup `ficha`)
--
-- El mockup muestra en la ficha una card "Objetivo" con un score de motivación
-- 0–10 (barra de 10 segmentos). Añadimos el campo al paciente. Es opcional:
-- si está en NULL, la UI muestra "—" sin barra.
--
-- RLS: la tabla patients ya tiene RLS por professional_id; no se añaden policies.
-- ============================================

alter table public.patients
  add column if not exists motivation_score integer
    check (motivation_score is null or motivation_score between 0 and 10),
  add column if not exists motivation_assessed_at timestamptz;

comment on column public.patients.motivation_score is
  'Nivel de motivación autoevaluado/registrado por el nutri, 0–10 (mockup ficha · card Objetivo).';
