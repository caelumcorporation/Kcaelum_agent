-- ============================================
-- 0036 — Log de mensajes WhatsApp salientes (modo copy)
--
-- Registra cada mensaje que el nutri copia / abre vía wa.me. No es la Cloud
-- API de Meta; es trazabilidad del modo copy.
-- ============================================

create table if not exists public.whatsapp_outbound_log (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  template_kind text,
  message_body text,
  sent_via text check (sent_via in ('copy', 'wa_url', 'api')),
  sent_at timestamptz not null default now()
);

create index if not exists whatsapp_outbound_log_professional_idx
  on public.whatsapp_outbound_log (professional_id, sent_at desc);
create index if not exists whatsapp_outbound_log_patient_idx
  on public.whatsapp_outbound_log (patient_id, sent_at desc);

alter table public.whatsapp_outbound_log enable row level security;

drop policy if exists "whatsapp_outbound_log_by_professional"
  on public.whatsapp_outbound_log;
create policy "whatsapp_outbound_log_by_professional"
  on public.whatsapp_outbound_log
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());
