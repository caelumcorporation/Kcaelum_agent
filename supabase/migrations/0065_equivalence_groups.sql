-- ════════════════════════════════════════════════════════════════════
-- 0065 · Sub-categorías custom de equivalencias del nutri
-- equivalence_groups: grupos de intercambio con nombre propio que el nutri
-- arma (ej. "proteína desayuno", "carbos almuerzo"). Cada grupo tiene su
-- lista de alimentos equivalentes y un donut de macros derivado.
-- equivalence_group_items: alimentos del grupo con su gramaje/medida.
-- Aditiva e idempotente.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.equivalence_groups (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name            text not null,
  meal_type       text check (meal_type in
                    ('desayuno','almuerzo','cena','merienda')),
  display_order   int not null default 0,
  created_at      timestamptz not null default now()
);

comment on table public.equivalence_groups is
  'Grupos de equivalencia custom del nutri (nombre propio + comida opcional).';

create index if not exists idx_equivalence_groups_professional
  on public.equivalence_groups (professional_id, display_order);

create table if not exists public.equivalence_group_items (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.equivalence_groups(id) on delete cascade,
  food_id       uuid references public.foods(id) on delete set null,
  amount_grams  numeric(6,2),
  amount_units  numeric(4,2),
  unit_label    text,                    -- 'gramos','tajadas','unidades medianas'
  display_order int not null default 0
);

comment on table public.equivalence_group_items is
  'Alimento equivalente dentro de un grupo, con su gramaje o medida casera.';

create index if not exists idx_equivalence_group_items_group
  on public.equivalence_group_items (group_id, display_order);

-- ---------- RLS ----------
alter table public.equivalence_groups enable row level security;

drop policy if exists "equivalence_groups_by_professional"
  on public.equivalence_groups;
create policy "equivalence_groups_by_professional"
  on public.equivalence_groups for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

alter table public.equivalence_group_items enable row level security;

-- El item pertenece al nutri dueño del grupo. Comprobamos por subconsulta
-- contra equivalence_groups.
drop policy if exists "equivalence_group_items_by_professional"
  on public.equivalence_group_items;
create policy "equivalence_group_items_by_professional"
  on public.equivalence_group_items for all
  using (
    group_id in (
      select id from public.equivalence_groups where professional_id = auth.uid()
    )
  )
  with check (
    group_id in (
      select id from public.equivalence_groups where professional_id = auth.uid()
    )
  );
