-- =============================================================
-- 0044_professional_account_deletion
-- Soft-delete con grace period de 30 días para cuentas del nutri.
--
-- Flujo:
--   1. El nutri solicita eliminación -> se setea scheduled_deletion_at = now()+30d
--      y un deletion_cancel_token (server action, RLS por auth.uid()).
--   2. Puede cancelar dentro de los 30 días:
--        - vía link del email (sin sesión)  -> RPC cancel_account_deletion(token)
--        - logueado desde el dashboard       -> update propio (RLS update_own)
--   3. Al cumplirse el plazo, el cron llama execute_pending_account_deletions()
--      con SERVICE_ROLE -> borra auth.users; el cascade limpia todo lo asociado.
--
-- Aditiva e idempotente.
-- =============================================================

alter table public.professionals
  add column if not exists scheduled_deletion_at timestamptz,
  add column if not exists deletion_requested_at timestamptz,
  add column if not exists deletion_cancel_token text;

create index if not exists professionals_scheduled_deletion_idx
  on public.professionals (scheduled_deletion_at)
  where scheduled_deletion_at is not null;

-- Búsqueda por token al cancelar desde el email.
create index if not exists professionals_deletion_cancel_token_idx
  on public.professionals (deletion_cancel_token)
  where deletion_cancel_token is not null;

-- -------------------------------------------------------------
-- RPC SECURITY DEFINER que el cron usa para el hard delete.
-- Borra el row de auth.users; las FK con on delete cascade limpian
-- professionals, patients, meal_plans, consultations, payments, etc.
--
-- Nota de auditoría: audit_log.professional_id tiene FK on delete cascade
-- contra professionals, así que NO podemos guardar el id ahí (se borraría
-- junto con la cuenta). Registramos la entrada con professional_id = NULL
-- y el id original en entity_id + metadata, para que el rastro sobreviva.
-- -------------------------------------------------------------
create or replace function public.execute_pending_account_deletions()
returns table(deleted_count int, deleted_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
  v_user_id uuid;
begin
  for v_user_id in
    select id from public.professionals
    where scheduled_deletion_at is not null
      and scheduled_deletion_at <= now()
  loop
    -- Audit log antes de borrar (sobrevive al cascade: professional_id NULL).
    insert into public.audit_log (professional_id, action, entity_type, entity_id, metadata, created_at)
    values (null, 'hard_delete_executed', 'professional', v_user_id,
            jsonb_build_object('reason', 'scheduled_deletion', 'professional_id', v_user_id), now());

    -- Borrar el auth.users — el cascade limpia professionals + todo lo asociado.
    delete from auth.users where id = v_user_id;
    v_count := v_count + 1;
  end loop;

  return query select v_count, now();
end;
$$;

revoke all on function public.execute_pending_account_deletions() from public, anon, authenticated;
-- Solo service_role puede ejecutar (el cron lo invoca con SUPABASE_SECRET_KEY).

-- -------------------------------------------------------------
-- RPC SECURITY DEFINER para cancelar la eliminación vía token del email.
-- La página /account/cancel-deletion es pública (sin sesión), por lo que las
-- policies RLS de professionals no aplican: necesitamos un definer acotado al
-- token. Devuelve true si encontró y limpió una eliminación pendiente.
-- -------------------------------------------------------------
create or replace function public.cancel_account_deletion(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_token is null or length(p_token) = 0 then
    return false;
  end if;

  update public.professionals
     set scheduled_deletion_at = null,
         deletion_requested_at = null,
         deletion_cancel_token = null
   where deletion_cancel_token = p_token
     and scheduled_deletion_at is not null
  returning id into v_id;

  if v_id is null then
    return false;
  end if;

  insert into public.audit_log (professional_id, action, entity_type, entity_id, metadata, created_at)
  values (v_id, 'deletion_cancelled', 'professional', v_id,
          jsonb_build_object('via', 'email_token'), now());

  return true;
end;
$$;

revoke all on function public.cancel_account_deletion(text) from public;
grant execute on function public.cancel_account_deletion(text) to anon, authenticated;
