# Lote 3 — Decisiones y migraciones

Resumen de las decisiones tomadas durante el lote 3 (BD de alimentos avanzada,
barcode, recetas, plan builder 2 modos, módulo deportista, indicaciones
clínicas, paciente escanea comida, HTML compartible) y la lista de migraciones
a aplicar.

## Migraciones a aplicar (en orden, Supabase SQL Editor)

Aplicar **en este orden**. Todas son aditivas e idempotentes.

1. `0020_foods_extended_nutrients_and_source.sql` — nutrientes extendidos +
   `source`/`external_id` en `foods`.
2. `0021_foods_crowdsourcing.sql` — `visibility`, `scan_count`, verificación,
   `professionals.verified_verifier`, RPC `maybe_promote_food_visibility`.
3. `0022_seed_tabla_peruana_ins.sql` — seed representativo Tabla Peruana (INS).
4. `0023_recipes_avanzadas.sql` — `recipes`, `recipe_ingredients`,
   `recipe_steps` con RLS.
5. `0024_plan_modes_athlete.sql` — `meal_plans.mode` + tabla `athlete_profiles`.
6. `0025_athlete_modules.sql` — 10 columnas `jsonb` de sub-protocolos en
   `meal_plans`.
7. `0026_plan_indications.sql` — tabla `plan_indications`;
   `foods.contributed_by_patient_id`; `meal_logs.food_id` + `quantity_g`.
8. `0027_plan_share_tokens.sql` — `plan_share_tokens` + RPCs
   `generate_plan_share_token` / `resolve_plan_share_token` /
   `mark_meal_completed_via_token`; `meal_logs.meal_id` + `completed_at`.

> Antes de usar el editor de planes en modo deportista o el HTML compartible,
> deben estar aplicadas **0024–0027** (las columnas/funciones que leen las
> rutas dependen de ellas).

## Decisiones documentadas

### Alimentos comunitarios por barcode son cross-profesional
`/api/foods/by-barcode/[barcode]` y el evento `meal_logged_via_barcode` crean la
entrada OFF como **alimento comunitario compartido** (`professional_id = null`,
`visibility = 'community'`), no como copia privada de cada nutri. Así el
`scan_count` agrega los escaneos de toda la red y la auto-promoción tiene
sentido. Como esas filas no pertenecen a ningún nutri, las escrituras usan el
**service client** (bypass RLS), igual que `/api/events`. La sesión se valida
antes con el cliente normal. El botón "Agregar a mi BD" (`/api/foods/import`) sí
crea una copia **privada** del nutri (cache lazy individual).

### Persistencia del módulo deportista en el editor de planes
Los 10 sub-protocolos viven como `jsonb` en `meal_plans` y se editan desde el
**editor de plan ya guardado** (`plan-editor.tsx` → `updatePlanContents`), que
es donde existe el `meal_plan` y donde ya vivían las `clinical_notes`. El toggle
básico/deportista y el panel acordeón se serializan en el mismo `plan_blob`.
Volver a "básico" limpia los protocolos para no dejar datos huérfanos.
`requires_medical_supervision` se deriva de `water_cut.disclaimer_accepted`.

### Edición de recetas diferida
`recipes/[id]/edit` hoy es una **vista de detalle + eliminar** (no re-edita
ingredientes/pasos). La creación (`recipes/new`) sí es completa. La re-edición
de ingredientes queda como pendiente menor.

### Integración de recetas al plan: en el editor, no en el builder
"Agregar receta a una comida" se implementó en `plan-editor.tsx` (modelo
`EditorItem[]` que mapea 1:1 a `meal_items`), no en el builder por intercambios.
Los ingredientes de la receta se expanden como items de la comida.

### HTML compartible: token como credencial
La ruta pública `/plan/[token]` no tiene auth; el token actúa como credencial.
Resuelve el plan con `resolve_plan_share_token` (SECURITY DEFINER) vía service
client para no exponer la tabla. El marcado de comidas cumplidas pasa por
`mark_meal_completed_via_token`, que valida token + pertenencia de la comida.

## Pendientes / notas

- **Dataset INS completo**: `0022` trae solo ~15 alimentos representativos.
  Falta importar el dump completo (~928) desde data.world / INS.
- **`next lint` roto**: el repo no tiene config ESLint y `next lint` (deprecado)
  abre un prompt interactivo y falla. Preexistente al lote 3. `pnpm typecheck` y
  `pnpm test` (26 tests) sí pasan.
- **USDA_API_KEY**: la búsqueda funciona sin ella (solo local + OFF). Para
  resultados USDA, conseguir la key gratis y ponerla en `apps/web/.env.local`.
