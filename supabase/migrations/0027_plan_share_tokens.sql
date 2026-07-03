-- ============================================
-- 0027 — Tokens para HTML compartible del plan
--
-- plan_share_tokens: enlaces públicos (sin auth) para que el paciente vea su
-- plan en /plan/<token> y marque comidas cumplidas. Token aleatorio de 32 hex.
--
-- La ruta pública valida el token con la RPC get_plan_by_share_token (SECURITY
-- DEFINER) para no exponer toda la tabla. La generación usa
-- generate_plan_share_token, que verifica propiedad del plan.
--
-- Aditiva e idempotente.
-- ============================================

create table if not exists public.plan_share_tokens (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null
    references public.meal_plans(id) on delete cascade,
  token text unique not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

create unique index if not exists plan_share_tokens_token_idx
  on public.plan_share_tokens (token);
create index if not exists plan_share_tokens_meal_plan_idx
  on public.plan_share_tokens (meal_plan_id);

alter table public.plan_share_tokens enable row level security;

-- El profesional dueño del plan gestiona sus tokens (listar/revocar).
drop policy if exists "plan_share_tokens_by_professional" on public.plan_share_tokens;
create policy "plan_share_tokens_by_professional" on public.plan_share_tokens
  for all using (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = plan_share_tokens.meal_plan_id
        and mp.professional_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = plan_share_tokens.meal_plan_id
        and mp.professional_id = auth.uid()
    )
  );

-- ── Generar token (verifica propiedad) ──────────────────────────────
create or replace function public.generate_plan_share_token(p_meal_plan_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  -- Solo el dueño del plan puede generar un token.
  if not exists (
    select 1 from public.meal_plans mp
    where mp.id = p_meal_plan_id
      and mp.professional_id = auth.uid()
  ) then
    raise exception 'no autorizado para compartir este plan';
  end if;

  v_token := encode(gen_random_bytes(16), 'hex');

  insert into public.plan_share_tokens (meal_plan_id, token)
  values (p_meal_plan_id, v_token);

  return v_token;
end;
$$;

comment on function public.generate_plan_share_token(uuid) is
  'Genera y guarda un token de 32 hex para compartir un plan. Verifica propiedad.';

-- ── Resolver el meal_plan_id de un token válido (público) ────────────
-- Devuelve el meal_plan_id si el token existe, no está revocado y no expiró;
-- NULL en caso contrario. SECURITY DEFINER para que la ruta pública la use sin
-- exponer la tabla completa.
create or replace function public.resolve_plan_share_token(p_token text)
returns uuid
language sql
security definer
set search_path = public
as $$
  select meal_plan_id
  from public.plan_share_tokens
  where token = p_token
    and revoked_at is null
    and (expires_at is null or expires_at > now())
  limit 1;
$$;

comment on function public.resolve_plan_share_token(text) is
  'Devuelve el meal_plan_id de un token de compartir activo, o NULL.';

-- ── meal_logs: soporte para "marcar comida cumplida" desde el link ──
alter table public.meal_logs
  add column if not exists meal_id uuid
    references public.meals(id) on delete set null,
  add column if not exists completed_at timestamptz;

comment on column public.meal_logs.meal_id is
  'Comida del plan marcada como cumplida (via HTML compartible).';
comment on column public.meal_logs.completed_at is
  'Momento en que el paciente marco la comida como cumplida.';

-- ── Registrar comida cumplida desde el link público (sin auth) ──────
-- Valida el token (activo) y registra el cumplimiento en meal_logs. SECURITY
-- DEFINER: la ruta pública no tiene sesión, pero el token actua como
-- credencial de acceso al plan.
create or replace function public.mark_meal_completed_via_token(
  p_token text,
  p_meal_id uuid,
  p_completed_at timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meal_plan_id uuid;
  v_patient_id uuid;
  v_log_id uuid;
begin
  v_meal_plan_id := public.resolve_plan_share_token(p_token);
  if v_meal_plan_id is null then
    raise exception 'token invalido';
  end if;

  -- La comida debe pertenecer al plan del token.
  if not exists (
    select 1 from public.meals m
    where m.id = p_meal_id and m.meal_plan_id = v_meal_plan_id
  ) then
    raise exception 'la comida no pertenece a este plan';
  end if;

  select patient_id into v_patient_id
  from public.meal_plans where id = v_meal_plan_id;

  insert into public.meal_logs (
    patient_id, meal_plan_id, meal_id, meal_type, source, logged_at, completed_at
  )
  select
    v_patient_id, v_meal_plan_id, p_meal_id, m.meal_type,
    'patient_via_link', coalesce(p_completed_at, now()),
    coalesce(p_completed_at, now())
  from public.meals m
  where m.id = p_meal_id
  returning id into v_log_id;

  return v_log_id;
end;
$$;

comment on function public.mark_meal_completed_via_token(text, uuid, timestamptz) is
  'Registra una comida como cumplida desde el HTML compartible. Valida el token.';
