-- ============================================
-- 0004 — Vista pública del profesional (para /n/[slug])
--
-- public.professionals tiene RLS que solo permite SELECT al dueño
-- (auth.uid() = id). Eso es correcto para datos internos. Pero la
-- página de reserva pública /n/[slug] debe poder mostrar el perfil
-- básico sin login.
--
-- Solución: una VIEW que expone solo las columnas seguras y a la que
-- damos GRANT SELECT a anon + authenticated.
-- ============================================

create or replace view public.professional_public_profiles
with (security_invoker = on)
as
select
  id,
  full_name,
  specialty,
  avatar_url,
  bio,
  country,
  city,
  public_slug
from public.professionals
where public_slug is not null;

-- Permitir lectura pública (la VIEW ya filtra columnas sensibles).
-- Necesitamos bypassear la RLS subyacente para los campos exportados.

revoke all on public.professional_public_profiles from anon, authenticated;
grant select on public.professional_public_profiles to anon, authenticated;

-- security_invoker = off requiere una policy adicional. Como la VIEW
-- es server-rendered y solo expone columnas seguras, usamos un security
-- definer wrapper para hacer el bypass de manera explícita.

create or replace function public.find_professional_by_slug(slug text)
returns table (
  id uuid,
  full_name text,
  specialty text,
  avatar_url text,
  bio text,
  country text,
  city text,
  public_slug text
)
language sql
security definer
set search_path = public
as $$
  select
    id, full_name, specialty, avatar_url, bio, country, city, public_slug
  from public.professionals
  where public_slug = slug
  limit 1;
$$;

grant execute on function public.find_professional_by_slug(text)
  to anon, authenticated;
