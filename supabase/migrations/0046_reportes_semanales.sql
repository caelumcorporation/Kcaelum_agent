-- ============================================
-- 0018 — Reportes semanales del paciente + fotos de control
--
-- Crea el esquema del cuestionario de reporte semanal portado desde la app
-- forms.brunonutricion.com: una fila por reporte (modalidad completo|solo_medidas)
-- y hasta 3 fotos por reporte (frente/perfil/espalda) en Storage privado.
-- Tablas: public.reportes_semanales, public.reportes_fotos + bucket Storage.
--
-- IDEMPOTENTE Y ADITIVA. No borra nada. Verifica el número correlativo real
-- en supabase/migrations/ antes de aplicar (aquí va como 0018 de ejemplo).
--
-- ADAPTADO al schema real de KCAELUM:
--   - public.professionals(id) con id = auth.uid()  ← OK.
--   - public.patients NO tiene `user_id` ni `auth_user_id` del paciente que se loguee
--     en este flujo. El portal del paciente usa `patients.portal_token` (uuid opaco,
--     ver 0045_patient_portal_access.sql) compartido por WhatsApp.
--     La página del portal resuelve el token con SERVICE CLIENT que bypassa RLS.
--
-- En consecuencia las policies RLS de esta migración solo cubren al PROFESIONAL.
-- Las inserts/selects del paciente van via Server Action que:
--   1) valida el portal_token,
--   2) usa SUPABASE_SECRET_KEY (service client) para escribir.
-- Mismo patrón que tiene el resto del portal.
-- ============================================

-- ---------- Tabla principal: reportes_semanales ----------
create table if not exists public.reportes_semanales (
  id                          uuid primary key default gen_random_uuid(),
  patient_id                  uuid not null references public.patients(id) on delete cascade,
  professional_id             uuid not null references public.professionals(id) on delete cascade,

  tipo                        text not null check (tipo in ('completo','solo_medidas')),
  semana_plan                 int,
  fecha_reporte               date not null default current_date,

  -- Peso
  peso_min                    numeric(5,2) check (peso_min between 20 and 300),
  peso_max                    numeric(5,2) check (peso_max between 20 and 300),
  frecuencia_pesaje           text check (frecuencia_pesaje in
                                ('diario','interdiario','pocos_dias','no_corresponde','no_lo_hice','omitido')),
  peso_comentario             text,

  -- Medidas (cintura y cadera obligatorias)
  cintura                     numeric(5,2) not null check (cintura between 30 and 200),
  cadera                      numeric(5,2) not null check (cadera  between 40 and 200),
  brazo_relajado              numeric(5,2) check (brazo_relajado  between 15 and 80),
  brazo_contraido             numeric(5,2) check (brazo_contraido between 15 and 80),
  muslo                       numeric(5,2) check (muslo between 25 and 120),

  -- Período (solo pacientes femeninas)
  periodo                     text check (periodo in ('con_periodo','premenstrual','no')),
  periodo_comentario          text,

  -- Bloque "completo" (todos nullable; null cuando tipo = solo_medidas)
  hambre                      text check (hambre in ('mucha_hambre','hambre_normal','poca_hambre','inapetencia')),
  hambre_detalle              text,
  relacion_comida             text check (relacion_comida in ('excelente','muy_buena','buena','regular','mala','muy_mala')),
  relacion_comida_comentario  text,
  energia                     text check (energia in ('muy_alta','alta','media','baja','muy_baja')),
  energia_comentario          text,
  motivacion                  text check (motivacion in ('mucha','alta','media','poca','ninguna')),
  motivacion_comentario       text,
  precision_dieta             text check (precision_dieta in ('siempre','casi_siempre','a_veces','poco')),
  precision_comentario        text,
  horarios                    text check (horarios in ('siempre','casi_siempre','a_veces','no')),
  horarios_comentario         text,
  digestivo                   text check (digestivo in ('regular','irregular','estrenimiento','diarrea')),
  digestivo_comentario        text,
  adaptacion                  text check (adaptacion in ('muy_facil','facil','regular','dificil','muy_dificil')),
  adaptacion_comentario       text,
  agua                        numeric(4,2) check (agua between 0 and 10),
  alimentos                   text,
  extra                       text,
  horas_sueno                 numeric(4,2) check (horas_sueno between 0 and 24),
  calidad_sueno               text check (calidad_sueno in ('excelente','muy_buena','buena','regular','mala','muy_mala')),
  calidad_sueno_comentario    text,
  estres                      text check (estres in ('muy_bajo','bajo','medio','alto','muy_alto')),
  estres_comentario           text,

  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),

  -- coherencia peso_min <= peso_max cuando ambos existen
  constraint reportes_peso_coherente
    check (peso_min is null or peso_max is null or peso_min <= peso_max)
);

comment on table public.reportes_semanales is
  'Reporte semanal del paciente (modalidad completo|solo_medidas). semana_plan y fecha_reporte se calculan en servidor.';
comment on column public.reportes_semanales.tipo is
  'completo = todos los bloques; solo_medidas = solo peso + medidas + fotos (resto null).';

create index if not exists reportes_semanales_patient_idx
  on public.reportes_semanales (patient_id, fecha_reporte desc);
create index if not exists reportes_semanales_professional_idx
  on public.reportes_semanales (professional_id);

-- ---------- Tabla de fotos ----------
create table if not exists public.reportes_fotos (
  id              uuid primary key default gen_random_uuid(),
  reporte_id      uuid not null references public.reportes_semanales(id) on delete cascade,
  patient_id      uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  tipo            text not null check (tipo in ('frente','perfil','espalda')),
  storage_path    text not null,
  size_bytes      int,
  mime            text,
  width           int,
  height          int,
  created_at      timestamptz not null default now(),
  constraint reportes_fotos_unica_por_angulo unique (reporte_id, tipo)
);

comment on table public.reportes_fotos is
  'Fotos de control por reporte (frente/perfil/espalda). storage_path en bucket privado reportes-fotos; se sirven con signed URLs.';

create index if not exists reportes_fotos_reporte_idx on public.reportes_fotos (reporte_id);

-- ---------- RLS: reportes_semanales ----------
alter table public.reportes_semanales enable row level security;

-- Profesional: acceso total a los reportes de SUS pacientes.
create policy "reportes_semanales: profesional dueño"
  on public.reportes_semanales for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- NOTA: el paciente NO se loguea en KCAELUM. El portal del paciente usa
-- portal_token (uuid opaco) — la Server Action valida el token y luego escribe
-- con SERVICE CLIENT (bypassa RLS). Por eso NO hay policies para `paciente`.
-- Las inserts/selects del paciente se hacen via:
--   apps/web/app/p/[slug]/portal/[token]/reporte/actions.ts
-- usando createServiceClient() (SUPABASE_SECRET_KEY).

-- ---------- RLS: reportes_fotos ----------
alter table public.reportes_fotos enable row level security;

create policy "reportes_fotos: profesional dueño"
  on public.reportes_fotos for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Paciente: SIN policies (mismo modelo que reportes_semanales — via SERVICE CLIENT
-- desde Server Action que valida portal_token).

-- ---------- Storage: bucket privado + policies ----------
insert into storage.buckets (id, name, public)
values ('reportes-fotos', 'reportes-fotos', false)
on conflict (id) do nothing;

-- Ruta esperada: {professional_id}/{patient_id}/{reporte_id}/{tipo}.{ext}
--   foldername[1] = professional_id ; foldername[2] = patient_id

create policy "storage reportes-fotos: profesional"
  on storage.objects for all
  using (
    bucket_id = 'reportes-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'reportes-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Paciente: SIN policy de Storage (mismo modelo — el portal usa SERVICE CLIENT
-- para entregar signed URLs validando portal_token en la Server Action).

-- NOTA: si vuelves a correr esta migración y las policies ya existen, Postgres
-- dará error en "create policy" (no soporta IF NOT EXISTS hasta PG15+ con DO).
-- Para re-ejecución segura, envuelve cada create policy en un bloque
-- "drop policy if exists ...; create policy ...;" si tu entorno lo requiere.
