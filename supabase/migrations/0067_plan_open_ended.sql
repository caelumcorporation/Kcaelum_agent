-- 0067_plan_open_ended.sql
-- Vigencia del plan (Lote consulta · Bloque 23). meal_plans ya tiene start_date
-- y end_date desde 0001; falta el flag de plan "indefinido". Aditiva.

alter table public.meal_plans
  add column if not exists is_open_ended boolean default false;

create index if not exists idx_meal_plans_patient_dates
  on public.meal_plans (patient_id, start_date desc, end_date desc);
