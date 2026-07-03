-- ============================================
-- 0034 — Endurecer handle_new_user + backfill de huérfanos
--
-- El trigger 0002 ya era idempotente (on conflict do nothing) y con fallback
-- de full_name. Lo hacemos además a prueba de fallos: si por cualquier razón
-- el insert en professionals lanzara una excepción, NUNCA debe abortar el
-- signup de Auth. Capturamos el error, lo dejamos en el log de Postgres y
-- devolvemos new igual.
--
-- Además exponemos:
--   - backfill_missing_professionals(): crea professionals faltantes para
--     usuarios huérfanos de auth.users y devuelve cuántos creó.
--   - admin_user_count(): count de auth.users (para el health-check; solo
--     accesible por service_role).
-- ============================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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
  exception
    when others then
      -- No bloqueamos el signup si el perfil falla; el backfill lo recupera.
      raise warning 'handle_new_user: no se pudo crear professional para %: %',
        new.id, sqlerrm;
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Backfill reutilizable ─────────────────────────────────────────────────
create or replace function public.backfill_missing_professionals()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  with inserted as (
    insert into public.professionals (id, full_name)
    select
      u.id,
      coalesce(
        nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
        split_part(u.email, '@', 1)
      )
    from auth.users u
    left join public.professionals p on p.id = u.id
    where p.id is null
    on conflict (id) do nothing
    returning 1
  )
  select count(*) into v_count from inserted;
  return v_count;
end;
$$;

revoke all on function public.backfill_missing_professionals() from public, anon, authenticated;
grant execute on function public.backfill_missing_professionals() to service_role;

-- ── Count de auth.users para el health-check ─────────────────────────────
create or replace function public.admin_user_count()
returns bigint
language sql
security definer
set search_path = public
as $$
  select count(*)::bigint from auth.users;
$$;

revoke all on function public.admin_user_count() from public, anon, authenticated;
grant execute on function public.admin_user_count() to service_role;

-- Recuperar cualquier huérfano existente ahora mismo.
select public.backfill_missing_professionals();
