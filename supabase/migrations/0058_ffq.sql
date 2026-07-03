-- ════════════════════════════════════════════════════════════════════
-- 0058 · FFQ — Formulario de frecuencia de consumo
-- Grupos de alimentos (globales por defecto + custom del nutri) y respuestas
-- del paciente con frecuencia + porciones. Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

-- ── Grupos de alimentos ─────────────────────────────────────────────
-- professional_id NULL = grupo global por defecto (visible para todos los
-- nutricionistas). professional_id = <uid> = grupo propio del nutri.
create table if not exists public.ffq_groups (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals(id) on delete cascade,
  name text not null,
  items text[] not null default array[]::text[],
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.ffq_groups enable row level security;

-- Lectura: los globales (professional_id is null) + los propios.
drop policy if exists "ffq_groups: select" on public.ffq_groups;
create policy "ffq_groups: select"
  on public.ffq_groups for select
  using (professional_id is null or professional_id = auth.uid());

-- Escritura: solo los propios (los globales no se tocan desde la app).
drop policy if exists "ffq_groups: insert" on public.ffq_groups;
create policy "ffq_groups: insert"
  on public.ffq_groups for insert
  with check (professional_id = auth.uid());

drop policy if exists "ffq_groups: update" on public.ffq_groups;
create policy "ffq_groups: update"
  on public.ffq_groups for update
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop policy if exists "ffq_groups: delete" on public.ffq_groups;
create policy "ffq_groups: delete"
  on public.ffq_groups for delete
  using (professional_id = auth.uid());

create index if not exists idx_ffq_groups_professional
  on public.ffq_groups(professional_id);

-- Índice único parcial para que el seed de globales sea idempotente
-- (un solo grupo default por nombre entre los globales).
create unique index if not exists uq_ffq_groups_default_name
  on public.ffq_groups(name)
  where professional_id is null and is_default;

-- ── Seed de 12 grupos globales por defecto (estándar Almendra LATAM) ──
insert into public.ffq_groups (professional_id, name, items, is_default) values
  (null, 'Cereales', array['arroz','maíz','avena','pan','fideos','harina de trigo','galletas','cereales en hojuelas','cancha'], true),
  (null, 'Viandas y tubérculos', array['papa','camote','yuca','olluco','oca','plátano','mashua'], true),
  (null, 'Lácteos', array['leche','yogurt','queso fresco','queso','mantequilla','leche evaporada'], true),
  (null, 'Carnes', array['pollo','res','cerdo','pavo','cuy','carne molida','vísceras'], true),
  (null, 'Pescados y mariscos', array['bonito','jurel','trucha','perico','conchas','calamar','langostinos','atún en conserva'], true),
  (null, 'Huevos', array['huevo de gallina','huevo de codorniz'], true),
  (null, 'Legumbres', array['frejol','lenteja','garbanzo','pallar','arveja','tarwi','haba'], true),
  (null, 'Verduras', array['zanahoria','tomate','lechuga','brócoli','espinaca','zapallo','vainita','cebolla','apio'], true),
  (null, 'Frutas', array['plátano','manzana','naranja','papaya','mango','uva','palta','fresa','piña','mandarina'], true),
  (null, 'Grasas y aceites', array['aceite vegetal','aceite de oliva','palta','aceitunas','frutos secos','mayonesa'], true),
  (null, 'Azúcares y dulces', array['azúcar','miel','mermelada','chocolate','caramelos','postres','galletas dulces'], true),
  (null, 'Bebidas', array['gaseosa','jugo de fruta','refresco','infusiones','café','bebida energizante','agua mineral'], true)
on conflict do nothing;

-- ── Respuestas del paciente ─────────────────────────────────────────
create table if not exists public.ffq_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  group_id uuid not null references public.ffq_groups(id) on delete cascade,
  frequency text check (
    frequency in ('diario','semanal','quincenal','mensual','nunca','rara_vez')
  ),
  servings_per_unit numeric,
  created_at timestamptz not null default now()
);

alter table public.ffq_responses enable row level security;

-- El nutri dueño accede a todas las respuestas de sus pacientes.
drop policy if exists "ffq_responses: professional" on public.ffq_responses;
create policy "ffq_responses: professional"
  on public.ffq_responses for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create index if not exists idx_ffq_responses_patient
  on public.ffq_responses(patient_id, created_at desc);
create index if not exists idx_ffq_responses_professional
  on public.ffq_responses(professional_id);

-- ── RPCs públicas (SECURITY DEFINER) para el cuestionario del paciente ──
-- El access_token del onboarding actúa como credencial; no hay sesión. Estas
-- RPCs resuelven patient_id/professional_id desde el token y solo tocan filas
-- ligadas a ese token, por lo que es seguro exponerlas a anon.

-- Lista los grupos FFQ del nutri dueño del cuestionario (globales + propios).
drop function if exists public.get_ffq_groups_by_token(text);
create or replace function public.get_ffq_groups_by_token(token text)
returns table (id uuid, name text, items text[])
language sql
security definer
set search_path = public
as $$
  select g.id, g.name, g.items
  from public.onboarding_responses onb
  join public.ffq_groups g
    on g.professional_id is null or g.professional_id = onb.professional_id
  where onb.access_token = token
  order by g.is_default desc, g.name asc;
$$;

-- Guarda (reemplaza) las respuestas FFQ del paciente del token.
-- `answers` es un jsonb array: [{ "group_id": "...", "frequency": "...",
-- "servings_per_unit": 2 }, ...]. Reemplaza las respuestas previas del paciente
-- para mantener idempotencia ante reenvíos del paso.
drop function if exists public.save_ffq_responses(text, jsonb);
create or replace function public.save_ffq_responses(token text, answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_id uuid;
  v_professional_id uuid;
begin
  select onb.patient_id, onb.professional_id
    into v_patient_id, v_professional_id
  from public.onboarding_responses onb
  where onb.access_token = token;

  if v_patient_id is null then
    raise exception 'Token inválido';
  end if;

  delete from public.ffq_responses where patient_id = v_patient_id;

  insert into public.ffq_responses
    (patient_id, professional_id, group_id, frequency, servings_per_unit)
  select
    v_patient_id,
    v_professional_id,
    (a->>'group_id')::uuid,
    nullif(a->>'frequency', ''),
    nullif(a->>'servings_per_unit', '')::numeric
  from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) as a
  -- Solo grupos visibles para ese nutri (globales o propios).
  where exists (
    select 1 from public.ffq_groups g
    where g.id = (a->>'group_id')::uuid
      and (g.professional_id is null or g.professional_id = v_professional_id)
  );
end;
$$;

grant execute on function public.get_ffq_groups_by_token(text) to anon, authenticated;
grant execute on function public.save_ffq_responses(text, jsonb) to anon, authenticated;
