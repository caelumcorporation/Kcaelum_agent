-- ============================================
-- 0002 — Auto-crear professional al crear usuario en auth.users
--
-- Cada vez que Supabase Auth registra un usuario nuevo, insertamos
-- la fila correspondiente en public.professionals para que el dashboard
-- ya tenga el perfil del nutricionista al primer login.
--
-- - full_name se toma de user_metadata.full_name; si no hay, se usa la
--   parte local del email como fallback (la columna es NOT NULL).
-- - El resto de columnas usa los defaults del schema (specialty,
--   country, subscription_status='trial', trial_ends_at = now()+14d, etc.).
-- - SECURITY DEFINER deja que el trigger bypassee las policies RLS de
--   professionals_insert_own.
-- ============================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.professionals (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: cualquier usuario que ya exista en auth.users pero no en
-- public.professionals (por ejemplo el usuario de prueba que creaste
-- antes de aplicar este trigger).
insert into public.professionals (id, full_name)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    split_part(u.email, '@', 1)
  )
from auth.users u
left join public.professionals p on p.id = u.id
where p.id is null;
