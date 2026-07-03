-- ============================================
-- 0038 — Audit log de acciones sensibles
--
-- Registra acciones como archivar/eliminar paciente, cambiar plan, cambiar
-- precio. before/after guardan snapshots jsonb opcionales.
-- ============================================

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals(id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_professional_idx
  on public.audit_log (professional_id, created_at desc);
create index if not exists audit_log_entity_idx
  on public.audit_log (entity_type, entity_id);

alter table public.audit_log enable row level security;

-- El profesional solo ve / escribe sus propias entradas.
drop policy if exists "audit_log_by_professional" on public.audit_log;
create policy "audit_log_by_professional"
  on public.audit_log
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());
