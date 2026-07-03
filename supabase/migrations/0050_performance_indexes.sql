-- ============================================
-- 0050 — Índices de performance para queries del dashboard
--
-- Índices para las consultas más frecuentes del dashboard. Adaptados al
-- esquema real de KCAELUM:
--   - patients usa `active` (boolean) además de `archived_at`.
--   - meal_plans usa `active` (no `is_current`).
--   - payments y agent_actions YA tienen sus índices (0033, 0011) → no se
--     duplican aquí.
--
-- ADITIVA E IDEMPOTENTE (create index if not exists). No bloquea: en Postgres
-- gestionado conviene crearlos con CONCURRENTLY si las tablas son grandes; al
-- volumen actual, el create normal es instantáneo.
-- ============================================

-- Pacientes: lista filtrada por profesional + estado, ordenada por alta.
create index if not exists idx_patients_professional_active
  on public.patients (professional_id, active, created_at desc);

-- Dedup del importador y búsquedas por contacto.
create index if not exists idx_patients_email_lower
  on public.patients (lower(email));
create index if not exists idx_patients_whatsapp
  on public.patients (whatsapp_number);

-- Plan vigente del paciente.
create index if not exists idx_meal_plans_patient_active
  on public.meal_plans (patient_id)
  where active = true;

-- Mediciones: último peso / evolución.
create index if not exists idx_measurements_patient_date
  on public.measurements (patient_id, measured_at desc);

-- Citas: agenda del día / próximas.
create index if not exists idx_appointments_professional_date
  on public.appointments (professional_id, scheduled_at);

-- Chat del portal: badge de mensajes sin leer.
create index if not exists idx_portal_messages_patient_unread
  on public.portal_messages (patient_id, read_at)
  where read_at is null;
