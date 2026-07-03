-- ============================================
-- 0021 — Crowdsourcing de alimentos
--
-- Sistema de visibilidad + escaneo comunitario + verificacion:
--   - visibility: alcance del alimento (privado / comunidad / verificado /
--     oficial Kcaelum).
--   - scan_count: cuantas veces se escaneo (barcode). Al llegar a 3 escaneos
--     un alimento privado se auto-promueve a comunidad.
--   - contributed_by / verified_by: atribucion y verificacion por nutricionista.
--   - professionals.verified_verifier: flag que habilita a un nutri a verificar.
--
-- Aditiva e idempotente.
-- ============================================

alter table public.foods
  -- Alcance de visibilidad del alimento:
  --   private          = solo el profesional que lo creo
  --   community        = visible para toda la red Kcaelum
  --   kcaelum_verified = revisado por un nutri verificador
  --   kcaelum_official = curado oficialmente por Kcaelum (catalogo base)
  add column if not exists visibility text not null default 'private',

  -- Conteo de escaneos (barcode). Dispara auto-promocion a community.
  add column if not exists scan_count int not null default 0,

  -- Profesional que aporto el alimento (null si se borra su cuenta).
  add column if not exists contributed_by_professional_id uuid
    references public.professionals(id) on delete set null,

  -- Profesional que verifico el alimento.
  add column if not exists verified_by_professional_id uuid
    references public.professionals(id) on delete set null,

  -- Momento de la verificacion.
  add column if not exists verified_at timestamptz;

-- Constraint de valores validos para visibility (solo si no existe).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'foods_visibility_valid'
  ) then
    alter table public.foods
      add constraint foods_visibility_valid
      check (visibility in ('private', 'community', 'kcaelum_verified', 'kcaelum_official'));
  end if;
end $$;

create index if not exists foods_visibility_idx on public.foods (visibility);

-- Backfill: el catalogo curado existente (professional_id null) debe seguir
-- siendo visible para todos. Sin esto, el default 'private' lo ocultaria.
-- Idempotente: solo toca filas que aun estan en el default.
update public.foods
  set visibility = 'kcaelum_official'
  where professional_id is null
    and visibility = 'private';

comment on column public.foods.visibility is
  'Alcance: private | community | kcaelum_verified | kcaelum_official.';
comment on column public.foods.scan_count is
  'Cantidad de escaneos por barcode. >=3 auto-promueve private -> community.';
comment on column public.foods.contributed_by_professional_id is
  'Profesional que aporto el alimento a la red.';
comment on column public.foods.verified_by_professional_id is
  'Profesional verificador que reviso el alimento.';
comment on column public.foods.verified_at is
  'Timestamp de la verificacion del alimento.';

-- Flag de verificador en professionals: solo estos nutris pueden verificar.
alter table public.professionals
  add column if not exists verified_verifier boolean not null default false;

comment on column public.professionals.verified_verifier is
  'Si true, el profesional puede verificar alimentos/recetas de la comunidad.';

-- ============================================
-- Helper: auto-promocion de visibilidad por escaneos
-- ============================================
-- Promueve un alimento privado a community cuando acumula >= 3 escaneos.
-- SECURITY DEFINER para poder actualizar aunque el caller sea otro nutri
-- (el crowdsourcing es cross-profesional por diseno).
create or replace function public.maybe_promote_food_visibility(food_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.foods
    set visibility = 'community'
    where id = food_id
      and visibility = 'private'
      and scan_count >= 3;
end;
$$;

comment on function public.maybe_promote_food_visibility(uuid) is
  'Promueve un alimento private -> community si tiene >=3 escaneos.';

-- ============================================
-- RLS: lectura de alimentos compartidos por la comunidad
-- ============================================
-- La policy original (foods_select_public_or_own) solo deja ver el catalogo
-- publico (professional_id null) y los propios. Esta policy adicional habilita
-- leer los alimentos que otros nutris compartieron con la red. Las policies
-- SELECT permisivas se combinan con OR, asi que no rompe la existente.
drop policy if exists "foods_select_community" on public.foods;
create policy "foods_select_community" on public.foods
  for select using (
    visibility in ('community', 'kcaelum_verified', 'kcaelum_official')
  );
