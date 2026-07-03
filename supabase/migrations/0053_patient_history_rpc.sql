-- ════════════════════════════════════════════════════════════════════
-- 0053 · RPC público de historial del paciente (portal)
-- Lee consultas + mediciones + planes + reportes por portal_token, SIN
-- exponer internal_notes (notas privadas del nutri). SECURITY DEFINER con
-- search_path fijo. El token es la credencial (igual que /plan/[token]).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_patient_history(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient uuid;
  result jsonb;
begin
  select id into v_patient
  from public.patients
  where portal_token = p_token
  limit 1;

  if v_patient is null then
    return null;
  end if;

  select jsonb_build_object(
    'consultations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'type', c.type,
        'started_at', c.started_at,
        'completed_at', c.completed_at
      ) order by c.completed_at desc nulls last)
      from public.consultations c
      where c.patient_id = v_patient and c.status = 'completed'
    ), '[]'::jsonb),
    'measurements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'measured_at', m.measured_at,
        'weight_kg', m.weight_kg,
        'waist_cm', m.waist_cm,
        'body_fat_percent', m.body_fat_percent
      ) order by m.measured_at desc)
      from public.measurements m
      where m.patient_id = v_patient
    ), '[]'::jsonb),
    'meal_plans', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'title', p.title,
        'total_calories', p.total_calories,
        'start_date', p.start_date,
        'end_date', p.end_date,
        'active', p.active
      ) order by p.start_date desc)
      from public.meal_plans p
      where p.patient_id = v_patient
    ), '[]'::jsonb),
    'reportes_semanales', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'fecha_reporte', r.fecha_reporte,
        'peso_max', r.peso_max,
        'peso_min', r.peso_min,
        'energia', r.energia,
        'digestivo', r.digestivo,
        'hambre', r.hambre,
        'calidad_sueno', r.calidad_sueno,
        'precision_dieta', r.precision_dieta
      ) order by r.fecha_reporte desc)
      from public.reportes_semanales r
      where r.patient_id = v_patient
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

grant execute on function public.get_patient_history(uuid) to anon, authenticated;
