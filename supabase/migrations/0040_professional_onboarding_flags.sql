-- ============================================
-- 0040 — Flag de onboarding del profesional
--
-- onboarded_at marca que el nutri terminó (o saltó) el wizard de bienvenida.
-- NULL = mostrar el wizard en el próximo login.
-- ============================================

alter table public.professionals
  add column if not exists onboarded_at timestamptz;
