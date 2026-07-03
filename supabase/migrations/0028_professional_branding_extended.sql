-- ============================================
-- 0028 — Branding extendido del nutricionista (white-label)
--
-- Amplia public.professionals con campos para personalizar la marca,
-- el subdominio publico, el tema de la app del paciente, la videollamada
-- por defecto y preferencias clinicas/legales.
--
-- Aditiva e idempotente. No duplica los campos pdf_* de la migracion 0010.
-- ============================================

alter table public.professionals
  -- Nombre comercial visible para el paciente (distinto del full_name legal).
  add column if not exists brand_name text,
  -- Logo de la marca (URL a Supabase Storage u origen externo).
  add column if not exists logo_url text,
  -- Foto del profesional (URL).
  add column if not exists photo_url text,
  -- Color de acento de la marca para la app/portal del paciente. Hex #RRGGBB.
  add column if not exists accent_color text default '#1F4E3D',
  -- Tema visual de la app del paciente: 'cream' (claro) o 'dark' (oscuro).
  add column if not exists app_theme text default 'cream'
    check (app_theme in ('cream','dark')),
  -- Tipografia de titulares en el portal del paciente.
  add column if not exists display_font text default 'big-shoulders'
    check (display_font in ('big-shoulders','fraunces','editorial-new','dm-serif')),
  -- Subdominio publico unico para el portal del profesional.
  add column if not exists subdomain text unique,
  -- App de videollamada por defecto para consultas virtuales.
  add column if not exists default_video_app text default 'meet'
    check (default_video_app in ('meet','zoom','whereby','jitsi')),
  -- Dias por defecto para programar el siguiente control.
  add column if not exists default_followup_days int default 30,
  -- Idioma del contenido dirigido al paciente.
  add column if not exists patient_language text default 'es'
    check (patient_language in ('es','en')),
  -- Aviso legal / descargo que se muestra en planes y portales.
  add column if not exists legal_disclaimer text;

comment on column public.professionals.brand_name is
  'Nombre comercial visible para el paciente (distinto del full_name legal).';
comment on column public.professionals.accent_color is
  'Color de acento de la marca para el portal del paciente. Hex #RRGGBB.';
comment on column public.professionals.subdomain is
  'Subdominio publico unico del profesional para su portal.';
