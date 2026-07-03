-- ============================================
-- 0042 — Consentimiento informado del paciente
--
-- Se registra cuando el paciente acepta el consentimiento en el primer paso
-- del onboarding (texto legal + checkbox). Guardamos cuándo, qué versión del
-- texto y desde qué IP.
-- ============================================

alter table public.patients
  add column if not exists consent_accepted_at timestamptz,
  add column if not exists consent_text_version text,
  add column if not exists consent_ip text;

-- El onboarding es público (sin auth, usa access_token). Esta RPC permite
-- registrar el consentimiento del paciente por token, sin abrir la tabla
-- patients a anon. Solo escribe si aún no había consentimiento.
drop function if exists public.accept_patient_consent(text, text, text);
create function public.accept_patient_consent(
  p_token text,
  p_version text,
  p_ip text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient uuid;
begin
  select patient_id into v_patient
  from public.onboarding_responses
  where access_token = p_token and status <> 'expired'
  limit 1;

  if v_patient is null then
    raise exception 'token invalido o expirado';
  end if;

  update public.patients set
    consent_accepted_at = coalesce(consent_accepted_at, now()),
    consent_text_version = coalesce(consent_text_version, p_version),
    consent_ip = coalesce(consent_ip, p_ip)
  where id = v_patient;
end;
$$;

grant execute on function public.accept_patient_consent(text, text, text)
  to anon, authenticated;
