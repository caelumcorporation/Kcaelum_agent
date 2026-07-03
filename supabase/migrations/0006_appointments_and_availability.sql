-- ============================================
-- 0006 — Disponibilidad del profesional + reservas públicas
--
-- Tabla professional_availability define la grilla de horarios disponibles
-- por día de la semana (0=domingo … 6=sábado), con duración de slot.
-- RLS: solo el dueño lee/escribe sus filas. La página pública lee vía
-- SECURITY DEFINER RPC.
--
-- RPC find_available_slots(slug, days_ahead) calcula los slots concretos
-- de los próximos N días restando las citas ya agendadas.
-- RPC book_appointment_by_slug(...) permite reservar sin auth, validando
-- que el slot esté dentro de la disponibilidad y libre.
-- ============================================

create table if not exists public.professional_availability (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  weekday integer not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  slot_duration_minutes integer not null default 30 check (slot_duration_minutes between 10 and 240),
  active boolean default true,
  created_at timestamptz default now()
);

create index if not exists idx_avail_professional
  on public.professional_availability (professional_id, weekday)
  where active = true;

alter table public.professional_availability enable row level security;

drop policy if exists "availability_select_own" on public.professional_availability;
create policy "availability_select_own"
  on public.professional_availability
  for select
  using (auth.uid() = professional_id);

drop policy if exists "availability_modify_own" on public.professional_availability;
create policy "availability_modify_own"
  on public.professional_availability
  for all
  using (auth.uid() = professional_id)
  with check (auth.uid() = professional_id);

-- ============================================
-- RPC: slots disponibles para la página pública
-- ============================================
drop function if exists public.find_available_slots(text, integer);

create or replace function public.find_available_slots(
  p_slug text,
  p_days_ahead integer default 14
)
returns table (slot_at timestamptz, duration_minutes integer)
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_prof_id uuid;
  v_rule record;
  v_day_offset integer;
  v_target_date date;
  v_slot_start time;
  v_slot_dt timestamptz;
  v_days integer;
begin
  v_days := coalesce(p_days_ahead, 14);
  if v_days < 1 then v_days := 14; end if;
  if v_days > 60 then v_days := 60; end if;

  select id into v_prof_id
  from public.professionals
  where public_slug = p_slug
  limit 1;

  if v_prof_id is null then
    return;
  end if;

  for v_day_offset in 0..(v_days - 1) loop
    v_target_date := current_date + v_day_offset;

    for v_rule in
      select pa.start_time, pa.end_time, pa.slot_duration_minutes
      from public.professional_availability pa
      where pa.professional_id = v_prof_id
        and pa.active = true
        and pa.weekday = extract(dow from v_target_date)::integer
    loop
      v_slot_start := v_rule.start_time;
      while v_slot_start + make_interval(mins => v_rule.slot_duration_minutes) <= v_rule.end_time loop
        v_slot_dt := (v_target_date + v_slot_start) at time zone 'America/Lima';

        if v_slot_dt > now()
           and not exists (
             select 1
             from public.appointments a
             where a.professional_id = v_prof_id
               and a.status in ('scheduled', 'confirmed')
               and a.scheduled_at = v_slot_dt
           )
        then
          slot_at := v_slot_dt;
          duration_minutes := v_rule.slot_duration_minutes;
          return next;
        end if;

        v_slot_start := v_slot_start + make_interval(mins => v_rule.slot_duration_minutes);
      end loop;
    end loop;
  end loop;
end;
$func$;

grant execute on function public.find_available_slots(text, integer)
  to anon, authenticated;

-- ============================================
-- RPC: crear reserva pública (sin auth)
-- ============================================
drop function if exists public.book_appointment_by_slug(
  text, timestamptz, text, text, text, text
);

create or replace function public.book_appointment_by_slug(
  p_slug text,
  p_scheduled_at timestamptz,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $func$
declare
  v_prof_id uuid;
  v_local_time time;
  v_local_weekday integer;
  v_slot_minutes integer;
  v_new_id uuid;
begin
  if p_guest_name is null or length(trim(p_guest_name)) < 2 then
    raise exception 'Nombre del paciente es obligatorio';
  end if;
  if p_guest_email is null or p_guest_email !~ '^[^@]+@[^@]+\.[^@]+$' then
    raise exception 'Correo inválido';
  end if;

  select id into v_prof_id
  from public.professionals
  where public_slug = p_slug
  limit 1;

  if v_prof_id is null then
    raise exception 'Profesional no encontrado';
  end if;

  v_local_time := (p_scheduled_at at time zone 'America/Lima')::time;
  v_local_weekday := extract(dow from (p_scheduled_at at time zone 'America/Lima'))::integer;

  select pa.slot_duration_minutes into v_slot_minutes
  from public.professional_availability pa
  where pa.professional_id = v_prof_id
    and pa.active = true
    and pa.weekday = v_local_weekday
    and v_local_time >= pa.start_time
    and (v_local_time + make_interval(mins => pa.slot_duration_minutes)) <= pa.end_time
  limit 1;

  if v_slot_minutes is null then
    raise exception 'El horario seleccionado no está disponible';
  end if;

  if exists (
    select 1
    from public.appointments a
    where a.professional_id = v_prof_id
      and a.status in ('scheduled', 'confirmed')
      and a.scheduled_at = p_scheduled_at
  ) then
    raise exception 'Ese horario acaba de reservarse, elige otro';
  end if;

  insert into public.appointments
    (professional_id, scheduled_at, duration_minutes, status,
     type, modality, guest_name, guest_email, guest_phone, notes)
  values
    (v_prof_id, p_scheduled_at, v_slot_minutes, 'scheduled',
     'first_visit', 'in_person', trim(p_guest_name), trim(p_guest_email),
     nullif(trim(p_guest_phone), ''), nullif(trim(p_notes), ''))
  returning id into v_new_id;

  return v_new_id;
end;
$func$;

grant execute on function public.book_appointment_by_slug(
  text, timestamptz, text, text, text, text
) to anon, authenticated;
