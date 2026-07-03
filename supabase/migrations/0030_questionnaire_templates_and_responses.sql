-- ============================================
-- 0030 — Plantillas de cuestionario + respuestas de onboarding
--
-- questionnaire_templates: plantillas configurables por profesional para la
-- primera consulta, los controles de seguimiento y cuestionarios custom. Las
-- "sections" son un arreglo JSON de pasos con campos tipados.
--
-- onboarding_responses: la respuesta de un paciente a una plantilla. Se accede
-- publicamente (sin auth) via access_token; el paciente la completa por pasos
-- desde un link enviado por WhatsApp.
--
-- RPCs publicas (SECURITY DEFINER) para que la vista del paciente pueda leer y
-- guardar sin sesion, usando el token como credencial:
--   - get_onboarding_by_token(token)   → respuesta + branding + sections
--   - save_onboarding_response(token, new_responses, new_steps) → upsert
--
-- Siembra 2 plantillas default por profesional (primera consulta + control)
-- via trigger after insert + backfill de profesionales existentes.
--
-- Aditiva e idempotente.
-- ============================================

-- ── Tabla de plantillas ─────────────────────────────────────────────
create table if not exists public.questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  name text not null,
  kind text check (kind in ('first_consultation','follow_up','custom')),
  sections jsonb not null,
  is_default boolean default false,
  created_at timestamptz not null default now()
);

create index if not exists questionnaire_templates_prof_idx
  on public.questionnaire_templates (professional_id, kind);

alter table public.questionnaire_templates enable row level security;

drop policy if exists "questionnaire_templates_by_professional"
  on public.questionnaire_templates;
create policy "questionnaire_templates_by_professional"
  on public.questionnaire_templates
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.questionnaire_templates is
  'Plantillas de cuestionario por profesional (primera consulta, seguimiento, custom).';

-- ── Tabla de respuestas de onboarding ───────────────────────────────
create table if not exists public.onboarding_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null
    references public.patients(id) on delete cascade,
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  template_id uuid references public.questionnaire_templates(id),
  access_token text unique not null,
  status text
    check (status in ('sent','in_progress','completed','expired'))
    default 'sent',
  responses jsonb default '{}'::jsonb,
  steps_completed int default 0,
  total_steps int not null,
  last_activity_at timestamptz,
  completed_at timestamptz,
  sent_at timestamptz not null default now()
);

create unique index if not exists onboarding_responses_token_idx
  on public.onboarding_responses (access_token);
create index if not exists onboarding_responses_prof_idx
  on public.onboarding_responses (professional_id, status);
create index if not exists onboarding_responses_patient_idx
  on public.onboarding_responses (patient_id);

alter table public.onboarding_responses enable row level security;

drop policy if exists "onboarding_responses_by_professional"
  on public.onboarding_responses;
create policy "onboarding_responses_by_professional"
  on public.onboarding_responses
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.onboarding_responses is
  'Respuesta de un paciente a una plantilla de cuestionario. Acceso publico via access_token.';

-- ── RPC publica: leer respuesta + branding + sections por token ─────
-- La vista del paciente (sin sesion) usa el token como credencial. Devuelve
-- una unica fila con todo lo necesario para renderizar el cuestionario.
drop function if exists public.get_onboarding_by_token(text);
create or replace function public.get_onboarding_by_token(token text)
returns table (
  response_id uuid,
  status text,
  responses jsonb,
  steps_completed int,
  total_steps int,
  sections jsonb,
  template_name text,
  brand_name text,
  logo_url text,
  accent_color text,
  display_font text,
  full_name text
)
language sql
security definer
set search_path = public
as $$
  select
    onb.id              as response_id,
    onb.status,
    onb.responses,
    onb.steps_completed,
    onb.total_steps,
    qt.sections,
    qt.name             as template_name,
    pr.brand_name,
    pr.logo_url,
    pr.accent_color,
    pr.display_font,
    pr.full_name
  from public.onboarding_responses onb
  join public.professionals pr on pr.id = onb.professional_id
  left join public.questionnaire_templates qt on qt.id = onb.template_id
  where onb.access_token = token
    and onb.status <> 'expired'
  limit 1;
$$;

comment on function public.get_onboarding_by_token(text) is
  'Devuelve respuesta de onboarding + branding del profesional + sections del template, por token publico.';

grant execute on function public.get_onboarding_by_token(text) to anon, authenticated;

-- ── RPC publica: guardar avance del cuestionario por token ──────────
-- Upserta responses, steps_completed, last_activity_at. Marca 'in_progress' o
-- 'completed' (con completed_at) cuando new_steps alcanza total_steps.
drop function if exists public.save_onboarding_response(text, jsonb, int);
create or replace function public.save_onboarding_response(
  token text,
  new_responses jsonb,
  new_steps int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_total int;
begin
  select id, total_steps into v_id, v_total
  from public.onboarding_responses
  where access_token = token
    and status <> 'expired'
  limit 1;

  if v_id is null then
    raise exception 'token invalido o expirado';
  end if;

  update public.onboarding_responses
  set
    responses = coalesce(new_responses, responses),
    steps_completed = greatest(coalesce(new_steps, steps_completed), 0),
    last_activity_at = now(),
    status = case
      when coalesce(new_steps, 0) >= v_total then 'completed'
      else 'in_progress'
    end,
    completed_at = case
      when coalesce(new_steps, 0) >= v_total then now()
      else completed_at
    end
  where id = v_id;

  return v_id;
end;
$$;

comment on function public.save_onboarding_response(text, jsonb, int) is
  'Upserta el avance de una respuesta de onboarding via token publico. Marca completado al llegar a total_steps.';

grant execute on function public.save_onboarding_response(text, jsonb, int) to anon, authenticated;

-- ── Siembra de plantillas default por profesional ───────────────────
-- Funcion idempotente: no inserta si ya existe una plantilla con ese
-- kind para el profesional. La llaman el trigger after insert y el backfill.
create or replace function public.seed_default_questionnaire_templates(p_professional_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 1) Primera consulta (7 pasos).
  if not exists (
    select 1 from public.questionnaire_templates
    where professional_id = p_professional_id
      and kind = 'first_consultation'
  ) then
    insert into public.questionnaire_templates
      (professional_id, name, kind, is_default, sections)
    values (
      p_professional_id,
      'Primera consulta',
      'first_consultation',
      true,
      '[
        {
          "id": "datos_personales",
          "title": "Datos personales",
          "estimated_minutes": 2,
          "fields": [
            {"key": "full_name", "label": "Nombre completo", "type": "text"},
            {"key": "birth_date", "label": "Fecha de nacimiento", "type": "text"},
            {"key": "gender", "label": "Sexo", "type": "select", "options": ["male","female","other"]},
            {"key": "phone", "label": "Telefono / WhatsApp", "type": "text"},
            {"key": "occupation", "label": "Ocupacion", "type": "text"}
          ]
        },
        {
          "id": "antecedentes_medicos",
          "title": "Antecedentes medicos",
          "estimated_minutes": 4,
          "fields": [
            {"key": "conditions", "label": "Condiciones o diagnosticos", "type": "chips"},
            {"key": "medications", "label": "Medicamentos actuales", "type": "textarea"},
            {"key": "supplements", "label": "Suplementos", "type": "textarea"},
            {"key": "allergies", "label": "Alergias o intolerancias", "type": "chips"},
            {"key": "family_history", "label": "Antecedentes familiares", "type": "textarea"},
            {"key": "lesions", "label": "Lesiones o limitaciones fisicas", "type": "textarea"}
          ]
        },
        {
          "id": "habitos_rutina",
          "title": "Habitos y rutina",
          "estimated_minutes": 3,
          "fields": [
            {"key": "activity_level", "label": "Nivel de actividad fisica", "type": "radio_cards", "options": ["sedentario","ligero","moderado","intenso"]},
            {"key": "sleep_hours", "label": "Horas de sueno por noche", "type": "number"},
            {"key": "stress_level", "label": "Nivel de estres (0-10)", "type": "slider", "min": 0, "max": 10},
            {"key": "smoking", "label": "Fumas?", "type": "radio_cards", "options": ["no","ocasional","si"]},
            {"key": "alcohol", "label": "Consumo de alcohol", "type": "radio_cards", "options": ["no","ocasional","frecuente"]},
            {"key": "water_intake", "label": "Vasos de agua al dia", "type": "number"}
          ]
        },
        {
          "id": "mediciones_basicas",
          "title": "Mediciones basicas",
          "estimated_minutes": 2,
          "fields": [
            {"key": "height_cm", "label": "Estatura (cm)", "type": "number"},
            {"key": "weight_kg", "label": "Peso actual (kg)", "type": "number"},
            {"key": "waist_cm", "label": "Cintura (cm)", "type": "number"},
            {"key": "hip_cm", "label": "Cadera (cm)", "type": "number"}
          ]
        },
        {
          "id": "preferencias_alimentarias",
          "title": "Preferencias alimentarias",
          "estimated_minutes": 4,
          "fields": [
            {"key": "diet_type", "label": "Tipo de alimentacion", "type": "select", "options": ["omnivoro","vegetariano","vegano","pescetariano","otro"]},
            {"key": "liked_foods", "label": "Alimentos que te gustan", "type": "chips"},
            {"key": "disliked_foods", "label": "Alimentos que evitas", "type": "chips"},
            {"key": "meals_per_day", "label": "Comidas al dia", "type": "number"},
            {"key": "budget", "label": "Presupuesto para alimentacion", "type": "radio_cards", "options": ["bajo","medio","alto"]},
            {"key": "cooking_skill", "label": "Te gusta cocinar?", "type": "radio_cards", "options": ["no","poco","si"]}
          ]
        },
        {
          "id": "anamnesis_24h",
          "title": "Anamnesis (recordatorio 24h)",
          "estimated_minutes": 5,
          "fields": [
            {"key": "breakfast", "label": "Desayuno de ayer", "type": "textarea"},
            {"key": "mid_morning", "label": "Media manana", "type": "textarea"},
            {"key": "lunch", "label": "Almuerzo de ayer", "type": "textarea"},
            {"key": "snack", "label": "Merienda", "type": "textarea"},
            {"key": "dinner", "label": "Cena de ayer", "type": "textarea"},
            {"key": "extras", "label": "Picoteos o extras", "type": "textarea"}
          ]
        },
        {
          "id": "objetivo_expectativas",
          "title": "Objetivo y expectativas",
          "estimated_minutes": 3,
          "fields": [
            {"key": "goal", "label": "Objetivo principal", "type": "select", "options": ["lose_weight","gain_muscle","maintain","health","sports"]},
            {"key": "target_weight", "label": "Peso objetivo (kg)", "type": "number"},
            {"key": "timeframe", "label": "En cuanto tiempo te gustaria lograrlo?", "type": "text"},
            {"key": "motivation", "label": "Que te motiva a cambiar?", "type": "textarea"},
            {"key": "expectations", "label": "Que esperas de este proceso?", "type": "textarea"}
          ]
        }
      ]'::jsonb
    );
  end if;

  -- 2) Control / Seguimiento (4 pasos).
  if not exists (
    select 1 from public.questionnaire_templates
    where professional_id = p_professional_id
      and kind = 'follow_up'
  ) then
    insert into public.questionnaire_templates
      (professional_id, name, kind, is_default, sections)
    values (
      p_professional_id,
      'Control / Seguimiento',
      'follow_up',
      true,
      '[
        {
          "id": "como_te_sentido",
          "title": "Como te has sentido",
          "estimated_minutes": 2,
          "fields": [
            {"key": "wellbeing", "label": "Como te has sentido esta semana?", "type": "textarea"},
            {"key": "energy", "label": "Nivel de energia (0-10)", "type": "slider", "min": 0, "max": 10},
            {"key": "digestion", "label": "Como va tu digestion?", "type": "radio_cards", "options": ["mal","regular","bien"]}
          ]
        },
        {
          "id": "peso_cintura",
          "title": "Peso y cintura",
          "estimated_minutes": 1,
          "fields": [
            {"key": "weight_kg", "label": "Peso actual (kg)", "type": "number"},
            {"key": "waist_cm", "label": "Cintura (cm)", "type": "number"}
          ]
        },
        {
          "id": "cumplimiento_plan",
          "title": "Cumplimiento del plan",
          "estimated_minutes": 1,
          "fields": [
            {"key": "adherence", "label": "Que tanto cumpliste el plan?", "type": "slider", "min": 0, "max": 100},
            {"key": "skipped_meals", "label": "Comidas que te costo cumplir", "type": "chips"}
          ]
        },
        {
          "id": "cambios_notas",
          "title": "Cambios o notas",
          "estimated_minutes": 2,
          "fields": [
            {"key": "changes", "label": "Cambios en tu rutina o salud", "type": "textarea"},
            {"key": "notes", "label": "Algo que quieras comentar?", "type": "textarea"}
          ]
        }
      ]'::jsonb
    );
  end if;
end;
$$;

comment on function public.seed_default_questionnaire_templates(uuid) is
  'Siembra (idempotente) las 2 plantillas default de cuestionario para un profesional.';

-- ── Trigger: sembrar plantillas al crear un profesional ─────────────
create or replace function public.handle_new_professional_questionnaires()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_default_questionnaire_templates(new.id);
  return new;
end;
$$;

drop trigger if exists on_professional_seed_questionnaires on public.professionals;
create trigger on_professional_seed_questionnaires
  after insert on public.professionals
  for each row execute function public.handle_new_professional_questionnaires();

-- ── Backfill: profesionales existentes sin plantillas ───────────────
do $$
declare
  v_id uuid;
begin
  for v_id in select id from public.professionals loop
    perform public.seed_default_questionnaire_templates(v_id);
  end loop;
end $$;
