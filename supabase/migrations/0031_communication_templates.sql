-- ============================================
-- 0031 — Plantillas de mensajes de WhatsApp por profesional
--
-- whatsapp_templates: mensajes reutilizables (bienvenida, recordatorio, link de
-- onboarding, entrega de plan, seguimiento, custom) con placeholders tipo
-- {{nombre}}, {{link}}, {{fecha}}. RLS por professional_id.
--
-- Siembra 5 plantillas default por profesional via trigger after insert +
-- backfill. Castellano neutro.
--
-- Aditiva e idempotente.
-- ============================================

create table if not exists public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  kind text check (kind in (
    'welcome','reminder','onboarding_link','plan_delivery','followup','custom'
  )),
  name text,
  body text not null,
  is_default boolean default false,
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_templates_prof_idx
  on public.whatsapp_templates (professional_id, kind);

alter table public.whatsapp_templates enable row level security;

drop policy if exists "whatsapp_templates_by_professional"
  on public.whatsapp_templates;
create policy "whatsapp_templates_by_professional"
  on public.whatsapp_templates
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.whatsapp_templates is
  'Plantillas de mensajes de WhatsApp por profesional, con placeholders {{nombre}}, {{link}}, {{fecha}}.';

-- ── Siembra de plantillas default por profesional ───────────────────
-- Idempotente: solo inserta el kind que falte para el profesional.
create or replace function public.seed_default_whatsapp_templates(p_professional_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.whatsapp_templates
    where professional_id = p_professional_id and kind = 'welcome'
  ) then
    insert into public.whatsapp_templates (professional_id, kind, name, body, is_default)
    values (
      p_professional_id, 'welcome', 'Bienvenida',
      'Hola {{nombre}}, te doy la bienvenida. Sera un gusto acompanarte en tu proceso. Cualquier duda, escribeme por aqui.',
      true
    );
  end if;

  if not exists (
    select 1 from public.whatsapp_templates
    where professional_id = p_professional_id and kind = 'reminder'
  ) then
    insert into public.whatsapp_templates (professional_id, kind, name, body, is_default)
    values (
      p_professional_id, 'reminder', 'Recordatorio de cita',
      'Hola {{nombre}}, te recuerdo tu cita del {{fecha}}. Confirmame por favor que podras asistir. Gracias.',
      true
    );
  end if;

  if not exists (
    select 1 from public.whatsapp_templates
    where professional_id = p_professional_id and kind = 'onboarding_link'
  ) then
    insert into public.whatsapp_templates (professional_id, kind, name, body, is_default)
    values (
      p_professional_id, 'onboarding_link', 'Link de cuestionario',
      'Hola {{nombre}}, antes de tu consulta necesito que completes este breve cuestionario: {{link}}. Te toma unos minutos y me ayuda a preparar tu plan.',
      true
    );
  end if;

  if not exists (
    select 1 from public.whatsapp_templates
    where professional_id = p_professional_id and kind = 'plan_delivery'
  ) then
    insert into public.whatsapp_templates (professional_id, kind, name, body, is_default)
    values (
      p_professional_id, 'plan_delivery', 'Entrega de plan',
      'Hola {{nombre}}, ya esta listo tu plan alimenticio. Puedes verlo aqui: {{link}}. Revisalo con calma y me cuentas cualquier duda.',
      true
    );
  end if;

  if not exists (
    select 1 from public.whatsapp_templates
    where professional_id = p_professional_id and kind = 'followup'
  ) then
    insert into public.whatsapp_templates (professional_id, kind, name, body, is_default)
    values (
      p_professional_id, 'followup', 'Seguimiento',
      'Hola {{nombre}}, como vas con tu plan? Me gustaria saber como te has sentido. Cuando quieras agendamos tu control.',
      true
    );
  end if;
end;
$$;

comment on function public.seed_default_whatsapp_templates(uuid) is
  'Siembra (idempotente) las 5 plantillas default de WhatsApp para un profesional.';

-- ── Trigger: sembrar plantillas al crear un profesional ─────────────
create or replace function public.handle_new_professional_whatsapp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_default_whatsapp_templates(new.id);
  return new;
end;
$$;

drop trigger if exists on_professional_seed_whatsapp on public.professionals;
create trigger on_professional_seed_whatsapp
  after insert on public.professionals
  for each row execute function public.handle_new_professional_whatsapp();

-- ── Backfill: profesionales existentes ──────────────────────────────
do $$
declare
  v_id uuid;
begin
  for v_id in select id from public.professionals loop
    perform public.seed_default_whatsapp_templates(v_id);
  end loop;
end $$;
