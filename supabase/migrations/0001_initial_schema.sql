-- ============================================================
-- ESQUEMA DE BASE DE DATOS COMPLETO
-- Plataforma SaaS para nutricionistas (estilo Almendra mejorado)
-- ============================================================
-- Ejecutar en: Supabase → SQL Editor
-- En orden: primero este archivo entero, luego rls_policies.sql
-- ============================================================

-- Extensiones
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================
-- 1. PROFESIONALES (extiende auth.users)
-- ============================================
create table public.professionals (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  specialty text not null default 'nutricionista',
  -- 'nutricionista', 'entrenador', 'nutricionista_deportivo', 'ambos'
  phone text,
  whatsapp_number text, -- número con código país, formato E.164
  avatar_url text,
  bio text,
  country text default 'PE',
  city text,
  professional_license text, -- CNP, CMP, etc.
  public_slug text unique, -- para /n/[slug] de reservas públicas
  subscription_status text default 'trial',
  -- 'trial', 'active', 'past_due', 'canceled'
  subscription_plan text default 'starter',
  -- 'free', 'starter', 'pro', 'premium', 'teams'
  trial_ends_at timestamptz default (now() + interval '14 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_professionals_subscription on public.professionals(subscription_status);
create index idx_professionals_slug on public.professionals(public_slug);

-- ============================================
-- 2. PACIENTES
-- ============================================
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  whatsapp_number text, -- E.164
  birth_date date,
  gender text,
  initial_weight_kg numeric(5,2),
  height_cm numeric(5,2),
  goal text, -- 'lose_weight', 'gain_muscle', 'maintain', 'health', 'sports'
  target_weight_kg numeric(5,2),
  allergies text,
  medical_conditions text,
  medications text,
  food_preferences text, -- alimentos que le gustan
  food_dislikes text, -- alimentos que no le gustan
  auth_user_id uuid references auth.users(id) on delete set null, -- si accede a la app
  referral_source text, -- 'instagram', 'recommendation', 'web', etc.
  notes text,
  active boolean default true,
  last_activity_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_patients_professional on public.patients(professional_id, active);
create index idx_patients_auth_user on public.patients(auth_user_id);
create index idx_patients_last_activity on public.patients(professional_id, last_activity_at desc);

-- ============================================
-- 3. ETIQUETAS DE PACIENTES
-- ============================================
create table public.patient_tags (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  tag text not null,
  created_at timestamptz default now()
);

create unique index uq_patient_tag on public.patient_tags(patient_id, tag);
create index idx_patient_tags_patient on public.patient_tags(patient_id);

-- ============================================
-- 4. MEDICIONES
-- ============================================
create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  measured_at date not null default current_date,
  weight_kg numeric(5,2),
  body_fat_percent numeric(4,2),
  muscle_mass_kg numeric(5,2),
  waist_cm numeric(5,2),
  hip_cm numeric(5,2),
  arm_cm numeric(5,2),
  notes text,
  photo_url text, -- foto de progreso (opcional)
  source text default 'professional', -- 'professional', 'patient' (app), 'daily_coach' (integración externa)
  created_at timestamptz default now()
);

create index idx_measurements_patient on public.measurements(patient_id, measured_at desc);

-- ============================================
-- 5. CATÁLOGO DE ALIMENTOS (público + personalizado)
-- ============================================
create table public.foods (
  id uuid primary key default gen_random_uuid(),
  -- Si professional_id es NULL, es alimento público del catálogo curado
  professional_id uuid references public.professionals(id) on delete cascade,
  name text not null,
  scientific_name text,
  category text not null,
  -- 'frutas', 'verduras', 'tuberculos_andinos', 'cereales', 'cereales_andinos',
  -- 'legumbres', 'carnes', 'pescados', 'lacteos', 'huevos', 'bebidas', 'grasas',
  -- 'azucares', 'comidas_preparadas', 'snacks', 'otros'
  region text default 'PE',
  is_typical_peruvian boolean default false,
  calories_per_100g numeric(6,2) not null,
  protein_g numeric(5,2) default 0,
  carbs_g numeric(5,2) default 0,
  fat_g numeric(5,2) default 0,
  fiber_g numeric(5,2) default 0,
  sugar_g numeric(5,2) default 0,
  sodium_mg numeric(7,2) default 0,
  notes text,
  created_at timestamptz default now()
);

create index idx_foods_name on public.foods(name);
create index idx_foods_category on public.foods(category);
create index idx_foods_public on public.foods(professional_id) where professional_id is null;
create index idx_foods_peruvian on public.foods(is_typical_peruvian) where is_typical_peruvian = true;

-- ============================================
-- 6. MEDIDAS CASERAS
-- ============================================
create table public.household_measures (
  id uuid primary key default gen_random_uuid(),
  food_id uuid not null references public.foods(id) on delete cascade,
  unit text not null, -- 'cucharada', 'taza', 'unidad mediana', 'pizca', 'rebanada'
  grams numeric(7,2) not null,
  created_at timestamptz default now()
);

create index idx_household_measures_food on public.household_measures(food_id);

-- ============================================
-- 7. PLANES DE ALIMENTACIÓN
-- ============================================
create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  title text not null,
  description text,
  total_calories integer,
  target_protein_g integer,
  target_carbs_g integer,
  target_fat_g integer,
  format text default 'flexible', -- 'flexible' o 'strict'
  start_date date not null,
  end_date date,
  active boolean default true,
  generated_by_ai boolean default false, -- ¿lo generó el Plan Generator Agent?
  ai_prompt text, -- el prompt que dio el profesional
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_meal_plans_patient on public.meal_plans(patient_id, active);
create index idx_meal_plans_professional on public.meal_plans(professional_id);

-- ============================================
-- 8. COMIDAS
-- ============================================
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans(id) on delete cascade,
  meal_type text not null,
  -- 'breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'evening_snack'
  name text not null,
  description text,
  calories integer,
  protein_g numeric(5,2),
  carbs_g numeric(5,2),
  fat_g numeric(5,2),
  order_index integer not null default 0,
  created_at timestamptz default now()
);

create index idx_meals_plan on public.meals(meal_plan_id, order_index);

-- ============================================
-- 9. ITEMS DE COMIDA (alimentos específicos dentro de una comida)
-- ============================================
create table public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references public.meals(id) on delete cascade,
  food_id uuid references public.foods(id) on delete restrict,
  custom_name text, -- si no se ata a un food del catálogo
  quantity_g numeric(7,2) not null,
  household_measure text, -- "2 cucharadas", "1 taza"
  order_index integer not null default 0
);

create index idx_meal_items_meal on public.meal_items(meal_id, order_index);

-- ============================================
-- 10. PLANTILLAS DE PLANES (reutilizables)
-- ============================================
create table public.plan_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  title text not null,
  total_calories integer,
  format text default 'flexible',
  meals_json jsonb not null, -- estructura tipo de comidas
  times_used integer default 0,
  created_at timestamptz default now()
);

create index idx_plan_templates_professional on public.plan_templates(professional_id);

-- ============================================
-- 11. CITAS
-- ============================================
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete cascade,
  -- patient_id puede ser NULL si la reserva fue pública y el paciente aún no fue creado
  guest_name text,
  guest_email text,
  guest_phone text,
  scheduled_at timestamptz not null,
  duration_minutes integer default 30,
  status text default 'scheduled',
  -- 'scheduled', 'confirmed', 'completed', 'canceled', 'no_show'
  type text default 'consultation',
  -- 'first_visit', 'consultation', 'follow_up', 'check_in'
  modality text default 'in_person', -- 'in_person', 'online'
  meeting_url text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_appointments_professional_date on public.appointments(professional_id, scheduled_at);
create index idx_appointments_patient on public.appointments(patient_id, scheduled_at desc);

-- ============================================
-- 12. PACKS DE VENTA (lo que el profesional vende)
-- ============================================
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null, -- "Pack 1 mes", "Pack 3 meses", "Consulta única"
  description text,
  price_pen numeric(10,2),
  price_usd numeric(10,2),
  currency text default 'PEN',
  duration_days integer,
  num_consultations integer,
  num_plans integer,
  active boolean default true,
  created_at timestamptz default now()
);

create index idx_packages_professional on public.packages(professional_id, active);

-- ============================================
-- 13. COMPRAS DE PACKS POR PACIENTES
-- ============================================
create table public.package_purchases (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  package_id uuid references public.packages(id) on delete restrict,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  amount numeric(10,2) not null,
  currency text default 'PEN',
  payment_method text, -- 'yape', 'plin', 'culqi_card', 'stripe', 'cash', 'transfer'
  payment_status text default 'pending', -- 'pending', 'paid', 'refunded', 'failed'
  payment_provider_id text, -- ID de la transacción en Culqi/Stripe
  paid_at timestamptz,
  starts_at date,
  ends_at date,
  created_at timestamptz default now()
);

create index idx_package_purchases_patient on public.package_purchases(patient_id);
create index idx_package_purchases_professional on public.package_purchases(professional_id, paid_at desc);

-- ============================================
-- 14. SUSCRIPCIÓN DEL PROFESIONAL (a NOSOTROS)
-- ============================================
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  plan text not null, -- 'free', 'starter', 'pro', 'premium', 'teams'
  status text not null, -- 'trialing', 'active', 'past_due', 'canceled'
  stripe_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_subscriptions_professional on public.subscriptions(professional_id);

-- ============================================
-- 15. CONVERSACIONES CON AGENTES IA
-- ============================================
create table public.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete cascade,
  agent_type text not null,
  -- Agentes propios: 'onboarding', 'plan_generator', 'progress_analyst', 'recipe_assistant'
  -- Integración externa: 'daily_coach_external' (servicio aparte que escribe vía webhook)
  channel text not null, -- 'web', 'whatsapp', 'mobile_app'
  status text default 'active', -- 'active', 'completed', 'archived'
  title text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_agent_conv_patient on public.agent_conversations(patient_id, created_at desc);
create index idx_agent_conv_professional on public.agent_conversations(professional_id, created_at desc);

-- ============================================
-- 16. MENSAJES DE LAS CONVERSACIONES
-- ============================================
create table public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.agent_conversations(id) on delete cascade,
  role text not null, -- 'user', 'assistant', 'system', 'tool'
  content text not null,
  tool_calls jsonb,
  tokens_used integer,
  model_used text, -- 'claude-sonnet-4-6', 'claude-haiku-4-5'
  created_at timestamptz default now()
);

create index idx_agent_messages_conversation on public.agent_messages(conversation_id, created_at);

-- ============================================
-- 17. ACCIONES DE AGENTES (sugerencias y acciones tomadas)
-- ============================================
create table public.agent_actions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.agent_conversations(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete cascade,
  professional_id uuid references public.professionals(id) on delete cascade,
  agent_type text not null,
  action_type text not null,
  -- 'plan_generated', 'measurement_recorded', 'meal_logged', 'alert_raised', 'recipe_suggested'
  payload jsonb not null,
  reviewed_by_professional boolean default false,
  approved boolean,
  created_at timestamptz default now()
);

create index idx_agent_actions_patient on public.agent_actions(patient_id, created_at desc);
create index idx_agent_actions_professional on public.agent_actions(professional_id, reviewed_by_professional);

-- ============================================
-- 18. MENSAJES DE WHATSAPP (registro de todo lo enviado/recibido)
-- ============================================
create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  conversation_id uuid references public.agent_conversations(id) on delete set null,
  direction text not null, -- 'inbound', 'outbound'
  from_number text not null,
  to_number text not null,
  message_type text not null, -- 'text', 'image', 'document', 'audio', 'template'
  content text,
  media_url text,
  template_name text,
  whatsapp_message_id text unique, -- ID de Meta
  status text, -- 'sent', 'delivered', 'read', 'failed'
  created_at timestamptz default now()
);

create index idx_whatsapp_patient on public.whatsapp_messages(patient_id, created_at desc);
create index idx_whatsapp_professional on public.whatsapp_messages(professional_id, created_at desc);

-- ============================================
-- 19. REGISTRO DE COMIDAS DEL PACIENTE (lo que reporta haber comido)
-- ============================================
create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  meal_plan_id uuid references public.meal_plans(id) on delete set null,
  meal_type text not null,
  description text,
  photo_url text,
  logged_at timestamptz not null default now(),
  source text default 'whatsapp', -- 'whatsapp', 'app', 'web', 'daily_coach'
  followed_plan boolean,
  notes text,
  created_at timestamptz default now()
);

create index idx_meal_logs_patient on public.meal_logs(patient_id, logged_at desc);

-- ============================================
-- TRIGGERS PARA updated_at
-- ============================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_professionals_updated_at before update on public.professionals
  for each row execute function public.set_updated_at();
create trigger trg_patients_updated_at before update on public.patients
  for each row execute function public.set_updated_at();
create trigger trg_meal_plans_updated_at before update on public.meal_plans
  for each row execute function public.set_updated_at();
create trigger trg_appointments_updated_at before update on public.appointments
  for each row execute function public.set_updated_at();
create trigger trg_subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();
create trigger trg_agent_conv_updated_at before update on public.agent_conversations
  for each row execute function public.set_updated_at();

-- ============================================
-- TRIGGER: crear perfil de profesional al registrarse
-- ============================================
create or replace function public.handle_new_professional()
returns trigger as $$
begin
  insert into public.professionals (id, full_name, specialty)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Profesional'),
    coalesce(new.raw_user_meta_data->>'specialty', 'nutricionista')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created_professional
  after insert on auth.users
  for each row
  when (new.raw_user_meta_data->>'user_type' = 'professional')
  execute function public.handle_new_professional();

-- ============================================
-- TRIGGER: actualizar last_activity_at del paciente
-- ============================================
create or replace function public.update_patient_last_activity()
returns trigger as $$
begin
  update public.patients
  set last_activity_at = now()
  where id = new.patient_id;
  return new;
end;
$$ language plpgsql;

create trigger trg_measurement_activity after insert on public.measurements
  for each row execute function public.update_patient_last_activity();
create trigger trg_appointment_activity after insert on public.appointments
  for each row execute function public.update_patient_last_activity();
create trigger trg_meal_log_activity after insert on public.meal_logs
  for each row execute function public.update_patient_last_activity();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table public.professionals enable row level security;
alter table public.patients enable row level security;
alter table public.patient_tags enable row level security;
alter table public.measurements enable row level security;
alter table public.foods enable row level security;
alter table public.household_measures enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meals enable row level security;
alter table public.meal_items enable row level security;
alter table public.plan_templates enable row level security;
alter table public.appointments enable row level security;
alter table public.packages enable row level security;
alter table public.package_purchases enable row level security;
alter table public.subscriptions enable row level security;
alter table public.agent_conversations enable row level security;
alter table public.agent_messages enable row level security;
alter table public.agent_actions enable row level security;
alter table public.whatsapp_messages enable row level security;
alter table public.meal_logs enable row level security;

-- PROFESIONALES: solo se ven a sí mismos
create policy "professionals_select_own" on public.professionals
  for select using (auth.uid() = id);
create policy "professionals_update_own" on public.professionals
  for update using (auth.uid() = id);
create policy "professionals_insert_own" on public.professionals
  for insert with check (auth.uid() = id);

-- PACIENTES: profesional ve los suyos; paciente ve solo el suyo
create policy "patients_by_professional" on public.patients
  for all using (auth.uid() = professional_id);
create policy "patients_select_by_self" on public.patients
  for select using (auth.uid() = auth_user_id);

-- ETIQUETAS DE PACIENTES
create policy "patient_tags_by_professional" on public.patient_tags
  for all using (
    exists (select 1 from public.patients where patients.id = patient_tags.patient_id and patients.professional_id = auth.uid())
  );

-- MEDICIONES
create policy "measurements_by_professional" on public.measurements
  for all using (
    exists (select 1 from public.patients where patients.id = measurements.patient_id and patients.professional_id = auth.uid())
  );
create policy "measurements_select_by_patient" on public.measurements
  for select using (
    exists (select 1 from public.patients where patients.id = measurements.patient_id and patients.auth_user_id = auth.uid())
  );
create policy "measurements_insert_by_patient" on public.measurements
  for insert with check (
    exists (select 1 from public.patients where patients.id = measurements.patient_id and patients.auth_user_id = auth.uid())
    and source = 'patient'
  );

-- ALIMENTOS: el catálogo público lo lee todo el mundo logueado; los propios solo su dueño
create policy "foods_select_public_or_own" on public.foods
  for select using (professional_id is null or professional_id = auth.uid());
create policy "foods_modify_own" on public.foods
  for all using (auth.uid() = professional_id);

-- MEDIDAS CASERAS
create policy "household_measures_select_all" on public.household_measures
  for select using (true);
create policy "household_measures_modify_own_food" on public.household_measures
  for all using (
    exists (select 1 from public.foods where foods.id = household_measures.food_id and foods.professional_id = auth.uid())
  );

-- PLANES
create policy "meal_plans_by_professional" on public.meal_plans
  for all using (auth.uid() = professional_id);
create policy "meal_plans_select_by_patient" on public.meal_plans
  for select using (
    exists (select 1 from public.patients where patients.id = meal_plans.patient_id and patients.auth_user_id = auth.uid())
  );

-- COMIDAS
create policy "meals_by_professional" on public.meals
  for all using (
    exists (select 1 from public.meal_plans where meal_plans.id = meals.meal_plan_id and meal_plans.professional_id = auth.uid())
  );
create policy "meals_select_by_patient" on public.meals
  for select using (
    exists (
      select 1 from public.meal_plans
      join public.patients on patients.id = meal_plans.patient_id
      where meal_plans.id = meals.meal_plan_id and patients.auth_user_id = auth.uid()
    )
  );

-- ITEMS DE COMIDA
create policy "meal_items_by_professional" on public.meal_items
  for all using (
    exists (
      select 1 from public.meals
      join public.meal_plans on meal_plans.id = meals.meal_plan_id
      where meals.id = meal_items.meal_id and meal_plans.professional_id = auth.uid()
    )
  );
create policy "meal_items_select_by_patient" on public.meal_items
  for select using (
    exists (
      select 1 from public.meals
      join public.meal_plans on meal_plans.id = meals.meal_plan_id
      join public.patients on patients.id = meal_plans.patient_id
      where meals.id = meal_items.meal_id and patients.auth_user_id = auth.uid()
    )
  );

-- PLANTILLAS
create policy "plan_templates_by_professional" on public.plan_templates
  for all using (auth.uid() = professional_id);

-- CITAS
create policy "appointments_by_professional" on public.appointments
  for all using (auth.uid() = professional_id);
create policy "appointments_select_by_patient" on public.appointments
  for select using (
    exists (select 1 from public.patients where patients.id = appointments.patient_id and patients.auth_user_id = auth.uid())
  );

-- PACKS
create policy "packages_by_professional" on public.packages
  for all using (auth.uid() = professional_id);
create policy "packages_select_public" on public.packages
  for select using (active = true);

-- COMPRAS DE PACKS
create policy "purchases_by_professional" on public.package_purchases
  for all using (auth.uid() = professional_id);
create policy "purchases_select_by_patient" on public.package_purchases
  for select using (
    exists (select 1 from public.patients where patients.id = package_purchases.patient_id and patients.auth_user_id = auth.uid())
  );

-- SUSCRIPCIONES
create policy "subscriptions_by_professional" on public.subscriptions
  for all using (auth.uid() = professional_id);

-- CONVERSACIONES DE AGENTES
create policy "agent_conv_by_professional" on public.agent_conversations
  for all using (auth.uid() = professional_id);
create policy "agent_conv_select_by_patient" on public.agent_conversations
  for select using (
    exists (select 1 from public.patients where patients.id = agent_conversations.patient_id and patients.auth_user_id = auth.uid())
  );

-- MENSAJES DE AGENTES
create policy "agent_msg_by_conversation" on public.agent_messages
  for all using (
    exists (
      select 1 from public.agent_conversations
      where agent_conversations.id = agent_messages.conversation_id
        and (agent_conversations.professional_id = auth.uid()
          or exists (select 1 from public.patients where patients.id = agent_conversations.patient_id and patients.auth_user_id = auth.uid()))
    )
  );

-- ACCIONES DE AGENTES
create policy "agent_actions_by_professional" on public.agent_actions
  for all using (auth.uid() = professional_id);

-- WHATSAPP
create policy "whatsapp_by_professional" on public.whatsapp_messages
  for all using (auth.uid() = professional_id);

-- REGISTROS DE COMIDAS
create policy "meal_logs_by_professional" on public.meal_logs
  for all using (
    exists (select 1 from public.patients where patients.id = meal_logs.patient_id and patients.professional_id = auth.uid())
  );
create policy "meal_logs_by_patient" on public.meal_logs
  for all using (
    exists (select 1 from public.patients where patients.id = meal_logs.patient_id and patients.auth_user_id = auth.uid())
  );
