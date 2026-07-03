# Lote 1 — Consulta · reporte final

Trabajado en worktree aislado `lote1-consulta-wt` (base `main` af6e8a9, con lotes
2/3/4 ya mergeados) para no colisionar con otra sesión de Claude Code que corría
en paralelo. Mergeado a `main` por fast-forward. **Build de producción verde,
typecheck verde, lint sin errores.**

## Migraciones nuevas (aplicar en Supabase → SQL Editor, en orden)

| Archivo | Para |
|---|---|
| `0066_patient_anamnesis_fields.sql` | columnas de anamnesis en `patients` (B13) |
| `0067_plan_open_ended.sql` | `is_open_ended` en `meal_plans` (B23) |
| `0068_patient_typical_meals.sql` | `typical_meals` jsonb en `patients` (B7) |
| `0069_food_exchange_portions.sql` | `foods.typical_meal_times` + tabla `food_exchange_portions` + seed (B19) |
| `0070_patient_nutrition_targets.sql` | `nutrition_targets` jsonb en `patients` (B21) |
| `0071_patient_is_athlete.sql` | `is_athlete` en `patients` (B25) |

Todo el código es **tolerante**: funciona con o sin las migraciones aplicadas
(las queries caen a valores por defecto si las columnas no existen).

## Bloques implementados (20)

| Bloque | Qué cambió |
|---|---|
| B13 | Anamnesis propaga a columnas canónicas de `patients` (la ficha dejó de mostrar "—") + autosave debounced |
| B9 | "Faltan medidas": builder e IA caen a la última medición con peso |
| B10 | El armador honra la modalidad elegida (persiste `format` + título) |
| B1 | `ChipsWithOther` con opción "Otro" en enfermedades/alergias/antecedentes |
| B3 | `TimeframeChips`: plazo con "+ Personalizado" (número + unidad) |
| B6 | `TextareaWithQuickFill` (Ninguno/No aplica) en medicamentos y cirugías |
| B16 | `RecentNotesCard`: 3 notas recientes en el Resumen con highlight de hashtags |
| B17 | Tabs del perfil reordenadas por importancia + tab bar sticky |
| B23 | Vigencia editable del plan (desde/hasta + indefinido) + banner expiración |
| B7 | Alimentación típica dividida en comidas con hora (jsonb) |
| B11 | Editor de notas: hashtag en nueva línea + Enter=bullet + highlight |
| B14 | Mediciones: vista individual completa + columna detalles + comparativa entre fechas |
| B19 | Intercambios: sugerencias por tiempo de comida + unidades por equivalencia |
| B20 | `<select>` nativos crudos → componente `Select` v8 (12 reemplazos) |
| B8 | % grasa por método (Manual/Deurenberg/CUN-BAE) read-only/editable en consulta |
| B12 | Antropometría adaptada a consulta virtual (solo cinta+balanza) + banner + override |
| B21 | Validación clínica detallada (macros g/%/g-kg + micronutrientes del catálogo) |
| B22 | Vista del plan con donut de macros + comparación contra target |
| B24 | `AthleteProfileForm` + `athlete-defaults` + server actions de perfil deportivo |
| B25 | `is_athlete` + card perfil deportivo en ficha + badge DEPORTISTA + filtro en lista + toggle en anamnesis |

## Bloques ya hechos en lotes previos (5, verificados sin cambios)

- **B2** panel derecho sticky (CONTEXTO/MEDICIÓN/NOTAS) — ya sticky.
- **B4** cronómetro flotante FAB — ya existe `ActiveConsultationBadge`.
- **B5** toggle "¿Primera consulta?" no borra data — ya solo oculta/muestra.
- **B15** timeline unificado de notas — `notes-timeline.tsx` ya fusiona notas + consultas + mediciones + planes + pagos + WhatsApp.
- **B18** botón WhatsApp duplicado — son flujos complementarios (mensaje vs enviar plan), no duplicado real.

## Pendientes menores anotados (no bloqueantes)

- **B10**: "Manual" no existe como builder separado; "Deportista" se crea hoy
  editando el plan tras crearlo (el editor ya tiene el toggle).
- **B19**: las macros del plan se siguen calculando por porciones del grupo, no
  por el gramaje real del alimento específico (sería un cambio de modelo mayor).
- **B21**: `nutrition_targets` se consume pero aún no tiene UI de captura en el
  dashboard; los micros dependen de que el catálogo tenga los valores cargados.
- **B24**: falta el 4to modo "Deportista" en el selector de crear plan desde cero
  y cablear `getAthleteDefaults` al editor para prellenar los 10 sub-protocolos.

## Verificación

- `pnpm --filter web typecheck` → verde.
- `pnpm --filter web build` → verde (todas las rutas, incluida la nueva vista de medición individual).
- `pnpm --filter web lint` → 0 errores (8 warnings pre-existentes, ajenos).
