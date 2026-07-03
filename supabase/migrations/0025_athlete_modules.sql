-- ============================================
-- 0025 — Sub-protocolos deportistas (10 columnas jsonb en meal_plans)
--
-- Cada protocolo se guarda como jsonb nullable. El nutri configura solo los
-- que necesita desde el modo deportista del editor de planes (0024). La forma
-- de cada objeto está documentada abajo y tipada en
-- apps/web/lib/plans/athlete-types.ts (fuente de verdad en el front).
--
-- Aditiva e idempotente.
-- ============================================

alter table public.meal_plans
  add column if not exists hydration_protocol jsonb,
  add column if not exists sodium_protocol jsonb,
  add column if not exists water_cut jsonb,
  add column if not exists carb_cycling jsonb,
  add column if not exists protein_detail jsonb,
  add column if not exists supplements jsonb,
  add column if not exists micronutrients_target jsonb,
  add column if not exists training_timing jsonb,
  add column if not exists recovery_indicators jsonb,
  add column if not exists body_composition_targets jsonb;

-- Formas esperadas (ver athlete-types.ts):
comment on column public.meal_plans.hydration_protocol is
  'jsonb: { baseline_ml_per_kg, pre_workout_ml_2h, pre_workout_ml_30min, intra_ml_per_15min, post_ml_per_kg_lost, sodium_mg_per_L, potassium_mg_per_L, urine_color_target }.';
comment on column public.meal_plans.sodium_protocol is
  'jsonb: { baseline_mg_per_day, loading_g_per_day, loading_days_pre_comp, depleting_g_per_day, depleting_days_pre_cut, monitoring_notes }.';
comment on column public.meal_plans.water_cut is
  'jsonb: { target_pct_body_mass, protocol_days, phases:[{day,water_ml,sodium_mg,carbs_g}], rehydration_protocol:{ors_sodium_mmol_per_L,carbs_g_per_kg_in_first_4h,target_l_per_h}, disclaimer_accepted, supervision_md_id }. ISSN Position Stand 2025.';
comment on column public.meal_plans.carb_cycling is
  'jsonb: { strategy, cho_high_g, cho_medium_g, cho_low_g, days_per_strategy, cho_speed_distribution:{fast_g_per_day,medium_g_per_day,slow_g_per_day,by_timing}, individual_tolerance_notes }.';
comment on column public.meal_plans.protein_detail is
  'jsonb: { g_per_kg, distribution_per_meal_g, pre_sleep_protein_g, pre_sleep_source, source_mix:{animal_pct,vegetal_pct}, leucine_per_meal_g_target }.';
comment on column public.meal_plans.supplements is
  'jsonb array: [{ active, dosage, timing, evidence_strength, notes }].';
comment on column public.meal_plans.micronutrients_target is
  'jsonb: { iron_mg, vitamin_d_iu, vitamin_b12_ug, calcium_mg, magnesium_mg, zinc_mg, vitamin_c_mg, vitamin_a_ug, folate_ug, iodine_ug, selenium_ug }.';
comment on column public.meal_plans.training_timing is
  'jsonb: { pre_2_3h, pre_30_60min, intra:{cho_g_per_hour,electrolytes_ml,only_if_duration_min}, post_0_30min:{cho_g_per_kg,protein_g,notes}, post_1_2h:{full_meal,notes} }.';
comment on column public.meal_plans.recovery_indicators is
  'jsonb: { rpe_tracking, sleep_hours_target, hrv_tracking, wellness_questionnaire, weekly_check_in_day }.';
comment on column public.meal_plans.body_composition_targets is
  'jsonb: { body_fat_pct_target, lean_mass_kg_target, waist_cm_target, sport_specific_notes }.';
