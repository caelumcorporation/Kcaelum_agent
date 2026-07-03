-- ============================================
-- 0023 — Recetas avanzadas
--
-- Recetas reutilizables del nutricionista, con ingredientes (atados al
-- catalogo de foods o custom) y pasos de preparacion. Mismo modelo de
-- visibilidad + crowdsourcing que public.foods (0021):
--   - visibility: private / community / kcaelum_verified / kcaelum_official
--   - scan_count + verified_by para reuso comunitario y verificacion.
--
-- Aditiva e idempotente. RLS obligatorio en las 3 tablas.
-- ============================================

-- ── Recetas ──────────────────────────────────────────────────────────
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  name text not null,
  -- 'entrada','plato_principal','postre','snack','batido','ensalada','sopa','otro'
  category text not null,
  -- 'facil','medio','dificil'
  difficulty text not null default 'medio',
  prep_time_min int,
  image_url text,
  description text,
  servings int not null default 1,
  -- mismo dominio que foods.visibility
  visibility text not null default 'private',
  scan_count int not null default 0,
  verified_by_professional_id uuid
    references public.professionals(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'recipes_category_valid'
  ) then
    alter table public.recipes add constraint recipes_category_valid
      check (category in (
        'entrada','plato_principal','postre','snack','batido',
        'ensalada','sopa','otro'
      ));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'recipes_difficulty_valid'
  ) then
    alter table public.recipes add constraint recipes_difficulty_valid
      check (difficulty in ('facil','medio','dificil'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'recipes_visibility_valid'
  ) then
    alter table public.recipes add constraint recipes_visibility_valid
      check (visibility in (
        'private','community','kcaelum_verified','kcaelum_official'
      ));
  end if;
end $$;

create index if not exists recipes_professional_idx
  on public.recipes (professional_id);
create index if not exists recipes_visibility_idx
  on public.recipes (visibility);
create index if not exists recipes_category_idx
  on public.recipes (category);

-- ── Ingredientes ─────────────────────────────────────────────────────
create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null
    references public.recipes(id) on delete cascade,
  -- atado al catalogo, o null si es un ingrediente custom (custom_name)
  food_id uuid references public.foods(id) on delete set null,
  custom_name text,
  quantity_g numeric(8,2) not null,
  household_measure text,
  order_index int not null default 0
);

create index if not exists recipe_ingredients_recipe_idx
  on public.recipe_ingredients (recipe_id, order_index);

-- ── Pasos ────────────────────────────────────────────────────────────
create table if not exists public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null
    references public.recipes(id) on delete cascade,
  step_number int not null,
  instruction text not null
);

create index if not exists recipe_steps_recipe_idx
  on public.recipe_steps (recipe_id, step_number);

-- ============================================
-- RLS
-- ============================================
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;

-- Recetas: visibles si son propias o compartidas con la comunidad.
drop policy if exists "recipes_select_own_or_community" on public.recipes;
create policy "recipes_select_own_or_community" on public.recipes
  for select using (
    professional_id = auth.uid()
    or visibility in ('community','kcaelum_verified','kcaelum_official')
  );

-- Solo el dueño inserta/modifica/borra.
drop policy if exists "recipes_modify_own" on public.recipes;
create policy "recipes_modify_own" on public.recipes
  for all using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Ingredientes/pasos: encadenan por recipe_id -> recipe.professional_id.
-- Lectura: si puedes ver la receta (propia o comunidad).
drop policy if exists "recipe_ingredients_select" on public.recipe_ingredients;
create policy "recipe_ingredients_select" on public.recipe_ingredients
  for select using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and (
          r.professional_id = auth.uid()
          or r.visibility in ('community','kcaelum_verified','kcaelum_official')
        )
    )
  );

drop policy if exists "recipe_ingredients_modify_own" on public.recipe_ingredients;
create policy "recipe_ingredients_modify_own" on public.recipe_ingredients
  for all using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.professional_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.professional_id = auth.uid()
    )
  );

drop policy if exists "recipe_steps_select" on public.recipe_steps;
create policy "recipe_steps_select" on public.recipe_steps
  for select using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_steps.recipe_id
        and (
          r.professional_id = auth.uid()
          or r.visibility in ('community','kcaelum_verified','kcaelum_official')
        )
    )
  );

drop policy if exists "recipe_steps_modify_own" on public.recipe_steps;
create policy "recipe_steps_modify_own" on public.recipe_steps
  for all using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.professional_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_steps.recipe_id
        and r.professional_id = auth.uid()
    )
  );

-- Comments
comment on table public.recipes is
  'Recetas del nutricionista con visibilidad y verificacion comunitaria.';
comment on table public.recipe_ingredients is
  'Ingredientes de una receta (atados a foods o custom_name).';
comment on table public.recipe_steps is
  'Pasos de preparacion ordenados de una receta.';
