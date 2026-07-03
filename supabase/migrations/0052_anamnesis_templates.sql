-- ════════════════════════════════════════════════════════════════════
-- 0052 · Plantillas personalizables de anamnesis
-- Cada nutri puede definir sus propias secciones/preguntas de anamnesis,
-- por tipo (primera consulta · seguimiento · custom). Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.anamnesis_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  name text not null,
  kind text check (kind in ('first_visit', 'followup', 'custom')),
  sections jsonb not null default '[]'::jsonb,
  is_default boolean default false,
  created_at timestamptz not null default now()
);

alter table public.anamnesis_templates enable row level security;

drop policy if exists "anamnesis_templates: professional" on public.anamnesis_templates;
create policy "anamnesis_templates: professional"
  on public.anamnesis_templates for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create index if not exists idx_anamnesis_templates_professional
  on public.anamnesis_templates(professional_id, kind);
