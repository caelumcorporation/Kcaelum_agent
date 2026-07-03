-- ============================================
-- 0035 — Auto-aplicar respuestas de onboarding a patients
--
-- Cuando onboarding_responses.status pasa a 'completed', mapeamos los campos
-- del cuestionario a columnas de patients y, si el paciente cargó peso/cintura/
-- cadera, creamos una medición con source='patient_onboarding'.
--
-- CLAVE: solo escribe en patients si la columna está NULL (no sobreescribe lo
-- que el nutri ya cargó). responses es un mapa PLANO keyed por field.key
-- (ver components/onboarding/onboarding-form.tsx).
-- ============================================

-- Helpers: extraer texto / número / fecha de un valor jsonb tolerando que
-- venga como string, número o array (chips). Los arrays se unen por coma.
create or replace function public._onb_text(v jsonb)
returns text
language sql
immutable
as $$
  select case
    when v is null or v = 'null'::jsonb then null
    when jsonb_typeof(v) = 'array' then
      nullif((select string_agg(e, ', ') from jsonb_array_elements_text(v) e), '')
    else nullif(v #>> '{}', '')
  end;
$$;

create or replace function public._onb_num(v jsonb)
returns numeric
language plpgsql
immutable
as $$
declare
  t text := public._onb_text(v);
  n numeric;
begin
  if t is null then return null; end if;
  begin
    n := t::numeric;
  exception when others then
    return null;
  end;
  return n;
end;
$$;

create or replace function public._onb_date(v jsonb)
returns date
language plpgsql
immutable
as $$
declare
  t text := public._onb_text(v);
  d date;
begin
  if t is null then return null; end if;
  begin
    d := t::date;
  exception when others then
    return null;
  end;
  return d;
end;
$$;

create or replace function public.apply_onboarding_to_patient()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb := new.responses;
  w numeric;
  waist numeric;
  hip numeric;
begin
  -- Solo en la transición a 'completed'.
  if new.status = 'completed' and (old.status is distinct from 'completed') then
    update public.patients p set
      birth_date         = coalesce(p.birth_date, public._onb_date(r -> 'birth_date')),
      gender             = coalesce(p.gender, public._onb_text(r -> 'gender')),
      allergies          = coalesce(p.allergies, public._onb_text(r -> 'allergies')),
      medical_conditions = coalesce(p.medical_conditions, public._onb_text(r -> 'conditions')),
      medications        = coalesce(p.medications, public._onb_text(r -> 'medications')),
      food_preferences   = coalesce(p.food_preferences, public._onb_text(r -> 'liked_foods')),
      food_dislikes      = coalesce(p.food_dislikes, public._onb_text(r -> 'disliked_foods')),
      goal               = coalesce(p.goal, public._onb_text(r -> 'goal')),
      height_cm          = coalesce(p.height_cm, public._onb_num(r -> 'height_cm')),
      target_weight_kg   = coalesce(p.target_weight_kg, public._onb_num(r -> 'target_weight')),
      updated_at         = now()
    where p.id = new.patient_id;

    w := public._onb_num(r -> 'weight_kg');
    waist := public._onb_num(r -> 'waist_cm');
    hip := public._onb_num(r -> 'hip_cm');

    if (w is not null or waist is not null or hip is not null)
       and not exists (
         select 1 from public.measurements m
         where m.patient_id = new.patient_id
           and m.source = 'patient_onboarding'
       )
    then
      insert into public.measurements
        (patient_id, measured_at, weight_kg, waist_cm, hip_cm, source, notes)
      values
        (new.patient_id, current_date, w, waist, hip, 'patient_onboarding',
         'Cargado por el paciente en el cuestionario de onboarding');
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_apply_onboarding on public.onboarding_responses;
create trigger trg_apply_onboarding
  after update on public.onboarding_responses
  for each row execute function public.apply_onboarding_to_patient();
