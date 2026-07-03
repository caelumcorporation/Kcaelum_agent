-- ════════════════════════════════════════════════════════════════════
-- 0061 · Campos nuevos del paciente (Lote 2 · form de edición)
--
-- Campos clínicos / administrativos que se llenan en el form COMPLETO de
-- edición o por el cuestionario asincrónico (NO en el form mínimo de crear).
-- Todos nullable y aditivos. Aditiva e idempotente.
--
-- Nota de numeración: el PROMPT original sugería 0051, pero esa numeración ya
-- está tomada; 0061 es el siguiente correlativo libre (el Lote Almendra LATAM
-- reservó 0054–0060), así que ambos lotes mergean sin colisión.
-- ════════════════════════════════════════════════════════════════════

alter table public.patients
  add column if not exists occupation text,
  add column if not exists document_type text
    check (document_type in ('dni', 'ce', 'passport', 'other')),
  add column if not exists document_number text,
  add column if not exists insurance_type text
    check (insurance_type in ('sis', 'essalud', 'eps', 'particular', 'none')),
  add column if not exists referral_source text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists emergency_contact_relation text,
  add column if not exists civil_status text
    check (civil_status in ('soltero', 'casado', 'conviviente', 'divorciado', 'viudo', 'otro')),
  add column if not exists preferred_language text default 'es'
    check (preferred_language in ('es', 'en', 'qu'));

-- Índice para dedup por documento en el importador y búsqueda rápida.
create index if not exists idx_patients_document
  on public.patients(professional_id, document_type, document_number)
  where document_number is not null;
