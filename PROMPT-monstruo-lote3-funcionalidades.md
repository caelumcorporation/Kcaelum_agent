# Prompt monstruo — Lote 3 funcionalidades Kcaelum (modo autónomo)

> **Cómo usar:**
> 1. **Antes**: commitea cualquier diff pendiente. Árbol limpio.
> 2. **Una sola ventana** de Claude Code. Activa "accept edits on" (Shift+Tab).
> 3. Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===` y déjalo correr.
> 4. **Estimación: 35-55 horas de Claude Code autónomo.** Te detendrá solo para lo
>    peligroso. Revisa commits cuando vuelvas.
> 5. **Al final aplica las migraciones `0020`-`0027`** en Supabase SQL Editor.
> 6. **Conseguir API key gratis de USDA** antes/durante:
>    https://fdc.nal.usda.gov/api-key-signup.html → guardarla en
>    `apps/web/.env.local` como `USDA_API_KEY`.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo LARGO en este repo (plataforma-nutri / Kcaelum Nutrition).
Respóndeme siempre en **castellano neutro, sin voseo**. Sigue `CLAUDE.md` y `/docs/`.

## CONTEXTO

Este es el **lote 3** — funcionalidades completas para llegar a paridad+ vs
Almendra/Fitia y agregar lo que ellos no tienen:

- **BD alimentos profesional** (Tabla Peruana INS + USDA API + Open Food Facts API + crowdsourcing por nutricionistas).
- **Barcode/QR scan** con `html5-qrcode`.
- **Recetas avanzadas** con visibilidad y verificación.
- **Plan builder UX renovado** en dos modos (básico + deportista).
- **Módulo deportista** con 10 sub-protocolos clínicos.
- **Indicaciones clínicas** por plan.
- **Paciente escanea comida** (entra al pipeline de community foods).
- **HTML compartible del plan** (deliverable web con marcado de cumplimiento).

## CÓMO TRABAJAR (autónomo)

- Avanza el backlog **en orden, sin pedir permiso por cada edición**.
- Después de **cada tarea**: `pnpm typecheck` (+ `pnpm build` si la tarea fue
  grande), arregla lo que rompas, **commit por tarea** con mensaje claro
  (`feat:`/`fix:`/`chore:`). NO `git add .` — agrega solo los archivos tocados.
- Tras cada commit: 1 línea de resumen (qué hiciste + hash), sigue sin esperarme.
- Si decisión ambigua: elige la opción estándar y mantenible, **documenta la
  decisión en `docs/`** (un párrafo), y sigue.

## GUARDARRAÍLES (detente y pregúntame antes de)

- DROP / DELETE / TRUNCATE de tablas o columnas con datos.
- `git reset --hard`, `git push --force`, reescribir historia, borrar ramas.
- Borrar archivos en masa o mover carpetas grandes.
- Tocar `.env*`, exponer secretos, aflojar políticas RLS.
- Cualquier cosa irreversible que no se deshaga con `git revert`.

Para todo lo demás (código, archivos nuevos, **migraciones aditivas**, deps
normales): adelante sin preguntar.

## MIGRACIONES

- Numera correlativo: empieza en `0020` (lee `supabase/migrations/` para confirmar).
- **Siempre aditivas e idempotentes**: `add column if not exists`,
  `create table if not exists`, seeds con `on conflict do nothing`.
- **RLS obligatorio** en toda tabla nueva (policy por `professional_id =
  auth.uid()` salvo que sea catálogo público).
- **No las puedes aplicar** — al final dame **lista consolidada de migraciones
  para que Bruno las aplique en Supabase SQL Editor**, en orden.

## DECISIONES YA TOMADAS (no preguntes de nuevo)

- **Fuentes de alimentos** (4): `kcaelum` (mi seed manual), `peruana` (Tabla INS),
  `usda` (FoodData Central API), `off` (Open Food Facts API).
- **Tabla Peruana INS**: seed local en migración `0022` (~928 alimentos, ~3 MB).
  Si no consigues el dataset, deja un placeholder con 10-20 representativos y un
  comentario claro sobre cómo conseguir el dump completo (data.world o INS).
- **USDA + OFF**: API live + caché lazy en `foods` (al agregarse a un plan se
  persiste).
- **Crowdsourcing**: cada escaneo de barcode +1 al `scan_count`. Auto-promoción
  `private → community` cuando 3 nutricionistas distintos lo hayan escaneado.
- **Verificación**: campo `verified_by_professional_id`, solo nutris con flag
  `verified_verifier=true` pueden verificar.
- **Barcode lib**: `html5-qrcode` (no zxing, no quagga).
- **Modo deportista**: toggle en wizard, water cut requiere disclaimer aceptado.
- **HTML compartible**: ruta pública `/plan/<token>`, paciente puede marcar
  comidas cumplidas. Token random 32 chars.
- **Tono UI**: castellano neutro, sin voseo. Mantener el branding KCAELUM actual.

## REFERENCIAS CLAVE

- `CLAUDE.md` — convenciones del repo.
- `/docs/handoff-context.md` — contexto histórico.
- `/docs/architecture.md` — arquitectura.
- `/docs/exchange-groups.md` — decisión previa sobre intercambios.
- **ISSN Position Stand 2025** sobre weight cuts en combat sports — cita en
  módulo water cut (URL: `https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11894756/`).
- Fórmulas clínicas (Mifflin-St Jeor, Holway Σ6, ICC/ICT, Heath-Carter): ya
  implementadas en código, no re-inventes.

---

# BACKLOG (en orden, commit por tarea)

## BLOQUE A — BD de alimentos avanzada

### A1. Migración `0020_foods_extended_nutrients_and_source.sql`

Extender `public.foods` con (todos `add column if not exists`):

- `source text not null default 'kcaelum'`
  - Check constraint: `check (source in ('kcaelum','peruana','usda','off'))`
- `external_id text` (id en la fuente externa)
- `external_source_url text` (link a la fuente)
- `fiber_g numeric(6,2)`
- `sodium_mg numeric(7,2)`
- `sugar_g numeric(6,2)`
- `saturated_fat_g numeric(6,2)`
- `vitamin_d_iu numeric(7,2)`
- `vitamin_b12_ug numeric(6,2)`
- `iron_mg numeric(6,2)`
- `calcium_mg numeric(7,2)`
- `magnesium_mg numeric(7,2)`
- `zinc_mg numeric(6,2)`
- `omega3_g numeric(6,2)`

Index parcial para dedup de externos:
`create index if not exists foods_source_external_idx on public.foods (source, external_id) where external_id is not null;`

Comments en cada columna nueva (qué guarda, unidad).

Commit: `feat(foods): nutrientes extendidos + source/external_id (migración 0020)`.

### A2. Migración `0021_foods_crowdsourcing.sql`

Agregar a `public.foods`:
- `visibility text not null default 'private'`
  - Check: `check (visibility in ('private','community','kcaelum_verified','kcaelum_official'))`
- `scan_count int not null default 0`
- `contributed_by_professional_id uuid references public.professionals(id) on delete set null`
- `verified_by_professional_id uuid references public.professionals(id) on delete set null`
- `verified_at timestamptz`

Index: `create index if not exists foods_visibility_idx on public.foods (visibility);`

Agregar a `public.professionals`:
- `verified_verifier boolean not null default false`

Función helper `public.maybe_promote_food_visibility(food_id uuid)`:
- Si `scan_count >= 3` AND `visibility = 'private'`, promueve a `community`.
- `security definer`, `set search_path = public`.

Commit: `feat(foods): crowdsourcing (visibility + scan_count + verified) (migración 0021)`.

### A3. Migración `0022_seed_tabla_peruana_ins.sql`

Insertar alimentos de la Tabla Peruana INS (CENAN).

Si tienes el dataset completo (~928 alimentos), inserta todos con:
- `source = 'peruana'`
- `visibility = 'kcaelum_official'`
- `external_source_url = 'https://repositorio.ins.gob.pe/handle/INS/214'`
- `on conflict (name, source) do nothing`

Si NO tienes el dataset (probable), deja la migración con:
- Header comment: "TODO: importar dataset completo desde [data.world link] o INS"
- 15-20 alimentos representativos peruanos (papa amarilla, camote, quinua, kiwicha,
  cañihua, lúcuma, chirimoya, sacha inchi, pescado bonito, pollo, palta, choclo,
  yuca, frijol panamito, lentejas).
- Cada uno con datos reales de la tabla INS si los recuerdas o aproximados (anótalo).
- Bruno luego corre un script para importar el dump completo.

Commit: `feat(foods): seed Tabla Peruana INS — alimentos representativos (migración 0022)`.

### A4. Backend de búsqueda — `apps/web/app/api/foods/search/route.ts`

GET con query param `q`:
1. Validar sesión profesional.
2. Query local en `foods` (filtrar por `visibility in ('community','kcaelum_verified','kcaelum_official')` OR `professional_id = current_user`).
3. En paralelo, llama:
   - **USDA**: `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${USDA_API_KEY}&query=${q}&pageSize=5`
     - Si falta API key, skip silencioso (no error).
   - **OFF**: `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=5`
     - Header `User-Agent: Kcaelum-Nutrition/1.0 (contact@kcaelum.com)` (cortesía OFF).
4. Mergea results, marca cada uno con su `source`. No duplicar locales ya en BD.
5. Return: `{ results: [{...food, source, isExternal: bool}], cached: bool }`.

**Helper** en `apps/web/lib/external-foods/usda.ts` y `.../off.ts` para encapsular las llamadas y el mapeo de schema externo → schema kcaelum.

Variables env requeridas: `USDA_API_KEY` (opcional — sin ella solo local + OFF).

Commit: `feat(foods): backend search paralelo local + USDA + OFF`.

### A5. UI de búsqueda — `apps/web/app/(dashboard)/dashboard/foods/page.tsx`

- Input de búsqueda con debounce (350ms).
- Mientras se carga, skeleton.
- Lista de resultados con:
  - Nombre, categoría, macros básicos.
  - **Badge** visual por source:
    - 🇵🇪 `peruana` (verde botánico)
    - 🇺🇸 `usda` (azul claro)
    - 🌍 `off` (naranja)
    - 👤 mío (gris)
    - ✓ `kcaelum_verified` (estrella verde botánico)
- Para resultados externos: botón "Agregar a mi BD" (POST a endpoint que persiste con caché lazy).
- Filtros laterales:
  - Por source (checkboxes)
  - Por categoría
  - Por visibility (solo míos / comunidad / todos)

Commit: `feat(foods): UI de búsqueda con badges de fuente y filtros`.

### A6. Form "Añadir alimento" extendido — `apps/web/components/dashboard/food-form.tsx`

Refactor con tabs:
- **Básico**: nombre, categoría, base 100g, cal, prot, cho, grasa.
- **Extendido**: fiber, sodium, sugar, sat fat.
- **Micros**: vit D, B12, hierro, calcio, magnesio, zinc, omega-3.
- **Visibilidad**: radio `private | community` (default private). Tooltip explica
  que community comparte con red Kcaelum.

Validación: rangos razonables (cal 0-900, prot/cho/grasa 0-100, sodium 0-50000, etc.).

Commit: `feat(foods): form extendido con tabs (básico/extendido/micros) + visibility`.

---

## BLOQUE B — Barcode/QR scan

### B1. Instalar `html5-qrcode`

```
pnpm add html5-qrcode --filter @plataforma-nutri/web
```

Commit: `chore: agregar html5-qrcode dependency`.

### B2. Componente `apps/web/components/dashboard/barcode-scanner-modal.tsx`

- Modal con cámara (pide permisos al usuario).
- Usa `Html5Qrcode` o `Html5QrcodeScanner` de la lib.
- Scan continuo (no para tras un scan, espera siguiente o usuario cierra).
- Callback `onScan(barcode: string)`.
- Botones: "Cancelar", "Reintentar permisos".
- Mensaje claro si no hay cámara o permiso denegado.
- Soporta tanto barcodes lineales (UPC/EAN) como QR.

Commit: `feat(foods): componente barcode scanner modal con cámara`.

### B3. Endpoint `apps/web/app/api/foods/by-barcode/[barcode]/route.ts`

GET con barcode en path:
1. Valida sesión profesional.
2. Lookup local: `foods where external_id = barcode and source = 'off'`.
3. Si existe:
   - `scan_count = scan_count + 1`
   - Llama `maybe_promote_food_visibility(food.id)`
   - Return `{ food, wasNew: false }`.
4. Si no existe:
   - Llama OFF API: `https://world.openfoodfacts.org/api/v2/product/${barcode}.json`
   - Si OFF devuelve `status: 1` (encontrado): mapea a schema kcaelum.
     - Inserta con `source='off'`, `visibility='community'`, `scan_count=1`,
       `external_id=barcode`, `external_source_url=...`,
       `contributed_by_professional_id=current_user.id`.
     - Return `{ food, wasNew: true }`.
   - Si OFF devuelve `status: 0`: return `{ food: null, wasNew: false, notFound: true }`.

Helper en `apps/web/lib/external-foods/off.ts` para el mapping.

Commit: `feat(foods): endpoint by-barcode con OFF lookup + crowdsourcing`.

### B4. Integración del scanner en form "Añadir alimento"

En el form de B-A6, agregar:
- Botón "📷 Escanear código de barras" arriba.
- Click → abre `BarcodeScannerModal`.
- Al escanear:
  - Llama `/api/foods/by-barcode/[barcode]`.
  - Si `wasNew=true` o `wasNew=false`: pre-rellena el form con la data devuelta.
  - Si `notFound=true`: muestra mensaje "Producto no encontrado, ingrésalo a mano".
- Usuario revisa, ajusta si necesita, guarda.

Commit: `feat(foods): integrar scanner en form de añadir alimento`.

---

## BLOQUE C — Recetas avanzadas

### C1. Migración `0023_recipes_avanzadas.sql`

Tabla `public.recipes`:
- `id uuid pk default gen_random_uuid()`
- `professional_id uuid not null references professionals(id) on delete cascade`
- `name text not null`
- `category text not null` (check in 'entrada','plato_principal','postre','snack','batido','ensalada','sopa','otro')
- `difficulty text not null default 'medio'` (check in 'facil','medio','dificil')
- `prep_time_min int`
- `image_url text`
- `description text`
- `servings int not null default 1`
- `visibility text not null default 'private'` (check igual que foods)
- `scan_count int default 0` (similar pattern)
- `verified_by_professional_id uuid references professionals(id)`
- `verified_at timestamptz`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

Tabla `public.recipe_ingredients`:
- `id uuid pk`
- `recipe_id uuid not null references recipes(id) on delete cascade`
- `food_id uuid references foods(id) on delete set null` (puede ser null si custom_name)
- `custom_name text` (fallback)
- `quantity_g numeric(8,2) not null`
- `household_measure text`
- `order_index int not null default 0`

Tabla `public.recipe_steps`:
- `id uuid pk`
- `recipe_id uuid not null references recipes(id) on delete cascade`
- `step_number int not null`
- `instruction text not null`

RLS en las 3 tablas:
- Recipes: visible si `professional_id = auth.uid()` OR `visibility in ('community','kcaelum_verified','kcaelum_official')`. Insert/update/delete solo si `professional_id = auth.uid()`.
- Ingredients/steps: chain por recipe_id → recipe.professional_id.

Index en recipes por `(professional_id)`, `(visibility)`, `(category)`.

Commit: `feat(recipes): tablas recipes + ingredients + steps con RLS (migración 0023)`.

### C2. Form crear receta — `apps/web/app/(dashboard)/dashboard/recipes/new/page.tsx`

- Campos básicos: nombre, categoría (select), dificultad (radio), tiempo prep (input min), porciones (servings), imagen URL (placeholder por ahora — no upload).
- Sección **Ingredientes**:
  - Buscador de foods (reutiliza A4/A5 search).
  - Click en resultado → se agrega como `recipe_ingredient` con cantidad por defecto 100g.
  - Cada ingrediente editable: cantidad_g, medida casera, eliminar, reordenar (drag handle).
- Sección **Pasos**:
  - Lista ordenada, textarea por paso.
  - "+ Agregar paso".
  - Drag para reordenar.
- Sección **Nutrientes por porción** (read-only, auto-calculados):
  - Suma de ingredientes ÷ servings.
  - Muestra: kcal, prot, cho, grasa, fiber, sodium.
- Visibility selector con tooltip.
- Botón "Guardar receta".

Server action `createRecipe` en `apps/web/app/(dashboard)/dashboard/recipes/actions.ts`.

Commit: `feat(recipes): form crear receta con ingredientes + pasos + nutrientes auto`.

### C3. Lista de recetas con filtros — `apps/web/app/(dashboard)/dashboard/recipes/page.tsx`

- Filtros: Mis recetas / Comunidad Kcaelum / Verificadas / Oficiales.
- Filtro por categoría.
- Tabla con: nombre, categoría, dificultad, fuente (badge), kcal/porción, fecha.
- Click en una → `/dashboard/recipes/[id]/edit`.
- Botón "+ Añadir receta" → C2.

Commit: `feat(recipes): lista con filtros (mis / comunidad / verificadas)`.

### C4. Integrar receta a comida del plan

En el builder (`plans/builder` o equivalente):
- En cada comida, botón "Agregar receta" además de "Agregar alimento".
- Modal de búsqueda de recetas (mismos filtros).
- Al elegir una: se expanden los `recipe_ingredients` como `meal_items` del plan.
- Cada ingrediente con su cantidad ya calculada según servings.

Commit: `feat(plans): permitir agregar receta a una comida (expansión a items)`.

---

## BLOQUE D — Plan builder UX renovado (2 modos)

### D1. Migración `0024_plan_modes_athlete.sql`

Agregar a `public.meal_plans`:
- `mode text not null default 'basic'` (check in 'basic','athlete')
- `athlete_profile_id uuid references athlete_profiles(id)`
- `requires_medical_supervision boolean not null default false`
- `clinical_disclaimer_accepted_at timestamptz`
- `clinical_disclaimer_accepted_by_name text` (snapshot del nombre del nutri)

Tabla nueva `public.athlete_profiles`:
- `id uuid pk`
- `professional_id uuid not null references professionals(id) on delete cascade`
- `patient_id uuid not null references patients(id) on delete cascade`
- `sport text` (ej. 'futbol','crossfit','levantamiento_olimpico','fisicoculturismo','mma','running','natacion','triatlón','ciclismo','rugby','tenis','otro')
- `level text` (check in 'recreational','amateur','semi_pro','pro')
- `phase text` (check in 'off_season','pre_season','competition','recovery','peak_week')
- `years_training int`
- `competition_date date`
- `weight_class_kg numeric(5,2)` (si aplica, ej. boxeo, levantamiento)
- `target_weight_kg numeric(5,2)`
- `medical_supervision_active boolean default false`
- `coach_certification_self_declared boolean default false`
- `notes text`
- `created_at`, `updated_at`

RLS: por `professional_id = auth.uid()`.

Commit: `feat(plans): mode basic/athlete + tabla athlete_profiles (migración 0024)`.

### D2. Toggle de modo en el wizard

En `plans/new/page.tsx` (o el builder principal):
- Switch grande arriba: "Plan básico" / "Plan deportista".
- Tooltip explica diferencia.
- Si activa "deportista":
  - Aparece sección "Perfil deportivo" con campos para crear/seleccionar `athlete_profile`.
  - Las sub-secciones de E1-E10 (acordeón) se vuelven visibles.

Commit: `feat(plans): toggle básico/deportista en el wizard`.

### D3. Sub-secciones plegables del wizard

Las secciones del modo deportista (E1-E10 abajo) van en acordeones colapsados.
Solo el nutri las expande si quiere configurar ese sub-protocolo.

Cada acordeón con título + ícono + breve descripción + indicador "configurado/sin configurar".

Commit: `feat(plans): secciones plegables del wizard (UX renovada)`.

---

## BLOQUE E — Módulo deportista (10 sub-protocolos)

### E1. Migración `0025_athlete_modules.sql` — TODAS las columnas en una migración

Agregar a `public.meal_plans` (todas `jsonb`, nullable):

```sql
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
```

Schemas esperados (documentar en comments):

- **hydration_protocol**: `{ baseline_ml_per_kg, pre_workout_ml_2h, pre_workout_ml_30min, intra_ml_per_15min, post_ml_per_kg_lost, sodium_mg_per_L, potassium_mg_per_L, urine_color_target: '1-3' }`
- **sodium_protocol**: `{ baseline_mg_per_day, loading_g_per_day, loading_days_pre_comp, depleting_g_per_day, depleting_days_pre_cut, monitoring_notes }`
- **water_cut**: `{ target_pct_body_mass, protocol_days, phases: [{day, water_ml, sodium_mg, carbs_g}], rehydration_protocol: { ors_sodium_mmol_per_L, carbs_g_per_kg_in_first_4h, target_l_per_h }, disclaimer_accepted: bool, supervision_md_id: text }`
- **carb_cycling**: `{ strategy: 'linear'|'targeted'|'undulating'|'block', cho_high_g, cho_medium_g, cho_low_g, days_per_strategy: { lun:'high', mar:'low', ... }, cho_speed_distribution: { fast_g_per_day, medium_g_per_day, slow_g_per_day, by_timing: { pre_workout: 'fast', post_workout: 'fast', main_meals: 'medium', pre_sleep: 'slow' } }, individual_tolerance_notes: text }`
- **protein_detail**: `{ g_per_kg, distribution_per_meal_g, pre_sleep_protein_g, pre_sleep_source: 'caseina'|'cottage'|'mix', source_mix: { animal_pct, vegetal_pct }, leucine_per_meal_g_target }`
- **supplements**: `[{ active: string, dosage: string, timing: string, evidence_strength: 'strong'|'moderate'|'mixed'|'weak', notes: string }]`
  - Lista preset de actives sugeridos: creatina_monohidratada, cafeina, beta_alanina, citrulina_malato, nitrato_remolacha, bicarbonato_sodio, whey_protein, caseina, taurina, glutamina, hmb, ashwagandha, multivitaminico, omega3_epa_dha, vitamin_d3.
- **micronutrients_target**: `{ iron_mg, vitamin_d_iu, vitamin_b12_ug, calcium_mg, magnesium_mg, zinc_mg, vitamin_c_mg, vitamin_a_ug, folate_ug, iodine_ug, selenium_ug }`
- **training_timing**: `{ pre_2_3h: { cho_g, protein_g, fat_g, notes }, pre_30_60min: {...}, intra: { cho_g_per_hour, electrolytes_ml, only_if_duration_min: 60 }, post_0_30min: { cho_g_per_kg, protein_g, notes }, post_1_2h: { full_meal: bool, notes } }`
- **recovery_indicators**: `{ rpe_tracking: bool, sleep_hours_target, hrv_tracking: bool, wellness_questionnaire: bool, weekly_check_in_day }`
- **body_composition_targets**: `{ body_fat_pct_target, lean_mass_kg_target, waist_cm_target, sport_specific_notes }`

Commit: `feat(plans): 10 sub-protocolos deportistas en jsonb columns (migración 0025)`.

### E2-E11. Componentes UI (uno por sub-protocolo)

En `apps/web/components/dashboard/athlete/`:

#### E2 — `hydration-protocol-form.tsx`
Form para configurar hidratación. Inputs:
- Baseline ml/kg/día (default 35).
- Pre-entreno 2h: ml (default 500-600).
- Pre-inmediato 30min: ml (default 200-300).
- Intra cada 15min: ml (default 200).
- Post por kg perdido: ml (default 1500).
- Sodio L (default 600).
- Potasio L (default 100).
- Color orina target (escala 1-8).

Cita: "Basado en estándares ACSM e ISSN."

#### E3 — `sodium-protocol-form.tsx`
- Baseline mg/día.
- Loading (g/día × días pre-comp).
- Depleting (g/día × días pre-cut).
- Warning visual si excede umbrales clínicos.

#### E4 — `water-cut-form.tsx`
**Disclaimer obligatorio antes de mostrar inputs**:
> "El corte de agua >3-5% body mass requiere supervisión médica activa. Riesgos
> incluyen alteración renal, cardíaca y cognitiva. Esta herramienta es un asistente
> de planificación, no reemplaza criterio clínico. ISSN Position Stand 2025
> ([link](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11894756/))."

Checkbox: "Acepto los riesgos y declaro supervisión médica activa".

Si no aceptado: campos deshabilitados.

Inputs:
- Target % body mass a cortar (slider 1-5, cap visual en 5%; >5 muestra warning rojo y requiere segundo checkbox).
- Días de protocolo (default 5).
- Fases (auto-generadas según target con plantilla editable).
- Plan de rehidratación post weigh-in (ORS sodium mmol/L, CHO g/kg primeras 4h, target L/h).

Botón "Guardar protocolo" deshabilitado hasta disclaimer aceptado y supervisión activa.

#### E5 — `carb-cycling-form.tsx`
- Estrategia (radio: linear / targeted / undulating / block).
- Inputs: CHO alto (g), medio (g), bajo (g).
- Asignación por día (matrix LMMJVSD × estrategia).
- **Sub-sección "Velocidad de absorción"**:
  - Rápidos (g/día) — texto explicativo "frutas maduras, glucosa, dextrosa, maltodextrina — para pre/intra/post entreno".
  - Medios (g/día) — "avena, papa, arroz blanco — para comidas principales".
  - Lentos (g/día) — "lentejas, quinua, batata, oats steel-cut — para pre-sueño".
- **Casilla de tolerancia individual** (textarea): notas del nutri sobre cómo este
  paciente responde a carbos (ej. "tolera mal lácteos en pre-entreno", "buena
  respuesta a dextrosa intra").

#### E6 — `protein-detail-form.tsx`
- g/kg target (slider 1.2-3.0).
- Distribución por comida (g, default 25-40).
- Pre-sueño (g, default 30).
- Fuente pre-sueño (radio: caseína / cottage / mix).
- Mix animal/vegetal (%).
- Leucina por comida (g, target 2.5-3, opcional).

#### E7 — `supplements-form.tsx`
Lista preset (multi-select) de activos genéricos (no marcas):
creatina_monohidratada, cafeína, beta-alanina, citrulina malato, nitrato (remolacha), bicarbonato de sodio, whey protein, caseína, taurina, glutamina, HMB, ashwagandha, multivitamínico, omega-3 EPA+DHA, vitamina D3.

Para cada uno seleccionado:
- Dosis (texto libre).
- Timing (texto libre).
- Evidencia (badge auto: strong/moderate/mixed/weak según hardcoded table).
- Notas del nutri (textarea).

#### E8 — `micronutrients-target-form.tsx`
Inputs numéricos para cada micro (con rangos de referencia mostrados al lado):
hierro, vit D, B12, calcio, magnesio, zinc, vit C, vit A, folato, yodo, selenio.

#### E9 — `training-timing-form.tsx`
5 sub-bloques (pre 2-3h, pre 30-60min, intra, post 0-30min, post 1-2h).
Cada bloque: CHO g, proteína g, grasa g, notas.

#### E10 — `recovery-indicators-form.tsx`
Toggles + targets:
- RPE tracking (bool).
- Sleep hours target.
- HRV tracking (bool).
- Wellness questionnaire (bool).
- Day of week para check-in.

#### E11 — `body-composition-targets-form.tsx`
- % grasa target.
- Masa magra kg target.
- Cintura cm target.
- Presets por deporte (lookup desde dropdown):
  - Fútbol H: 7-12%, M: 14-20%.
  - Fisicoculturismo on-season H: 5-8%, M: 12-16%.
  - Endurance H: 6-12%, M: 12-18%.
  - Levantamiento olímpico: peso por categoría.
  - etc.

Todos los forms guardan en el `jsonb` correspondiente de `meal_plans`.

Commit por componente: `feat(plans/athlete): <nombre> form (E2 hidratación)`, etc.

### E12. Integrar todos los forms en la UI del wizard

En el wizard de plan (cuando `mode='athlete'`):
- Acordeón "Hidratación" → `<HydrationProtocolForm />`.
- Acordeón "Sodio" → `<SodiumProtocolForm />`.
- Etc. para los 10.
- Cada acordeón muestra "Configurado" o "Sin configurar".

Commit: `feat(plans/athlete): integrar 10 sub-protocolos en wizard`.

---

## BLOQUE F — Indicaciones clínicas

### F1. Migración `0026_plan_indications.sql`

Tabla `public.plan_indications`:
- `id uuid pk`
- `meal_plan_id uuid not null references meal_plans(id) on delete cascade`
- `type text not null` (check in 'horarios','reglas','digestion','hidratacion','suplementos','recovery','vino_alcohol','trasnoche','consulta','otros')
- `title text` (opcional, ej. "Reglas no negociables")
- `content text not null`
- `order_index int not null default 0`
- `created_at timestamptz default now()`

RLS: chain meal_plan_id → meal_plans.professional_id → auth.uid().

Index por meal_plan_id.

Commit: `feat(plans): tabla plan_indications para indicaciones clínicas (migración 0026)`.

### F2. UI "Indicaciones clínicas" en el editor de plan

En `plans/[planId]/page.tsx` o builder:
- Sección "Indicaciones clínicas".
- Por type, mostrar las existentes + botón "+ Agregar".
- Form inline: type (select), title (input), content (textarea), orden.
- CRUD vía server actions.

Plantillas pre-cargables (sugeridas, no obligatorias):
- "La cena se hace todos los días, exista o no hambre. Es la palanca del plan."
- "Pesa los alimentos las primeras 2 semanas. Después, ojo entrenado."
- "Las verduras son de consumo ilimitado en todos los tiempos de comida."
- "Hidratación: 2.5 a 3 litros de agua al día."
- "Antes de consumir algo fuera del plan, escríbeme por WhatsApp."

Botón "Cargar plantilla estándar" llena algunas comunes.

Commit: `feat(plans): UI indicaciones clínicas con CRUD y plantillas`.

### F3. Render indicaciones en PDF + HTML compartible

- En `apps/web/components/plan-pdf.tsx`: pasar `plan_indications` y renderizar en
  la sección clínica existente (`ClinicalNotesBlock`).
- En el HTML compartible (Bloque H): sección dedicada con las indicaciones.

Commit: `feat(plans): render de plan_indications en PDF y HTML compartible`.

---

## BLOQUE G — Paciente escanea comida

### G1. Migración mínima `0026b` (o agrégalo a 0026)

Agregar a `public.foods`:
- `contributed_by_patient_id uuid references public.patients(id) on delete set null`

(Para distinguir si fue agregado por nutri o por paciente vía Daily Coach.)

### G2. Extender `apps/web/app/api/events/route.ts`

Soportar nuevo tipo de evento del Daily Coach:
```json
{ "type": "meal_logged_via_barcode", "patient_id": "...", "occurred_at": "...",
  "data": { "barcode": "...", "meal_type": "breakfast" | ..., "quantity_g": 250 } }
```

Handler:
1. Lookup `foods` por barcode.
2. Si no existe: llama OFF API, inserta con `source='off'`, `visibility='community'`,
   `contributed_by_patient_id=patient_id`, `scan_count=1`.
3. Persiste en `meal_logs` con `food_id, patient_id, meal_type, quantity_g, source='patient_scan'`.

Return: `{ ok: true, persisted: { table, id, food_was_new: bool }}`.

Commit: `feat(events): meal_logged_via_barcode con auto-add a community foods`.

---

## BLOQUE H — HTML compartible del plan

### H1. Migración `0027_plan_share_tokens.sql`

Tabla `public.plan_share_tokens`:
- `id uuid pk`
- `meal_plan_id uuid not null references meal_plans(id) on delete cascade`
- `token text unique not null` (random 32 hex chars)
- `created_at timestamptz default now()`
- `expires_at timestamptz` (nullable; default null = no expira)
- `revoked_at timestamptz` (nullable)

Index unique por token.

Función helper `public.generate_plan_share_token(p_meal_plan_id uuid) returns text`:
- Verifica que el plan pertenezca al `auth.uid()` (vía meal_plans.professional_id).
- Genera token random (encode(gen_random_bytes(16), 'hex')).
- Inserta y retorna.

Commit: `feat(plans): share tokens para HTML compartible (migración 0027)`.

### H2. Ruta pública `apps/web/app/plan/[token]/page.tsx`

- Sin auth (server component público).
- Valida token: existe, no revocado, no expirado.
- Carga el plan completo con joins: meal_plans + meals + meal_items + foods + plan_indications + athlete_profile (si athlete).
- Renderiza con estética similar al PDF pero web-friendly (responsivo, mobile-first).
- Por cada comida: lista de items + botón "✓ Marcar como cumplida".
- Header con marca del nutri (logo si tiene, nombre, especialidad).
- Footer con tagline o disclaimer.

### H3. Endpoint `apps/web/app/api/plan-share/[token]/meal-completed/route.ts`

POST con body `{ meal_id, completed_at?: ISO }`:
1. Valida token activo.
2. Persiste en `meal_logs` con:
   - `meal_id`, `patient_id` (del plan), `completed_at` (default now), `source='patient_via_link'`.
3. Return `{ ok: true }`.

### H4. Botón "Generar link compartible" en `plans/[planId]/page.tsx`

- Botón "🔗 Compartir con paciente".
- Click → llama RPC `generate_plan_share_token`.
- Muestra URL completa (`${NEXT_PUBLIC_APP_URL}/plan/${token}`).
- Botones "Copiar enlace" y "Revocar".
- Lista de tokens activos (si hay varios).

Commit: `feat(plans): HTML compartible + share tokens + marcar comidas cumplidas`.

---

# VERIFICACIÓN FINAL (antes de decir "terminé")

1. `pnpm typecheck` pasa en `apps/web` y `packages/agents`.
2. `pnpm build` pasa.
3. Tests existentes pasan (`pnpm test`).
4. Smoke test manual sugerido en logs (Bruno lo correrá):
   - Crear food custom con micros.
   - Buscar food y ver resultados USDA + OFF.
   - Escanear barcode (con código de prueba).
   - Crear receta con 3 ingredientes y 4 pasos.
   - Crear plan modo deportista con water cut configurado.
   - Agregar indicaciones clínicas.
   - Generar link compartible y abrirlo en otra pestaña.
5. **Lista consolidada de migraciones a aplicar** en orden (con título de cada una).
6. **Resumen general**: lista de commits, archivos tocados por bloque, lo que
   quedó pendiente o ambiguo, decisiones documentadas.

=== FIN ===
