-- ============================================
-- 0011 — Bandeja de alertas: campo seen_at en agent_actions
--
-- Marca cuando el nutricionista vio una alerta (tipica del Daily Coach:
-- alert_clinical, alert_tca, alert_suplemento_prohibido,
-- alert_plan_change_request). NULL = no vista todavia. Permite contar
-- pendientes y filtrar el inbox.
--
-- Aditiva, idempotente.
-- ============================================

alter table public.agent_actions
  add column if not exists seen_at timestamptz;

create index if not exists idx_agent_actions_unseen
  on public.agent_actions (professional_id, created_at desc)
  where seen_at is null;

comment on column public.agent_actions.seen_at is
  'Timestamp en que el nutricionista marco la alerta como vista. NULL = pendiente.';
