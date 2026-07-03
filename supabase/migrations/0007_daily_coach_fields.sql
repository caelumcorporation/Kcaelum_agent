-- ============================================
-- 0007 — Campos para integración con Daily Coach
--
-- El Daily Coach (servicio externo, repo aparte) consulta la ficha del
-- paciente vía GET /api/patients/by-phone/{phone}. Esa ficha incluye:
--   - lesiones (limitaciones físicas relevantes para entrenamiento)
--   - suplementos autorizados / prohibidos
--   - etapa del proceso (onboarding, en plan, mantenimiento, etc.)
--
-- Estas columnas no existían en 0001 porque eran libres dentro de `notes`
-- o `medical_conditions`. Las separamos ahora para que el Daily Coach las
-- pueda leer estructuradas sin tener que parsear texto libre.
--
-- Todas opcionales y NULL por defecto: no rompe filas existentes.
-- ============================================

alter table public.patients
  add column if not exists lesions text,
  add column if not exists supplements_authorized text,
  add column if not exists supplements_prohibited text,
  add column if not exists process_stage text;

-- process_stage queda como text libre para no atar el dominio antes de
-- tiempo. Valores sugeridos (no enforced por check):
--   'onboarding'      → todavía no tiene plan
--   'first_plan'      → primera asignación de plan
--   'follow_up'       → en seguimiento regular
--   'maintenance'     → mantenimiento, baja frecuencia
--   'paused'          → pausado por el nutri o el paciente
--   'discharged'      → alta
--
-- Si en el futuro el dominio se estabiliza, conviene migrar a un enum
-- Postgres o un check constraint.

comment on column public.patients.lesions is
  'Limitaciones físicas relevantes para el plan (lesiones, cirugías, restricciones de movilidad). Texto libre.';
comment on column public.patients.supplements_authorized is
  'Suplementos que el nutri autoriza para este paciente. Texto libre (lista separada por comas o líneas).';
comment on column public.patients.supplements_prohibited is
  'Suplementos prohibidos para este paciente (lista negra). El Daily Coach valida contra esto al recibir consultas.';
comment on column public.patients.process_stage is
  'Etapa del proceso del paciente. Valores libres; ver migración 0007 para los sugeridos.';
