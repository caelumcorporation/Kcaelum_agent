# Handoff de contexto — Plataforma Nutri

> **Para quién es este documento:** cualquier persona (o instancia de Claude
> Code) que abra este repo sin haber estado en las conversaciones donde se
> construyó. Aquí está el contexto que **no** vive en el código: por qué se
> tomaron las decisiones, qué se discutió, qué falta y qué está roto.
>
> **Origen de la información:** primera versión escrita a partir de las
> conversaciones de construcción (sesiones de Cowork con el dueño, Caelum) sin
> acceso al sistema de archivos del repo. Esta versión fue reconciliada contra
> el código real: las rutas y números de archivo aquí citados se verificaron
> uno a uno. Las afirmaciones marcadas `(conversado)` vienen del chat; las
> marcadas `(por verificar)` aún no se han confirmado en runtime.
>
> **Idioma del proyecto:** castellano neutro (sin voseo). La UI va en español.

---

## 1. Resumen ejecutivo

Plataforma Nutri es un **SaaS para nutricionistas en Perú**. La meta declarada
es ser una alternativa **mejor y más barata a Almendra.io**, enfocada en el
mercado peruano: comunicación con pacientes vía **WhatsApp**, pagos con
**Yape/Culqi**, y **agentes de IA (Claude)** que automatizan tareas del
nutricionista (conversado).

A la fecha de esta versión, el proyecto tiene:

- Un **monorepo pnpm** funcionando (web + móvil + 3 paquetes compartidos).
- **Landing page** lista (7 secciones, copy actual ya sin mención a Almendra).
- **Backend Supabase** configurado: **20 tablas** + 1 view + RPCs públicas, **6
  migraciones** aplicadas, RLS en todas las tablas.
- **Flujo de auth completo** con SSR (`@supabase/ssr`): registro, login,
  callback que entiende tres flujos (PKCE, OTP `token_hash`, cookies ya
  verificadas) y trigger `handle_new_user` que crea automáticamente la fila en
  `professionals`.
- **Dashboard real** (no placeholder): pacientes con ficha clínica completa,
  mediciones con sparkline de peso, planes alimenticios, índice global de
  planes, catálogo de alimentos peruanos con CRUD propio, packs comerciales,
  citas con flujo de estados, settings con perfil + slug público +
  disponibilidad por día de la semana.
- **Página pública de reservas** `/n/[slug]` con cálculo de slots vía RPC.
- **Plan Generator IA** con Anthropic SDK (Claude Sonnet 4.6) + fallback stub
  local cuando no hay `ANTHROPIC_API_KEY`.
- **Export PDF** del plan via `@react-pdf/renderer`.

**Dónde quedamos.** Lo grande pendiente: integración real con WhatsApp Cloud
API, integración real con Culqi/Yape, los otros 3 agentes (onboarding,
progress-analyst, recipe-assistant) que hoy son stubs `not implemented`, la
sincronización con el Daily Coach externo, y desarrollar las pantallas de la
app móvil (Expo) — hoy solo hay un splash placeholder.

---

## 2. Estado actual del código, módulo por módulo

### Raíz del monorepo

- `package.json` — workspaces con `apps/*`, `packages/*`, `packages/integrations/*`.
- `pnpm-workspace.yaml` — declara los tres niveles.
- `tsconfig.base.json` — TS estricto con `noUncheckedIndexedAccess` y
  `noImplicitOverride`.
- `.npmrc` — `shamefully-hoist=true`, `auto-install-peers=true` (necesario para
  Expo + workspaces).
- `pnpm.overrides` (en `package.json`) — fija `@types/react@19.2.15` y
  `@types/react-dom@19.2.3`. **No quitar** (ver §7).

### Endpoints HTTP de servicio (integración Daily Coach)

- `apps/web/app/api/patients/by-phone/[phone]/route.ts` — GET, devuelve
  ficha completa del paciente por número E.164. Auth con `X-Service-Token`.
- `apps/web/app/api/events/route.ts` — POST, recibe los 7 tipos de evento
  del Daily Coach y los persiste en `agent_messages`/`agent_conversations`,
  `meal_logs`, `measurements` o `agent_actions` según el tipo. Auth con
  `X-Service-Token`.
- `apps/web/lib/supabase/service.ts` — cliente Supabase con
  `SUPABASE_SECRET_KEY` que bypassea RLS (solo para estos endpoints
  máquina-a-máquina).
- `apps/web/lib/daily-coach/auth.ts` — helper `requireDailyCoachToken` con
  comparación constant-time.

### `apps/web` — Next.js 15 (App Router)

- `app/page.tsx` + `components/landing/*.tsx` — landing de 7 secciones (navbar,
  hero, benefits, how-it-works, pricing, CTA final, footer). El hero **no
  menciona "Almendra"**; dice "Tu consultorio nutricional con un equipo de IA".
- `app/layout.tsx` — fuente Inter vía `next/font/google`, metadata en español.
- `app/globals.css` — tokens HSL (verde menta `hsl(160 84% 39%)` ≈ `#10B981`).
- `middleware.ts` — wrapper de `updateSession` (`lib/supabase/middleware.ts`).
  Matcher excluye `_next/static`, `_next/image`, `favicon.ico` y assets de
  imagen. Redirige `/dashboard*` → `/login?next=...` si no hay sesión, y
  `/login`,`/signup` → `/dashboard` si ya hay.
- `lib/supabase/server.ts` / `client.ts` / `middleware.ts` — los tres clientes
  del patrón `@supabase/ssr`. Leen `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (naming nuevo).
- `lib/utils.ts` — helper `cn()` con `clsx + tailwind-merge`.
- `next.config.ts` — `typedRoutes: true`, `transpilePackages` de los 3
  paquetes del workspace, `serverExternalPackages: ["@react-pdf/renderer"]`
  porque no es bundleable.
- `tailwind.config.ts` + `postcss.config.mjs` — config estándar shadcn con
  tokens HSL.

**Rutas auth:**
- `app/(auth)/layout.tsx` — chrome común.
- `app/(auth)/login/page.tsx` + `actions.ts` — form + server action `signIn` y
  `signOut`. Redirect `/login?error=<msg>` cuando falla.
- `app/(auth)/signup/page.tsx` + `actions.ts` — form + server action `signUp`
  con `emailRedirectTo: <origin>/auth/callback`. Validación: password ≥ 8.
- `app/auth/callback/route.ts` — maneja **tres flujos**: PKCE (`?code=`), OTP
  (`?token_hash=&type=`) y el caso "ya verificado server-side" (busca user en
  cookies y redirige si lo encuentra).
- `app/auth/confirm-email/page.tsx` — pantalla informativa post-registro.

**Rutas dashboard** (todas dentro del route group `(dashboard)` que tiene su
propio `layout.tsx` con header, sidebar `SidebarNav` y check de sesión):

- `dashboard/page.tsx` — home con 3 stats reales (pacientes activos, planes
  generados, citas de la semana) + banner CTA a pacientes.
- `dashboard/patients/`
  - `page.tsx` — listado con tabla.
  - `new/page.tsx` + `new/actions.ts` — `createPatient` (validación de `goal` y
    `gender` contra sets).
  - `[id]/page.tsx` — ficha con stats, última medición, planes del paciente,
    acciones (editar, archivar, reactivar, generar plan IA, WhatsApp stub).
  - `[id]/actions.ts` — `updatePatient`, `archivePatient`, `reactivatePatient`,
    `createMeasurement`, `deleteMeasurement`.
  - `[id]/edit/page.tsx` — formulario de edición reusando `PatientForm`.
  - `[id]/measurements/page.tsx` — historial con sparkline SVG del peso.
  - `[id]/plans/new/page.tsx` — formulario para generar plan IA.
  - `[id]/plans/actions.ts` — `generateAndSavePlan` (llama a `planGenerator`
    del paquete `@plataforma-nutri/agents`, persiste `meal_plans`, `meals`,
    `meal_items` y registra en `agent_actions`).
  - `[id]/plans/[planId]/page.tsx` — vista detallada del plan con macros por
    comida y export PDF.
- `dashboard/plans/page.tsx` — índice global de planes con join a `patients`.
- `dashboard/appointments/page.tsx` + `actions.ts` — listado próximas/pasadas,
  acciones `setAppointmentStatus` y `convertGuestToPatient`.
- `dashboard/foods/`
  - `page.tsx` — catálogo con búsqueda + filtro por categoría.
  - `actions.ts` — `createFood`, `updateFood`, `deleteFood`.
  - `new/page.tsx`, `[id]/edit/page.tsx`.
- `dashboard/packages/`
  - `page.tsx` — grid de packs con CTA "generar link de pago" deshabilitado
    (stub Culqi).
  - `actions.ts` — `createPackage`, `updatePackage`, `deletePackage`.
  - `new/page.tsx`, `[id]/edit/page.tsx`.
- `dashboard/settings/page.tsx` + `actions.ts` + `availability-actions.ts` —
  perfil, slug público, disponibilidad por día (`saveAvailability` replaza
  todas las filas del profesional), sección suscripción stub.

**Rutas públicas y APIs:**
- `app/n/[slug]/page.tsx` + `actions.ts` — página pública del profesional con
  slots disponibles (RPC `find_available_slots`) y booking que llama RPC
  `book_appointment_by_slug`.
- `app/api/plans/[planId]/pdf/route.ts` — genera PDF con
  `@react-pdf/renderer`. Componente PDF en `components/plan-pdf.tsx`.

**Componentes shadcn** (`components/ui/`): `button`, `card`, `input`, `label`,
`select`, `table`, `textarea`.

**Componentes dashboard** (`components/dashboard/`): `sidebar-nav`,
`patient-form`, `food-form`, `package-form`.

### `apps/mobile` — Expo SDK 52 + expo-router

- `app/_layout.tsx` — Stack con headers ocultos.
- `app/index.tsx` — placeholder "App del paciente — próximamente".
- `app.json` — scheme `plataformanutri`, bundleId `pe.plataformanutri.app`,
  splash color `#10b981`, plugins `expo-router`, `typedRoutes: true`.
- `metro.config.js` — `watchFolders` extendido al workspace root,
  `disableHierarchicalLookup` — config necesaria para que Metro resuelva
  paquetes locales del monorepo.
- `react` y `react-dom` pinneados a `18.3.1`; sin pantallas de producto
  construidas.

### `packages/types` (`src/index.ts`)

Tipos del dominio compartido: `Goal`, `Gender`, `MealType`, `PatientContext`,
`FoodContext`, `PlanRequest`, `PlanItemDraft`, `PlanMealDraft`, `PlanDraft`.

### `packages/agents`

- `src/index.ts` — reexporta los 4 agentes.
- `src/plan-generator.ts` — **implementado**. Usa `@anthropic-ai/sdk`, modelo
  `claude-sonnet-4-6`, system prompt en castellano neutro con 8 reglas
  inquebrantables, schema JSON estricto. Fallback `buildStubPlan` con
  Mifflin-St Jeor (`bmr = 10w + 6.25h - 5a + (male?5:-161)`, TDEE × 1.4) y
  reparto 25/35/30/10 cuando no hay `ANTHROPIC_API_KEY`.
- `src/onboarding-agent.ts` — stub, throw `"not implemented yet (Fase 2)"`.
- `src/progress-analyst.ts` — stub, throw `"not implemented yet (Fase 3)"`.
- `src/recipe-assistant.ts` — stub, throw `"not implemented yet (Fase 3)"`.
- `src/shared/index.ts` — vacío, reservado para cliente Anthropic compartido y
  helpers de `agent_conversations`/`agent_messages`/`agent_actions`.

### `packages/integrations/daily-coach`

Scaffold con `Error("not implemented (Fase 2)")` en `client.ts` y `webhook.ts`.
`types.ts` define los contratos `DailyCoachPatientContext` y
`DailyCoachEvent` (4 tipos: `meal_logged`, `alert_raised`,
`question_answered`, `measurement_reported`). `README.md` describe el contrato
HMAC y los endpoints saliente/entrante.

### `supabase/migrations/` — **6 migraciones**

- `0001_initial_schema.sql` — esquema con **19 tablas**, índices, triggers
  `updated_at`, función `handle_new_professional` (condicional al metadata) y
  RLS para todas las tablas.
- `0002_professionals_trigger.sql` — función `handle_new_user` con
  `SECURITY DEFINER` que inserta en `professionals` al crear el usuario, y
  **backfill** para usuarios pre-existentes. Esta es la versión operativa del
  trigger; el de `0001` es defensivo y solo se dispara si el metadata trae
  `user_type=professional`.
- `0003_seed_peruvian_foods.sql` — ~60 alimentos peruanos públicos
  (`professional_id IS NULL`). Crea índice único parcial `uq_foods_public_name`
  para idempotencia.
- `0004_public_professional_view.sql` — view `professional_public_profiles` +
  RPC `find_professional_by_slug` (`SECURITY DEFINER`) para la página pública
  `/n/[slug]`. Grant a `anon` y `authenticated`.
- `0005_seed_more_peruvian_foods.sql` — ~160 alimentos más.
- `0006_appointments_and_availability.sql` — **tabla número 20**
  `professional_availability` (con check de weekday 0-6 y slot 10-240 min),
  RPC `find_available_slots(p_slug, p_days_ahead)` que genera slots libres en
  timezone `America/Lima` usando `make_interval`, y RPC
  `book_appointment_by_slug(...)` para reservar sin auth.
- `0007_daily_coach_fields.sql` — agrega a `patients` cuatro columnas que
  pide el contrato del Daily Coach: `lesions`, `supplements_authorized`,
  `supplements_prohibited`, `process_stage`. Todas opcionales, free text.
  No agrega tabla nueva.

**Total: 20 tablas + 1 view + 3 RPCs públicas + 2 triggers de auth.**

`supabase/functions/.gitkeep` — carpeta vacía reservada para Edge Functions.

`schema.sql` (en raíz) — copia legacy del esquema, **no es la fuente de
verdad**. La fuente son las migraciones.

---

## 3. Decisiones de diseño tomadas

- **Mercado y posicionamiento:** SaaS para nutricionistas en Perú, alternativa
  más barata y mejor que Almendra.io (conversado).
- **Comunicación WhatsApp-first:** el canal principal con pacientes será
  WhatsApp (conversado). Aún no implementado.
- **Pagos con Yape/Culqi (PEN) + Stripe (USD internacional):** pasarela local
  peruana en lugar de solo Stripe/PayPal (conversado). Aún no implementado.
- **Agentes de IA (Claude):** 4 agentes internos planificados —
  *onboarding*, *plan-generator*, *progress-analyst*, *recipe-assistant*. El
  **Daily Coach** se trata como **integración EXTERNA** porque el dueño ya lo
  desarrolló por separado (conversado).
- **Backend = Supabase:** Postgres + Auth + RLS + SSR, en lugar de un backend
  propio (conversado). Razón: velocidad para una sola persona construyendo.
- **Monorepo Next.js + Expo:** web y móvil comparten paquetes (conversado).
- **Nomenclatura de llaves Supabase moderna:**
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) en lugar de la
  vieja "anon key", y `SUPABASE_SECRET_KEY` en lugar de "service_role". La
  secret key **no se usa todavía** y debe quedarse solo en servidor
  (conversado).
- **Diseño visual:** se **descartó** el glassmorphism cian sugerido por la
  skill de UI/UX. Se eligió plano/minimalista estilo Linear / Cal.com, fuente
  **Inter** (vía `next/font/google`) y acento **verde menta `#10B981`**
  (conversado).
- **Orden de construcción:** primero la landing, después Supabase, después
  dashboard del profesional, después página pública de reservas (conversado +
  evidente en git log).
- **Patrón de manejo de error en server actions:** todas usan
  `redirect("/ruta?error=<mensaje>")` y la página lee `searchParams.error` para
  mostrar el mensaje con `role="alert"`. Convención uniforme en todo el
  dashboard.
- **RLS estricto + RPCs `SECURITY DEFINER` puntuales:** los datos sensibles
  se aíslan por `auth.uid()`; lo que la página pública necesita se expone solo
  vía RPCs con `SECURITY DEFINER` y `set search_path = public`. Decisión no
  documentada explícitamente — inferida del patrón.

---

## 4. Features implementados (con archivos reales y qué se probó)

- **Scaffold del monorepo** — pnpm workspaces, `apps/web` (Next.js) y
  `apps/mobile` (Expo). Probado: arranca local con HTTP 200 (conversado).
- **Landing page** — 7 secciones en `components/landing/*`. Probado: render
  visual. **No probado:** copy final (en `pricing.tsx` los precios actuales
  son S/0 / S/59 / S/99 / S/149 — confirmar si quedan así).
- **Integración Supabase SSR** — 3 clientes (`server.ts`, `client.ts`,
  `middleware.ts`) + `middleware.ts` raíz con refresh de sesión y
  redirecciones. Probado: typecheck limpio; la app distingue logueado / no
  logueado.
- **Esquema de base de datos** — 20 tablas + 1 view migradas. Probado: las
  migraciones se aplicaron en orden y el dashboard lee/escribe sin error en
  flujo normal.
- **Flujo de auth completo** — signup, login, callback (PKCE + OTP +
  fallback), confirm-email, trigger `handle_new_user` con backfill. Probado
  parcialmente (apareció el error `missing_code`, que era de configuración —
  ver §7).
- **Dashboard del profesional** — home con 3 stats, sidebar con 7 secciones
  activas. Probado: typecheck limpio. **Por verificar:** comportamiento real
  con datos en cada sección.
- **Pacientes (CRUD completo)** — `dashboard/patients/*` con list, new, [id]
  (ficha clínica con bloques de salud y preferencias), edit, archivar,
  reactivar. Probado: navegación previa al cierre.
- **Mediciones** — `dashboard/patients/[id]/measurements/page.tsx` con
  formulario para 6 métricas, sparkline SVG, eliminación individual.
- **Planes alimenticios IA** — `dashboard/patients/[id]/plans/new`:
  formulario; `plans/actions.ts` invoca `planGenerator.generatePlan`, persiste
  `meal_plans` + `meals` + `meal_items` y registra `agent_actions`. Sin
  `ANTHROPIC_API_KEY` cae al stub local con plantilla "Plan inicial — N kcal".
- **Catálogo de alimentos** — `dashboard/foods/*` con búsqueda + filtro por
  categoría, CRUD de alimentos propios del profesional. Catálogo público de
  ~220 alimentos peruanos pre-cargado (migraciones 0003 y 0005).
- **Packs comerciales** — CRUD de `packages` con precio en PEN. Botón
  "generar link de pago" deshabilitado a la espera de `CULQI_SECRET_KEY`.
- **Citas** — list de próximas y pasadas, transiciones de estado (scheduled →
  confirmed/completed/canceled), `convertGuestToPatient` que toma un invitado
  de una reserva pública y crea el paciente.
- **Settings del profesional** — perfil, slug público (normalizado a
  kebab-case sin diacríticos), disponibilidad por día de la semana (replaza
  todas las filas del profesional al guardar), bloque suscripción stub.
- **Página pública `/n/[slug]`** — perfil del profesional + slots libres en
  los próximos 14 días + formulario de reserva sin auth. Las RPCs filtran por
  `public_slug` y validan el slot contra availability + appointments
  existentes.
- **Export PDF del plan** — `/api/plans/[planId]/pdf` renderiza con
  `@react-pdf/renderer` y entrega el buffer con `Content-Disposition: inline`.
  Componente en `components/plan-pdf.tsx` con tipografía Helvetica y branding.
- **Integración Daily Coach — capa servidor lista.** La Plataforma expone
  `GET /api/patients/by-phone/{phone_e164}` y `POST /api/events` para que el
  servicio externo del DC los consuma (auth con `X-Service-Token`,
  bypass RLS vía service-role). Tipos del contrato y `DailyCoachClient`
  (Plataforma → DC) implementados en `@plataforma-nutri/integrations-daily-coach`.
  Cliente Python de referencia para el repo del DC en
  `packages/integrations/daily-coach/examples/python_client.py`. **Falta:**
  conectar el cliente desde Server Actions del dashboard cuando el nutri
  cambia un plan, edita una ficha o quiere mandar un mensaje proactivo.

---

## 5. Features discutidos pero NO implementados

- Integración real con **WhatsApp Cloud API** (conversado). Tabla
  `whatsapp_messages` existe; envío y recepción no.
- Pagos reales con **Culqi / Yape**. Tablas `packages`,
  `package_purchases` existen; integración con la pasarela no. UI con stubs.
- **Stripe** (suscripción del profesional). Vars en `.env.example`; integración
  no.
- **3 de los 4 agentes IA:** `onboarding-agent`, `progress-analyst`,
  `recipe-assistant` son stubs que lanzan `"not implemented yet (Fase 2/3)"`.
- **Sincronización Daily Coach:** el contrato y los endpoints HTTP de la
  Plataforma están listos (ver §4). **Falta el wiring desde la UI** del
  dashboard — cuándo llamar a `DailyCoachClient.sendPlan` /
  `reloadPatient` / `sendMessage` desde Server Actions. Hoy nadie lo
  invoca.
- **App móvil:** scaffold sí, pantallas de producto no.
- **Resend** (emails transaccionales). Var en `.env.example`; integración no.
- **Copy final de la landing:** los precios (S/0 / 59 / 99 / 149) y el texto
  general son los actuales — falta confirmar si quedan así (conversado).

---

## 6. Validaciones y manejo de errores

### 6.a. Validaciones que SÍ existen

- **Registro:** contraseña mínima 8 caracteres
  (`apps/web/app/(auth)/signup/actions.ts:18`); validación nativa HTML
  `required` y `type="email"` en el form.
- **Server action signIn** redirige `/login?error=...` cuando falta correo o
  contraseña, o cuando Supabase devuelve error
  (`apps/web/app/(auth)/login/actions.ts:13` y `:27`).
- **Middleware de sesión:** redirige según haya o no sesión, preservando
  `?next=` (`apps/web/lib/supabase/middleware.ts:51-63`).
- **Auth callback:** maneja errores de `exchangeCodeForSession` y `verifyOtp`
  redirigiendo a `/login?error=...`
  (`apps/web/app/auth/callback/route.ts:20` y `:35`).
- **`createPatient` y `updatePatient`** validan `full_name` no vacío y filtran
  `goal`/`gender` contra sets de valores válidos
  (`apps/web/app/(dashboard)/dashboard/patients/new/actions.ts:8-15` y
  `apps/web/app/(dashboard)/dashboard/patients/[id]/actions.ts:9-16`).
- **`createMeasurement`** exige al menos un valor numérico o una nota
  (`apps/web/app/(dashboard)/dashboard/patients/[id]/actions.ts:131-148`).
- **`createFood` / `updateFood`** validan nombre, categoría contra set y
  calorías obligatorias
  (`apps/web/app/(dashboard)/dashboard/foods/actions.ts:65-83`).
- **`book_appointment_by_slug` (RPC)** valida nombre ≥ 2 chars, formato email
  con regex `^[^@]+@[^@]+\.[^@]+$`, que el slot esté dentro de
  `professional_availability` y libre de citas previas
  (`supabase/migrations/0006_appointments_and_availability.sql:146-186`).
- **`saveAvailability`** descarta tramos donde `start >= end`
  (`apps/web/app/(dashboard)/dashboard/settings/availability-actions.ts:43`).
- **Generación de plan IA:** extracción robusta de JSON (acepta fenced
  ` ```json `), parseo defensivo de cada campo con `Number()`/`String()`
  (`packages/agents/src/plan-generator.ts:142-201`).
- **RLS:** políticas definidas para las 20 tablas en `0001` + `0006`. **Por
  verificar** con dos cuentas distintas que aíslan los datos.
- **Manejo de error visible en login/signup:** las páginas renderizan un
  `<p role="alert">` con el mensaje cuando viene `?error=` en searchParams
  (login `page.tsx:54`, signup `page.tsx:66`).
- **Plan Generator sin API key:** la UI de `dashboard/patients/[id]/plans/new`
  muestra un banner "Modo plantilla local" cuando `ANTHROPIC_API_KEY` no está
  definido (`page.tsx:64`).

### 6.b. Validaciones que FALTAN o son riesgo conocido

- **Falta sanity check al boot** sobre `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Los clientes usan `!` (non-null
  assertion); si faltan, fallarán en runtime con un error opaco de
  `@supabase/ssr`. **Por verificar** qué error exacto se muestra al usuario.
- **Validación de formato de correo** más estricta en signup. Hoy se delega al
  `type="email"` del input y a Supabase.
- **Deduplicación de pacientes** — no hay constraint único sobre
  `(professional_id, email)` ni similar. Dos pacientes con mismo correo se
  crean sin advertencia.
- **Aislamiento RLS probado con dos cuentas** — falta correr el test
  end-to-end.
- **Rate limiting propio:** se depende del rate limit de Supabase Auth. El
  correo de confirmación del plan free **sí** tiene un límite muy bajo (ver
  §7).
- **Estados de carga en navegación cliente** — los Server Components no
  muestran skeleton; depende del rendering streamed de Next. En transiciones
  largas (p. ej. generar plan IA) el form action queda "pendiente" sin
  feedback visual explícito.
- **Timeouts y reintentos** para futuras llamadas a WhatsApp, Culqi y la API
  de Claude. **No aplica todavía** para los features integrados (Anthropic
  está adentro de un server action; un timeout corto sería deseable).
- **Idempotencia de booking:** la RPC `book_appointment_by_slug` valida que no
  exista una cita con `scheduled_at` exacto, pero no es un `UNIQUE` constraint
  — una carrera podría meter dos. Riesgo bajo por volumen actual.
- **Validación del slug público al guardar settings** — solo se normaliza, no
  se verifica unicidad antes del UPDATE (la BD tiene `unique` en
  `professionals.public_slug`; el error de Postgres se muestra como string
  crudo si choca).

---

## 7. Edge cases y bugs conocidos

- **BUG histórico "se cuelga al ir a pacientes":** al cierre de la sesión
  anterior, el dashboard de pacientes no estaba construido y el sidebar
  apuntaba a una ruta inexistente. **Probablemente resuelto por construcción**
  — todas las rutas `dashboard/patients/*` existen en el repo. **Por verificar
  en runtime** con un usuario real.
- **`missing_code` / `access_denied` en login:** **no era un bug de código.**
  Faltaba configurar en Supabase → Authentication → URL Configuration el
  **Site URL** y los **Redirect URLs** (`http://localhost:3000` y
  `http://localhost:3000/auth/callback`). Pendiente de completar en cada
  proyecto Supabase nuevo.
- **`email rate exceeded`:** el correo integrado de Supabase free tiene un
  límite muy pequeño por hora. Workaround para desarrollo: Authentication →
  Sign In / Providers → Email → apagar "Confirm email" → Save y probar login
  directo. **Decisión pendiente** para producción (usar SMTP propio: Resend
  está ya en `.env.example`).
- **Conflicto `@types/react` v18 vs v19:** Expo (RN 0.76) jalaba
  `@types/react@18` y rompía el typecheck de Next 15 (que necesita v19).
  **RESUELTO** fijando `@types/react` a `19.2.15` y `@types/react-dom` a
  `19.2.3` vía `pnpm.overrides` en el `package.json` raíz.
- **`schema.sql` raíz desincronizado.** Existe una copia legacy
  (`schema.sql`, ~27 KB) que **no se aplica**; las migraciones reales están en
  `supabase/migrations/`. No tocar `schema.sql` esperando que tenga efecto.
- **Render del PDF** con `@react-pdf/renderer`: hay que mantenerlo en
  `serverExternalPackages` (`next.config.ts`) o el build de Next rompe.
- **`secondsExternalPackages` y Edge runtime:** la ruta del PDF corre en Node
  por defecto. **No mover** `/api/plans/[planId]/pdf` a Edge sin verificar
  compatibilidad de `@react-pdf/renderer`.

---

## 8. Estado de la aplicación (dónde vive cada cosa)

> **Diferencia clave con un bot Python:** aquí el estado **no vive en RAM** en
> diccionarios. Vive en **Postgres (Supabase)** y en cookies de sesión.
> Reiniciar el dev server **no** borra datos.

- **Datos persistentes (Postgres / Supabase):** las 20 tablas + la view.
  Sobreviven a reinicios y despliegues. Es la fuente de verdad.
- **Sesión de autenticación:** en **cookies httpOnly**, manejadas por
  `@supabase/ssr` y refrescadas en cada request por el middleware. Sobrevive a
  recargas del navegador; expira según la config de Supabase.
- **Server Components** leen datos por request con
  `lib/supabase/server.ts` (sin estado compartido entre usuarios).
- **Client Components** (`SidebarNav` es el único hoy) usan
  `lib/supabase/client.ts` solo para llamadas al borde, no para estado global.
- **Server Actions** no mantienen estado; sus errores se persisten como
  `?error=` en la URL y se renderizan al recargar la página.
- **Qué se pierde al reiniciar el dev server:** nada de los datos del usuario;
  solo el caché de Next.js (`.next/`) y el estado en memoria del proceso de
  desarrollo. Las cookies del navegador sobreviven.
- **Variables de entorno** (`apps/web/.env.local`): se cargan al arrancar;
  cambiarlas requiere reiniciar el dev server. Las variables `NEXT_PUBLIC_*`
  van al bundle del cliente; las demás (sin prefijo) solo al servidor.

---

## 9. Dependencias externas y particularidades

- **Supabase** (Auth, Postgres, RLS, SSR).
  - Llaves: `NEXT_PUBLIC_SUPABASE_URL` y
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` son **públicas** (van al bundle
    del cliente, es seguro). `SUPABASE_SECRET_KEY` es **secreta**, solo
    servidor, **nunca** con prefijo `NEXT_PUBLIC_` ni en código de cliente.
    Hoy la secret key no se usa.
  - Proyecto recomendado en región **São Paulo** (latencia desde Perú).
  - Email confirmation **desactivado** en dev (ver §7).
  - Límite conocido: correo de confirmación del plan free es muy bajo.
  - El URL del proyecto y la publishable key viven en `apps/web/.env.local`
    (gitignored).
- **Anthropic API.** Modelo `claude-sonnet-4-6` para Plan Generator. Sin
  `ANTHROPIC_API_KEY` cae al stub local; con la key llama a la API real.
- **Vercel** — destino de despliegue planificado para la web. Aún no
  desplegado.
- **WhatsApp Cloud API (Meta)** — planificado. Vars `WHATSAPP_*` en
  `.env.example`. No integrado.
- **Culqi / Yape (Perú) + Stripe (internacional)** — planificados. Vars en
  `.env.example`. No integrados.
- **Resend** — planificado para emails transaccionales. No integrado.
- **Daily Coach (servicio externo)** — Python 3 + FastAPI + Twilio + Claude
  API. Contrato confirmado contra el dueño y documentado en
  `packages/integrations/daily-coach/README.md`. La Plataforma expone para el
  DC: `GET /api/patients/by-phone/{phone}` y `POST /api/events` (los dos
  protegidos con `X-Service-Token` y bypassan RLS vía `SUPABASE_SECRET_KEY`).
  El DC expone para la Plataforma: `/coach/send-message`,
  `/coach/reload-patient/{id}`, `/coach/send-plan/{id}` (consumidos por
  `DailyCoachClient`). Eventos identificados como
  `agent_type = 'daily_coach_external'` en `agent_conversations` y como
  `source = 'daily_coach'` en `meal_logs` / `measurements`.
- **Particularidad de tooling:** `@types/react` fijado a `19.2.15` vía
  `pnpm.overrides`. No quitar sin entender por qué está (ver §7).
- **`.npmrc`:** `shamefully-hoist=true` + `auto-install-peers=true`.
  Necesarios para que Expo y `@react-pdf/renderer` resuelvan sus peers desde
  el `node_modules` raíz.

---

## 10. Próximos pasos pendientes

> Aproximadamente en orden, refrescados a partir del estado real del código.

1. **Verificar en runtime el bug "se cuelga al ir a pacientes"** y confirmar
   que está resuelto por construcción.
2. **Completar config de Supabase Auth** en cada proyecto nuevo: Site URL y
   Redirect URLs (`http://localhost:3000` y
   `http://localhost:3000/auth/callback`).
3. **Probar aislamiento RLS con dos cuentas** distintas (es la deuda de
   testing más importante).
4. **Conectar Anthropic real:** poner `ANTHROPIC_API_KEY` en
   `apps/web/.env.local` y validar que el Plan Generator IA produce JSON
   parseable de extremo a extremo.
5. **Reemplazar el copy provisional de la landing** y confirmar pricing real.
6. **Integración WhatsApp Cloud API** (envío y webhook entrante).
7. **Pagos Culqi / Yape** (link de pago para `packages`, webhook a
   `package_purchases`).
8. **Agentes IA restantes**: onboarding (Fase 2), progress-analyst y
   recipe-assistant (Fase 3).
9. **Cliente y webhook del Daily Coach** según contrato del README.
10. **App móvil** (Expo): primeras pantallas para el paciente.
11. **Stripe** para suscripción del profesional.
12. **Resend** para emails transaccionales (incluido el de confirmación de
    cuenta).
13. **Desplegar** (Vercel + Supabase) cuando todo lo anterior esté listo.

---

## 11. Preguntas abiertas para el equipo

- **Nombre final del producto:** hoy se usa "Plataforma Nutri" como
  placeholder. ¿Cuál es el nombre definitivo?
- **Pricing real:** la landing tiene S/0 / S/59 / S/99 / S/149.
  ¿Son los precios definitivos?
- **Licencia del repo:** ¿privado? ¿alguna licencia open source? (afecta el
  README).
- **Daily Coach:** el contrato del README está como propuesta. ¿Es lo que el
  servicio externo ya espera, o hay que ajustarlo?
- **Proveedor SMTP en producción:** Resend está en `.env.example`. ¿Se usa
  Resend o se cambia?
- **Momento del despliegue:** ¿cuándo se mueve de local a Vercel?
- **Texto/contenido final** de la landing y de las plantillas de email.
- **Política de timezone:** las RPCs asumen `America/Lima`. ¿Internacionalizar
  a futuro o queda hardcoded para Perú?

---

## 12. Convenciones de código observadas

- **Lenguaje:** TypeScript estricto en todo el monorepo
  (`tsconfig.base.json` con `noUncheckedIndexedAccess` y `noImplicitOverride`).
- **Next.js App Router:** Server Components por defecto; `"use client"` solo
  donde hay interactividad (`SidebarNav`). Routing basado en archivos.
- **Route groups en paréntesis:** `(auth)/` y `(dashboard)/` agrupan layouts
  sin añadir segmento al URL. Las secciones del dashboard viven en
  `(dashboard)/dashboard/*` — los paréntesis no agregan path.
- **Server Actions con redirect:** patrón uniforme `redirect("/ruta?error=...")`
  para errores; `revalidatePath` antes del redirect cuando hay mutación.
- **Patrón Supabase SSR:** separación `server.ts` / `client.ts` /
  `middleware.ts`. Usar el cliente correcto según el contexto.
- **Estilos:** Tailwind utility-first + componentes de shadcn/ui en
  `components/ui/`. Tokens HSL en `globals.css`.
- **Tipografía:** Inter vía `next/font/google`, expuesta como CSS var
  `--font-sans`. Acento `hsl(160 84% 39%)` ≈ `#10B981`.
- **Variables de entorno:** prefijo `NEXT_PUBLIC_` solo para lo que puede ir
  al cliente; los secretos **nunca** llevan ese prefijo.
- **UI en español, castellano neutro (sin voseo).**
- **Commits frecuentes como puntos de guardado** (conversado).
- **Idempotencia en migraciones:** las seeds usan `insert ... values ...`
  apoyado en un índice único parcial sobre `name` del catálogo público. Las
  RPCs se borran y recrean con `drop function if exists`.

---

## Apéndice — Restricciones de seguridad (importantes, mantener)

- **Contraseña de la base de datos de Supabase:** es solo del dueño. No se
  pega en Claude Code ni se comparte con nadie. Se usa muy de vez en cuando.
- **`SUPABASE_SECRET_KEY` / service_role:** no se copia a ningún lado, no va
  en código de cliente, no lleva prefijo `NEXT_PUBLIC_`.
- **Solo se usa la publishable key** (pública) en el cliente.
- **Cero credenciales, tokens o secretos** en archivos commiteados. Todo va en
  `.env.local` (gitignored); en docs se usan placeholders.
- **Las cuentas las crea el dueño** (Supabase, Vercel, etc.), no se automatiza
  la creación de cuentas.
- **RPCs `SECURITY DEFINER`** (`handle_new_user`, `find_professional_by_slug`,
  `find_available_slots`, `book_appointment_by_slug`) tienen `set search_path
  = public` para evitar escalado por shadowing de schemas. Mantener esta
  cláusula al editar.

---

## Rediseño visual KCAELUM v8 (jun 2026)

Rediseño completo del visual a la dirección **v8** (cream `#F5EFE4` + verde
botánico `#1F4E3D`, Big Shoulders / Inter Tight / Geist / Geist Mono). Spec en
`docs/reference/kcaelum-visual-v8.html` y `docs/design-system.md`. Marca
renombrada a **KCAELUM NUTRITION** (wordmark "Kcaelum"). Además se agregaron
features nuevas: workflow de consulta (5 pasos, 4 tipos), onboarding
asincrónico del paciente (mobile + desktop), dashboard de finanzas, y
personalización per-nutri (tema, accent, fuente, sedes, tarifas, plantillas).

### Migraciones nuevas — aplicar EN ORDEN en el SQL Editor de Supabase

1. `0028_professional_branding_extended.sql` — columnas de branding en `professionals`.
2. `0029_professional_locations_and_pricing.sql` — `professional_locations` + métodos/tarifas.
3. `0030_questionnaire_templates_and_responses.sql` — cuestionarios + onboarding + RPCs públicas.
4. `0031_communication_templates.sql` — `whatsapp_templates` + seed.
5. `0032_consultations.sql` — consultas (enums + tabla).
6. `0033_payments.sql` — pagos.

Todas idempotentes, con RLS por `professional_id`. El código nuevo lee columnas
y tablas de estas migraciones de forma **tolerante** (si aún no están
aplicadas, Supabase devuelve `error` y la UI cae a defaults sin reventar), pero
la funcionalidad completa requiere aplicarlas.

---

## Mejoras UX del form de paciente (Lote 2, jun 2026)

Lote de UX del formulario de paciente. La idea estructural: separar **crear**
(form mínimo: nombre + WhatsApp + email + fecha de nacimiento + género) de
**editar** (form completo con todos los campos), con un modal post-creación que
ofrece seguir por cuestionario de WhatsApp, primera consulta o completar la
ficha. Se agregó teléfono internacional con bandera (`<PhoneInput />`, emite
E.164), validaciones inline (email, DNI/CE/pasaporte) y aviso de abandono con
cambios sin guardar.

**Campos nuevos del paciente** — migración `0061_patient_new_fields.sql` (10
columnas nullable + índice por documento): `occupation`, `document_type`/
`document_number`, `insurance_type`, `referral_source`,
`emergency_contact_name`/`_phone`/`_relation`, `civil_status`,
`preferred_language`. Aplicar en Supabase → SQL Editor.

Patrones reutilizables en `docs/form-patterns.md`; detalle del lote en
`docs/reports/mejoras-ux-form-paciente.md`. Dependencias nuevas en `apps/web`:
`react-international-phone`, `libphonenumber-js`.

---

## Lote 15 — fixes de consulta + ficha (2026-06-24)

Decisiones tomadas (turbo, sin bloquear por ambigüedad):

- **bug #1 / altura por medición:** `measurements` no tenía `height_cm`; se
  agregó vía migración `0073_measurement_height_cm.sql`. El paso de mediciones
  captura la talla, el action la persiste tolerante (reintenta sin la columna si
  la migración no está) y propaga el último valor a `patients.height_cm` para
  que IMC/ICT en la ficha usen la talla actualizada.
- **bug #2 / IMC:** se deriva al renderizar (no se guarda columna). Badge OMS
  con bandas adultos (<18.5 bajo peso · 18.5–24.9 normal · 25–29.9 sobrepeso ·
  ≥30 obesidad).
- **bug #7 / % grasa auto:** `AnthropometryFields` ya calculaba % grasa por
  pliegues; ahora lo vuelca en vivo al input `body_fat_percent` (antes requería
  click en "Usar"). En modo fórmula (Deurenberg/CUN-BAE) el input es read-only y
  React revierte el autofill, así que no interfiere.
- **bug #7 / masa muscular:** NO se autocalcula. No hay fórmula antropométrica
  con fundamento en el repo (las ecuaciones tipo Lee requieren más datos o
  bioimpedancia). El campo queda manual para no fabricar un número clínico. Si
  más adelante se agrega bioimpedancia, conectar ahí.
- **bug #8 / fórmula por paciente:** `patients.body_fat_formula` (migración
  `0072`). Hay DOS niveles: el método global del profesional
  (`professionals.body_fat_method`, 0056, set acotado por su CHECK) y la fórmula
  por paciente (0072, superset con Durnin-Womersley, Faulkner y Carter). Si el
  paciente tiene fórmula propia, manda sobre la del profesional. En
  `lib/anthropometry/body-fat.ts` el array `PROFESSIONAL_BODY_FAT_METHODS` filtra
  lo que ve el profesional en Ajustes (para no violar el CHECK 0056), mientras
  `PATIENT_BODY_FAT_FORMULAS` alimenta el selector de la ficha. Fórmulas nuevas
  documentadas con cita y con tests en `tests/anthropometry/body-fat.test.ts`.

## Armador de Planes v2 (lotes A–F)

Refactor del armador hacia el mockup `docs/reference/mockups/kcaelum-plan-builder-v2.html`.
Carpeta nueva `apps/web/components/dashboard/plan-builder/`. Migraciones `0077`
(builder_format, targets override, macros_mode, base, multi-semana) y `0078`
(builder_content jsonb + diet_preset), **aditivas**, no tocan `format` legacy ni
destruyen planes.

- **Arquitectura stateless:** `/plans/new` (wizard) recoge formato + base + targets
  + macros + dieta y navega a `/plans/builder?format=…&kcal=…&p/c/g=…&macros_mode=…&diet_preset=…`.
  El shell del builder lee todo desde searchParams (no hay estado global).
- **5 builders** en `plan-builder/`: `matriz-intercambios` (comidas×grupos INTA),
  `builder-flexible` (equivalencias custom del profesional, mig 0065),
  `builder-estricto` (grilla 7 días, día libre, copiar día → grid en `builder_content`),
  `builder-texto` (prosa por sección, sin macros), `builder-ia` (reusa
  `plan-generator`, stub local sin API key). Todos serializan a un hidden
  `plan_blob` que persiste `saveBuilderV2` (meals/meal_items) — contrato intacto.
- **Intercambios v1 → v2:** el `PlanBuilder` viejo se movió a
  `plan-builder/builder-intercambios.tsx` (rename tracked) y quedó como fuente de
  tipos (`ExchangeGroup`, etc.); lo reexporta `index.ts`. El shell ya NO lo usa
  (la matriz lo reemplaza); es candidato a limpieza (2 warnings de lint
  pre-existentes: `foodById` sin uso + dep de useMemo).
- **Regresión asumida (flujo IA viejo):** `/plans/new` ya no genera el plan IA
  directo ni precarga modo deportivo (`?mode=athlete`). Eso vive ahora en
  `BuilderIA`. `generateAndSavePlan` sigue en `plans/actions.ts`. **TODO:**
  reintegrar `mode=athlete` (defaults por deporte) al BuilderIA.
- **Diferenciales:** validador clínico ampliado con avisos por condición
  (diabetes, gastritis, HTA, embarazo, anemia, celíaco) desde
  `medical_conditions`/`allergies`; multi-semana con preview de kcal por semana
  (lineal/ondulada/plateau) en el sidebar; 8 dietas 1-click en el wizard (lista
  del mockup) que ajustan macros + setean `diet_preset`.
- **Ya existían, no se duplicaron:** lista de compras peruana
  (`lib/plans/shopping-list.ts` + `/plans/[planId]/shopping`) y co-creación con
  paciente (share tokens, mig 0027, `share-actions.ts`). **TODO Lote futuro:**
  toggle de plan colaborativo dentro del builder + vista de comentarios por comida.
- **Pendiente Bruno:** aplicar `0077` y `0078` en Supabase SQL Editor; verificar
  los 5 builders en runtime; afinar copy de los 8 presets; filtrado real del
  catálogo por preset de dieta (hoy el preset es marca + ajuste de macros).
---

## Perfil v3 + Antropometría avanzada (branch `perfil-antropometria-v3`)

Pulido del perfil del paciente y antropometría estilo Almendra (lotes A/B/C).
Corrió en worktree paralelo a `PROMPT-fix-consultas-batch-15.md`.

### Lote A — limpieza visual
- Botón WhatsApp de la cabecera (`QuickSendButton`) pasó del verde brillante
  `#25D366` al verde botánico de marca `bg-[var(--accent)]` (hover `#173E30`).
  Jerarquía: Iniciar consulta = primaria (negro), WhatsApp = secundaria de marca.
- Se quitó el botón "Mensaje" del riel lateral (`patient-profile-card.tsx`,
  prop `messageHref` eliminada) — el chat ya cubre eso.
- Tab Notas reducida a solo el Historial (`notes-timeline.tsx`: se quitó el
  composer "Nota interna" y sus props `notes`/`addNote`; en `page.tsx` se quitó
  el form de WhatsApp y la sección "Nota de la ficha").
- Breadcrumb y tabs sticky bajo el header global (h-16): breadcrumb
  `sticky top-16 z-40`, tabs `sticky top-[6.5rem] z-30` (offset = header +
  breadcrumb). El cambio en `patient-tabs.tsx` va marcado con `// v3:` por ser
  archivo que también toca el batch-15 (merge cuidadoso).

### Lote B — antropometría avanzada (mig 0079)
- `0079_antropometria_avanzada.sql`: columnas derivadas en `measurements`
  (agua corporal, FM/FFM/LBM/residual, ICA, ICC, peso ideal/corregido) + índice
  `measurements_patient_date_idx`.
- `lib/anthropometry/calculations.ts`: Watson (TBW), Boer (LBM), masa residual
  Würch/ISAK, ICA (Ashwell), ICC (OMS 2008), peso ideal (Lorentz/Hamwi/Broca/
  Devine), peso corregido (Wilkens), IMC/clasificación OMS. Cada fórmula citada.
  `computeAnthroDerived` deja en NULL lo que no se puede derivar.
- `saveConsultationMeasurement` (consultations/actions.ts, marcado `// v3:`)
  persiste los derivados tras el INSERT (lee sexo/edad/talla de la ficha).
  Tolerante a 42703 si las migraciones no están aplicadas.
- `lib/anthropometry/history.ts`: normaliza filas crudas a `AnthroPoint[]`,
  prefiere el derivado persistido y, si falta, lo recalcula al vuelo (la UI
  funciona aunque 0079/0080 no estén aplicadas).
- Componentes (SVG nativo, **no Recharts** — no está en el bundle y se evita
  añadir dependencia): `bmi-chart.tsx` (zonas OMS como polígonos peso×talla),
  `weight-evolution-chart.tsx` (área con range picker + footer de métricas),
  `antropometria-comparativa.tsx` (tabla 5 fechas con flechas ▲/▼ por contexto
  clínico). Integrados en la tab Mediciones del perfil.

### Lote C — diferenciales (mig 0080)
- `0080_somatotipo_heath_carter.sql`: componentes Heath-Carter + coords en
  `measurements`; selector `patients.lean_mass_formula`.
- `lib/anthropometry/somatotype.ts`: endo/meso/ecto, `somatochartCoords`,
  clasificador de las 13 categorías del manual Heath-Carter (2002),
  `computeSomatotype`. Reusa la idea de `lib/somatotype.ts` (que sigue usándose
  en consulta) pero añade coords + 13 zonas. El somatotipo también se persiste
  al guardar la medición (consultations/actions.ts) y se recalcula al vuelo en
  `history.ts`.
- `lib/anthropometry/muscle-mass.ts`: **decisión de alcance** — se implementan
  Boer/James/Hume (masa magra) + Lee 2000/Matiegka 1921 (masa muscular), todas
  citadas y reproducibles con la antropometría que se captura hoy. Se
  **descartaron `doupe` y `kim`** del prompt original: Kim (2002) es un método
  DXA (no antropométrico) y Doupe (1997) pide variables no recogidas. Por eso el
  CHECK de la migración 0080 y el selector solo listan las 5 implementadas.
  Matiegka usa 3 sitios (brazo/muslo/pantorrilla) porque no se captura el pliegue
  del antebrazo → resultado orientativo (comentado en el módulo).
- Componentes: `somatocarta.tsx` (XY con regiones de dominancia, histórico y
  punto del paciente; fronteras de las 13 zonas **aproximadas** — la categoría
  exacta sale de `classifySomatotype`), `skinfold-sparklines.tsx` (6 pliegues
  con sparkline + Δ vs anterior), `muscle-mass-card.tsx` (valor + selector de
  fórmula que autoenvía la server action `setLeanMassFormula`).

### Pendiente de Bruno
- Aplicar `0079` y `0080` en Supabase SQL Editor.
- Verificar visualmente la tab Antropometría con un paciente con mediciones
  completas (pliegues + diámetros óseos + perímetros).
- Validar con un nutricionista la clasificación de somatotipo (las coords límite
  de las 13 zonas pueden requerir afinarse) y la aproximación de Matiegka.
- Typecheck del monorepo: `packages/integrations/daily-coach` falla por falta de
  `@types/node` (pre-existente, ajeno a este lote); `apps/web` typecheck limpio.

## Pulido form de paciente + edición inline (lote "form-paciente-pulido")

Cinco issues que detectó Bruno auditando el form y el perfil. Decisiones:

- **Form de paciente (edición) = identidad + ajustes, no clínica.** Se quitaron
  del `patient-form.tsx` los datos antropométricos (peso inicial, altura, peso
  objetivo, motivación) y la sección clínica (alergias, condiciones médicas,
  medicamentos, le gustan / no le gustan). Quedan: identidad, objetivos (chips),
  fórmula de % grasa, tipo de seguro y notas internas. **Las columnas siguen en
  BD**; solo dejaron de leerse/escribirse desde este form (se retiraron del
  payload de `updatePatient` para **no pisar los históricos con null**). Se
  editan en Mediciones/Antropometría y en la consulta (anamnesis) / Ficha
  clínica. El form de **crear** (`patient-create-form.tsx`) ya era mínimo.

- **DateField mejorado en vez de un `date-input.tsx` nuevo.** El prompt pedía un
  componente nuevo, pero el form ya usaba `components/ui/date-field.tsx`, que ya
  hacía máscara-on-blur, validación y calendario. Se le añadió: (1) auto-formato
  en vivo al teclear 8 dígitos pegados (`12031997` → `12/03/1997`; si el usuario
  escribe separadores se respeta su formato para ISO/dd-mm-aaaa) y (2) selector
  rápido de año por década (click en el título del calendario). Evita duplicar.

- **Edición inline en el perfil (Lote C).** `updatePatientField(id, field, value)`
  en `[id]/inline-edit-actions.ts` con **allowlist** estricta (identidad, ajustes
  técnicos, objetivo, origen); cualquier campo fuera de la lista se rechaza.
  Componente `InlineEditField` (lectura ↔ edición, tipos text/textarea/number/
  select/date/chips) que al guardar pide confirmación con `ConfirmDialog`
  ("¿Modificar este campo?") y muestra toast en éxito. Aplicado a la card
  **Objetivo** (chips) en Resumen y a **Datos personales** (fecha, género,
  WhatsApp, correo, peso objetivo, fuente) en la tab Ficha clínica. Los datos
  **clínicos no son editables inline** en Resumen: `FichaClinicaSummary` ya
  enlaza "Ver completa →" al tab Ficha clínica.

- **Huérfano:** `components/dashboard/patients/objetivo-card.tsx` quedó sin uso
  (reemplazado por `objetivo-card-editable.tsx`); se dejó por si se reusa, se
  puede borrar en una limpieza posterior.

## Perfil paciente Lote 2 (lote "perfil-lote2", jun 2026)

Reorganización del perfil del paciente. Seis issues de Bruno. Decisiones:

- **Tabs = paneles, no rutas.** El prompt asumía rutas `…/[id]/estilo-vida/`,
  pero el perfil arma sus tabs como un array `PatientTab[]` en
  `[id]/page.tsx` (paneles client-side en `patient-tabs.tsx`). Se siguió ese
  patrón: las tabs nuevas son paneles, no segmentos de URL. Orden final de
  tabs: Resumen → Ficha clínica → **Estilo de vida** → **Hábitos alimenticios**
  → Mediciones → Reportes → Adherencia → Planes → Galería → Chat → Notas.

- **`InlineEditField` ahora tiene `confirmOnSave`** (default `true`). Campos
  clínicos sensibles (alergias, condiciones, medicamentos, fecha de nacimiento)
  confirman con `ConfirmDialog`; los simples (email, teléfono, ocupación,
  origen, estilo de vida, preferencias) guardan directo + toast.

- **Datos personales = franja ancha** (`datos-personales-editable.tsx`), grilla
  de 7 campos inline: edad (edita `birth_date`, sensible), género, fecha de
  nacimiento (sensible), **teléfono** (mapea a la columna `phone`; WhatsApp
  vive aparte), email, ocupación, **origen** (antes "Fuente", solo cambió la
  label; sigue siendo `referral_source`). Se quitaron de la franja Objetivo y
  Peso objetivo (el objetivo se edita en su card del Resumen).

- **Salud inline con confirmación** (`salud-editable.tsx`): alergias,
  condiciones médicas, medicamentos. Perfil deportivo **NO** se tocó (mantiene
  su botón Editar + modal porque sus 6 campos son interdependientes).

- **Tab Estilo de vida** (`estilo-vida-panel.tsx`): estrés, actividad física,
  deporte, horas/calidad de sueño, alcohol, tabaco, suplementos. Inline directo.
  Se quitó la sección read-only duplicada de "Estilo de vida" de Ficha clínica.

- **Tab Hábitos alimenticios** (`habitos-alimenticios-panel.tsx`): sub-tabs
  **Preferencias** (le gustan / no le gustan / restricciones, inline) +
  **FFQ** (reusa `FfqView`, solo lectura). Se eliminó la tab FFQ standalone y
  la card "Preferencias alimentarias" de Ficha clínica. `ffq-view.tsx` no se
  borró: se reusa dentro de Hábitos.

- **Tab Indicaciones eliminada** del perfil: las indicaciones son de plan, no de
  paciente, y viven en cada plan (PDF/HTML). La tabla `plan_indications` y el
  feature por plan quedan intactos.

- **Allowlist de `updatePatientField` extendida**: + clínicos (allergies,
  medical_conditions, medications), preferencias (food_preferences,
  food_dislikes, **food_restrictions** nueva), estilo de vida (activity_level,
  **sport_activity** nueva, sleep_hours, sleep_quality, stress_level,
  alcohol_frequency, tobacco_frequency, supplements_authorized) y occupation.
  Los enums de estilo de vida se guardan como texto libre (la UI restringe las
  opciones con `select`); las columnas en `patients` son `text`/`numeric`.

- **Migración `0081_patient_sport_activity.sql`** (aditiva): columnas
  `sport_activity` y `food_restrictions` en `patients`. **Pendiente de aplicar
  en Supabase** — las queries son tolerantes (`select *` + cast), así que la UI
  no rompe si aún no está; los dos campos saldrán "—" hasta aplicarla.

- **Lote D (recorte del card sticky)** se hizo con `overflow-x-clip` en el
  wrapper del riel sticky. No se pudo clipar el root ni el grid porque los
  bleeds `-mx-8` de breadcrumb/tabs llegan justo al borde de `<main>` y se
  recortarían (rompería el full-bleed). **Requiere confirmación visual de
  Bruno** en el perfil de Catalina/Lucio con scroll.

## Antropometría v4-fixes (lote "antropometria-lote3-v4-fixes", jun 2026)

Aplicación parcial del prompt `PROMPT-antropometria-lote3-v4-fixes.md`. Ese
prompt asumía la "tabla unificada" del mockup v3/v4 (secciones colapsables,
inline-edit, toggle de edición histórica, popups, selector de fórmula) **ya
implementada en main**, pero esa tabla **nunca se construyó** (el
`PROMPT-...-FULL-archive.md` que la levanta tampoco se ejecutó). Lo que existe
hoy en la tab Antropometría del perfil es el `antropometria-comparativa.tsx`
del Lote B: una tabla plana de ~15 indicadores × últimas 5 fechas. Por eso solo
se aplicaron los fixes que tienen sustrato real en el código:

- **`lib/anthropometry/indicator-meta.ts` (nuevo).** Fuente de verdad de la
  deseabilidad clínica por indicador: `INDICATOR_META` (`higherIsBetter:
  boolean | null`) + helper `arrowState(delta, higherIsBetter) →
  'good'|'bad'|'neutral'`. Decisión v4: agua corporal, masa residual, peso
  ideal/corregido, talla y somatotipo son **neutros** (`null`); IMC, peso,
  % grasa, cintura, ICA, ICC, masa grasa y los 9 pliegues ISAK son
  `false` (bajar deseable); masa magra y masa libre de grasa son `true`.
- **`antropometria-comparativa.tsx`.** Refactor: las flechas ahora colorean
  por **deseabilidad clínica** (`arrowState` + `INDICATOR_META`) y no por el
  signo del delta. La flecha sigue siendo direccional (▲/▼/●); solo cambia el
  color (verde/rojo/gris). Cambio de comportamiento vs. el Lote B: agua
  corporal e índices porcentuales sin contexto pasan de "verde si sube" a
  **gris (neutro)**. `thead` con `sticky top-0 z-[5] bg-surface`.
- **`reportes/compare/page.tsx`.** Reemplazado el `#B45309` hardcodeado (×2:
  delta desfavorable y banda "vigilancia") por el ámbar único v8 `#B08D2E`
  (token `--warn`).

**Fixes del prompt NO aplicables hoy (N/A — sin sustrato en el código):**
- #3 tags clínicos vs neutros + quitar `--info`: el comparativa no tiene tags y
  `--info`/`#1F6F7E` no existen en `apps/web`.
- #4 edición histórica de un solo mecanismo: no hay inline-edit, modal ni toggle
  en este componente.
- #6 charts con serie verde / ámbar reservado: ningún chart de la tab pinta la
  serie en ámbar (ya usan `var(--accent)`).
Quedarán cubiertos si/cuando se ejecute el `PROMPT-...-FULL-archive.md` (la
tabla unificada completa).

**TODO próximo lote (punto #7 del prompt, no implementado):**
- **Mobile**: la tabla ancha no sobrevive en pantallas chicas. Patrón sugerido:
  cada indicador = card vertical, scroll horizontal solo en las columnas de
  fecha.
- **Talla / IMC**: agregar chevron + detalle expandible (al menos IMC merece su
  escalera de rangos) para no romper el patrón de fila expandible del mockup.
- **Última columna**: `white-space:nowrap` para que valor + flecha + tag no se
  partan en dos líneas en anchos medios.

**Pendiente de Bruno**: confirmar visualmente en el perfil de Catalina/Lucio que
una caída de masa magra / masa libre de grasa se ve en **rojo**, y que el header
de fechas queda fijo al scrollear.

## Antropometría Lote 3 — FULL-archive (jun 2026)

Ejecución del `PROMPT-antropometria-lote3-FULL-archive.md`. Ese prompt es un
plan **desactualizado** (de la era del mockup v3): apunta a archivos equivocados
(`measurements/page.tsx` standalone en vez de la tab del perfil), usa nombres de
columna inexistentes (`tricep_mm`, `humerus_biepicondylar_cm` — los reales son
`*_skinfold_mm` / `*_diameter_cm`, ver `components/dashboard/measurements/
shared.ts`), pide "unificar Mediciones + Comparativa" (ya unificadas en
`antropometria-comparativa.tsx`) y **7 fórmulas de masa magra** cuando el CHECK
de la migración 0080 solo admite **5** (`doupe`/`kim` quedaron fuera a propósito).
Por eso NO se construyó la "tabla unificada con secciones colapsables" del
mockup: se implementaron las piezas genuinamente ausentes sobre las superficies
reales, decididas con Bruno (cards de fórmula para ambos selectores, inline-edit
en el perfil).

- **Lote B — tooltips de fórmula** (`feat(formula-info)`):
  - `lib/anthropometry/formula-info.ts` (nuevo): `FORMULA_INFO` keyeado por
    `IndicatorKey` (integra sin mapeo con `indicator-meta.ts`); resuelve las
    variantes porcentuales a su masa de origen. Solo describe fórmulas ya
    validadas, no recalcula.
  - `antropometria/indicator-popup.tsx` (nuevo): client headless sin deps,
    hover/foco + tap, cierra por click-fuera/Escape, portal. Underline punteado.
  - `antropometria-comparativa.tsx`: envuelve el label de cada fila con el popup;
    nuevo prop opcional `sex` (rango de referencia por sexo).
- **Lote C — selector visual de fórmula (cards)** (`feat(antropometria-l3)`):
  - `lib/anthropometry/formula-catalog.ts` (nuevo): adaptador `FormulaCard` que
    unifica ambos catálogos SIN duplicar metadatos (los toma de `body-fat.ts`
    `BODY_FAT_METHOD_META`/`requiredSkinfolds` y de `muscle-mass.ts`); traduce
    `SkinfoldKey` → columna de `measurements` para el chequeo cumple/faltan.
  - `muscle-mass.ts`: `LEAN_MASS_FORMULAS` enriquecido (description/bestFor/
    reference/requiredMeasures), additivo.
  - `antropometria/formula-selector.tsx` (nuevo): cards con chips verde/ámbar de
    medidas disponibles, "mejor para", estado "● Cumple / ⚠ Faltan", confirm.
  - `actions.ts`: `setBodyFatFormula` (réplica de `setLeanMassFormula`).
  - `page.tsx`: reemplaza la `MuscleMassCard` (dropdown, **borrada**) por dos
    `FormulaSelector` (% grasa + masa magra).
- **Lote A — tabla de mediciones editable** (`feat(mediciones-detalle)`):
  - `measurements/inline-edit-actions.ts` (nuevo): `updateMeasurementField` con
    allowlist (no edita derivados); tras editar una base recalcula los derivados
    0079 con `computeAnthroDerived` y **anula el somatotipo persistido (0080)**
    para que el read lo recalcule fresco. Tolerante si faltan columnas.
  - `antropometria/measurements-editor.tsx` (nuevo): client con fila expandible
    (chevron), detalle agrupado (básicas, perímetros, 11 pliegues, diámetros,
    derivados read-only) e inline-edit con toast vía `useToast`.
  - `page.tsx`: arma `editorRows`/`derivedByRow` desde `anthroRows`/`anthroHistory`
    y wirea el editor en el panel de mediciones.

**Limitaciones conocidas (v1):**
- El inline-edit recalcula los derivados de la migración 0079 pero **no**
  re-deriva `body_fat_percent` a partir de los pliegues (eso vive en el paso de
  mediciones de la consulta con la fórmula del paciente). Editar un pliegue suelto
  no mueve la masa grasa hasta que se reingrese el % grasa.
- Cambiar la fórmula activa (Lote C) aplica a las **próximas** mediciones; no
  recalcula retroactivamente todas las existentes (igual que el flujo previo).
- No se implementó el toggle "Editar medidas pasadas" ni el safeguard de >7 días:
  el edit es directo (decisión: las mediciones son numéricas y se corrigen mucho).

**Pendiente de Bruno (manual):** abrir el perfil de Catalina/Lucio → tab
Mediciones → expandir una fila, editar un pliegue y ver el toast + derivados
recalculados; hover/tap en "ICA" de la comparativa → tooltip; "Cambiar" en el
selector de % grasa → cards con estado cumple/faltan.

## Antropometría Lote 3.5 — fixes finales (jun 2026)

Cierre de las 3 limitaciones que dejó el Lote 3. No toca fórmulas validadas
(`body-fat.ts`, `calculations.ts`, `muscle-mass.ts`, `somatotype.ts`): solo las
invoca. Sin migraciones nuevas.

- **Bloque 1 — re-derivar `body_fat_percent` al editar pliegues.** En
  `measurements/inline-edit-actions.ts` (`updateMeasurementField`): si el campo
  editado es un pliegue ISAK, se recalcula `body_fat_percent` con la fórmula del
  paciente (`patients.body_fat_formula`) **antes** de recalcular los derivados
  0079, manteniendo el loop sincronizado. Helper puro compartido
  `lib/anthropometry/body-fat-recalc.ts` (`bodyFatFromSkinfolds` + mapeo
  columna→clave de `Skinfolds`, `SKINFOLD_SELECT`). Si faltan los pliegues que la
  fórmula requiere, se deja el valor previo (no falla).

- **Bloque 2 — recálculo retroactivo al cambiar fórmula.**
  `measurements/formula-actions.ts`: `changePatientBodyFatFormula` persiste la
  fórmula y recalcula `body_fat_percent` + derivados 0079 de **todas** las
  mediciones (las que no tienen los pliegues requeridos se saltan sin romper el
  batch); devuelve `{ recalculated: N }`. `changePatientLeanMassFormula` solo
  persiste (la masa magra hoy solo afecta el display). El `<FormulaSelector />`
  pasó de `<form action>` + `window.confirm` a invocar la acción directo con
  `useConfirm` (texto retroactivo), loader "Recalculando N…" y toast final.
  Reemplaza los wrappers `setBodyFatFormulaAction`/`setLeanMassFormulaAction` de
  `page.tsx`.

- **Bloque 3 — toggle "Editar medidas pasadas" + safeguard >7 días.** En
  `measurements-editor.tsx`: toggle global en la toolbar (`unlockOld`, no
  persiste). Las mediciones de más de 7 días quedan bloqueadas (click → toast,
  no entra en edit, celda atenuada); con el toggle activo se editan con la celda
  marcada en ámbar (`--warn` / `--warn-tint`) y candado abierto en el header de
  la fila. La tabla es por filas expandibles (no hay toggle "Resumida/Completa"
  como asumía el prompt): el bloqueo se aplicó por fila, no por columna.

**Pendiente de Bruno (manual):** abrir Catalina/Lucio → Mediciones → editar un
pliegue y ver % grasa + derivados cambiar; cambiar la fórmula de % grasa desde
el selector y ver el loader + toast "N mediciones recalculadas"; activar el
toggle y editar una medición de >7 días (celda ámbar).

## Bugs jornada 26 jun — Lote A (9 bugs chicos)

Lote de 9 fixes independientes detectados en producción. No toca antropometría
ni plan builder. Un commit por bloque (`fix(jornada-26jun):` / `feat(...)`).

- **Bloque 1 — botón WhatsApp.** `quick-send-button.tsx`: label por defecto
  "Enviar por WhatsApp" → "WhatsApp" (es el único call site, el header del
  perfil) + `title` tooltip. 
- **Bloque 2 — BmiChart grilla.** `bmi-chart.tsx`: grilla guía (verticales cada
  10 kg, horizontales cada 0.05 m). **Decisión:** se renderea *encima* de las
  bandas (no debajo, como pedía el prompt) porque con `fillOpacity 0.92` debajo
  sería invisible; va bajo el marcador del paciente para no taparlo.
- **Bloque 3 — fade de banners.** Solo el marquee tenía fade real
  (`globals.css .kc-marquee`): de 7%/93% → 8px fijos por lado. El banner de
  progreso del dashboard ya era un `Link` con borde nítido sin `mask-image`
  (nada que quitar).
- **Bloque 4 — finanzas siempre con charts.** `finances/page.tsx`: se eliminó el
  guard `EmptyState`; ahora `FinancesKpis`/`IncomeChart`/`PaymentMethods`
  rendean siempre (manejan data vacía; IncomeChart con hint inline "Aún sin
  datos · registra tu primer pago"; PaymentMethods ya tenía empty state).
- **Bloque 5 — perfil nutri.** Fusión Teléfono+WhatsApp en un solo
  `<PhoneInput>` (ya existía, con bandera). Nuevos `<CountrySelect>` (combobox
  con búsqueda, ISO2) y `<CitySelect>` (dependiente: dropdown 24+ ciudades PE +
  "Otra ciudad…"; entrada libre para otros países), coordinados por
  `ProfileLocationFields` (al cambiar país se resetea la ciudad). Data en
  `lib/geo.ts`. La columna `phone` quedó **deprecada** (el action ya no la
  escribe). **Migración `0082_professional_phone_consolidate.sql`** (one-time,
  idempotente): copia `phone`→`whatsapp_number` donde este último esté vacío.
  *Bruno debe correrla en Supabase.*
- **Bloque 6 — "Tu enlace público".** `public-link-field.tsx`: label
  renombrado + hint en vivo `/n/{slug}`. Columna sigue siendo `public_slug`.
- **Bloque 7 — packs en modal.** `PackageForm` ahora reusa un `<Dialog>` propio
  (`packages/pack-form-modal.tsx`, `NewPackButton`/`EditPackButton`). Nuevas
  actions `createPackageInline`/`updatePackageInline` que **devuelven resultado**
  (sin redirect) para cerrar + toast + `router.refresh()`. Las páginas
  `/packages/new` y `/[id]/edit` siguen vivas como fallback (no se eliminaron).
- **Bloque 8 — agenda clickeable.** `appointments-calendar.tsx`: celdas de hora
  ahora son botones (hover + tooltip "Crear consulta · …"); click abre
  `NewAppointmentModal` (ahora soporta modo controlado + `defaultDate`/
  `defaultTime` + `hideTrigger`) con fecha/hora pre-rellenadas. Click en una
  cita existente navega al perfil del paciente. El calendario se muestra siempre
  (antes solo si había ≥1 cita) para poder crear desde agenda vacía.
- **Bloque 9 — galería slider antes/después.** `photo-comparator.tsx`: divider
  arrastrable con `clip-path` (mouse + touch vía `<input range>` invisible),
  selectores Foto A/B (default más antigua vs. más reciente). Botón "Comparar
  evolución" en `gallery-view.tsx`. **Nota:** el modelo de galería agrupa por
  `tag` (antes/después/progreso…), **no por ángulo** como asumía el prompt; el
  comparador opera sobre dos fotos cualquiera, no por Frente/Perfil/Espalda.

**Pendiente de Bruno (manual):** correr migración 0082 en Supabase; validar en
producción tras push (perfil con campo WhatsApp único + país/ciudad dropdowns,
packs en modal, click en agenda, slider en galería).

## Autoguardado universal (lote "autoguardado-universal", jun 2026)

**Disparador:** Bruno perdió las mediciones de la paciente Madeleine porque el
form de mediciones requería submit explícito ("Guardar y continuar"); al ir
directo a "Finalizar consulta" sin guardar, los inputs quedaron en memoria y se
perdieron. Regla nueva: **nunca dependas del usuario para no perder data**
(patrón Notion/Linear/Google Docs).

### Infraestructura reusable
- `apps/web/lib/hooks/autosave-core.ts` — `AutosaveController`: máquina de
  estados (idle/dirty/saving/saved/error) con debounce, manejo de carrera
  saving↔cambio, `flush()` y `dispose()`. **Sin React**, para testearla en el
  runner `node` de Vitest. Tests: `tests/autosave-core.test.ts` (8).
- `apps/web/lib/hooks/use-autosave.ts` — hook fino que conecta el ciclo de vida
  de React al controlador (flush al desmontar por defecto).
- `apps/web/components/ui/autosave-indicator.tsx` — `<AutosaveIndicator>`:
  píldora mono discreta con los 5 estados; el estado error es clickable
  (reintentar vía `flush`).
- `apps/web/lib/hooks/use-time-ago.ts` — `useTimeAgo` / `formatTimeAgo` (etiqueta
  "hace Xs" viva, refresco cada 15s). Tests: `tests/time-ago.test.ts` (5).
- `apps/web/components/ui/autosave-form.tsx` — `<AutosaveForm>`: envuelve un form
  cuyos campos vienen **server-rendered como children** y les da autoguardado sin
  extraer el markup. Serializa el form con `new FormData(el)` en cada `onChange`.

### Cómo agregar autoguardado a un form nuevo
1. Si el row YA existe (edición): conecta los valores con `useAutosave({ value,
   onSave })` y pinta `<AutosaveIndicator>`. Para forms grandes server-rendered,
   envuelve con `<AutosaveForm autosaveAction={...}>`.
2. La `onSave`/`autosaveAction` debe ser una server action **silenciosa**: sin
   `redirect`, sin `revalidatePath`, que devuelva `{ savedAt }`. Lanza en error
   duro para que el indicador lo muestre.
3. Para tablas con una fila por contexto (p. ej. una medición por consulta), el
   cliente retiene el id devuelto y la action hace INSERT la primera vez y UPDATE
   después (ver `persistMeasurementCore` / `autosaveConsultationMeasurement`).

### Forms migrados a autoguardado (el row existe → edición)
- **Mediciones de consulta** (fix bug Madeleine): `MeasurementsStep` en
  `consultation-workspace.tsx` + `autosaveConsultationMeasurement`. Una sola fila
  de medición por consulta (insert→update reciclando el id).
- **Anamnesis de control** (`followup-anamnesis.tsx`) +
  `autosaveConsultationAnamnesis` — antes NO tenía autosave (gap real).
- **Anamnesis de primera consulta** (`first-consult-anamnesis.tsx`) — migró su
  autosave propio (2s) al hook compartido.
- **Notas + tareas de consulta** (`notes-panel.tsx`) — el `TaskList` migró su
  debounce propio al hook + ganó indicador visible.
- **Editar paciente** (`patient-form.tsx` con prop `autosaveAction`) +
  `autosaveUpdatePatient`.
- **Perfil profesional** (`settings/page.tsx` vía `<AutosaveForm>`) +
  `autosaveProfile` (el slug se guarda aparte y tolera colisión 23505).
- **Ficha clínica** — ya estaba cubierta por `InlineEditField` (click-to-edit con
  persistencia por campo + toast).

En los wizards se eliminó "Guardar y continuar" → "Continuar →" (solo avanza el
paso; el autosave ya persistió). El backstop del finalize (blur + 700ms antes de
`finalize()`) se mantiene por defensa.

### Forms NO migrados (decisiones)
- **Creación pura** (excluidos por diseño: el row no existe hasta el submit):
  nuevo paciente, nuevo pack, nuevo plan, nuevo alimento, signup/login.
- **Pago de consulta** y **Próxima cita** (pasos del wizard): son **commits de
  creación** (INSERT en `payments` / `appointments`). Autoguardarlos con debounce
  crearía pagos/citas duplicados, así que conservan submit explícito ("Registrar
  y continuar →" / "Crear cita…").
- **Editar pack**: vive en un **modal** con submit que cierra al guardar; los
  modales son la excepción documentada.
- **Metadata del plan** (título/descripción/indicaciones): está embebida en
  `PlanEditor` junto al builder de comidas. Como el plan builder tiene su lote
  dedicado, su migración a autoguardado se hace **allí**, no aquí.

**Pendiente de Bruno (manual):** validar en producción — en una consulta nueva,
escribir peso en Mediciones, NO dar Continuar, cambiar de pestaña y volver → el
peso sigue; editar paciente/perfil, cambiar un campo, recargar → persiste; crear
paciente nuevo sigue requiriendo submit (no debe romperse).

---

## Lote B — Tabla unificada de Antropometría (mockup v4) + Bugs #18/#19

**Qué se hizo (30 jun):**

- **Tabla unificada** `antropometria-tabla-unificada.tsx`: reemplaza la vista
  plana `AntropometriaComparativa` en la tab Antropometría del perfil
  (`patients/[id]/page.tsx`). Indicadores en filas, últimas N mediciones en
  columnas, 5 secciones colapsables (básicas / perímetros / pliegues ISAK /
  diámetros óseos / índices), inline-edit por celda de las medidas base,
  derivados read-only, flechas coloreadas por deseabilidad clínica
  (`INDICATOR_META` + `arrowState`), toggle Resumida/Completa, toggle "Editar
  medidas pasadas" (>7 días), detalle expandible por fila (sparkline + clínica
  desde `getFormulaInfo`). Reusa `updateMeasurementField` (bloques 3/4 ya
  existían del lote 3.5) y `IndicatorPopup`.
- **Bug #18** — botón papelera por columna de fecha en la tabla. Nueva action
  `deleteMeasurementInline` (en `measurements/inline-edit-actions.ts`): borra +
  revalida SIN redirect (la `deleteMeasurement` de `actions.ts` redirige a
  `/measurements` y sacaba al usuario del perfil). Confirm dialog + toast.
- **Bug #19** — upload de galería. Causa raíz: el límite por defecto de Server
  Actions en Next 15 (1 MB) rechazaba las fotos de celular (2-8 MB) antes de
  ejecutar el action. Fix: `experimental.serverActions.bodySizeLimit: "12mb"`
  en `next.config.ts` + **compresión en cliente** en `gallery-view.tsx`
  (canvas, reescala a 2000px, JPEG q0.85, respeta EXIF con
  `imageOrientation: "from-image"`). Los errores del action ya se mostraban vía
  el banner `?error=` del perfil.

**Decisiones / desviaciones respecto al mockup:**
- **% grasa es editable** (el mockup lo pinta read-only). Se mantuvo editable
  para no romper el modelo existente (`body_fat_percent` es campo base en
  `EDITABLE_FIELDS`); igual muestra el chip de fórmula activa. Al editar un
  pliegue, el server la re-deriva.
- **Columnas por defecto = 5** (el mockup muestra 3). Prop `maxColumns`.
- **Detalle expandible simplificado**: sparkline propio + bloque clínico de
  `getFormulaInfo`, en vez de los SVG completos del mockup.

**Pendiente para próximo lote (NO hecho acá):**
- **Mobile**: la tabla N-columnas no sobrevive a viewport chico; falta el patrón
  card-vertical.
- **Talla / IMC** sin detalle expandible (IMC merecería su escalera de rangos).
- **Legacy**: `antropometria-comparativa.tsx` sigue en el repo (no se renderiza)
  para rollback; eliminar tras validación. También `MeasurementsEditor` (lista
  vertical) sigue debajo de la tabla unificada en el perfil — es redundante con
  la nueva tabla y puede quitarse una vez validada.

---

## Lote "Consistencia data + pulido UX" (1 jul 2026)

Resuelve los 10 items del análisis profundo de la web. Un commit por bloque
(`fix(...): Bloque N ...`). Sin cambios destructivos; una migración aditiva.

- **Bloque 1 (C2)** — barra sticky de tabs del perfil (`patient-tabs.tsx`) pasa
  a fondo sólido (quita `backdrop-blur` + `/95-/80`) para que los botones del
  toolbar no se vean borrosos al hacer scroll. Header global ya está en z-40 >
  tabs z-30.
- **Bloque 2 (C3)** — la anamnesis de primera consulta ahora captura "Alimentos
  preferidos" y "Alimentos que evita / no le gustan", que se propagan a
  `patients.food_preferences` / `patients.food_dislikes` vía
  `propagateAnamnesisToPatient`. Los defaults se prellenan desde la ficha. Las
  alergias ya se propagaban.
- **Bloque 3 (C1)** — migración `0084_patients_whatsapp_unique.sql` (índice
  único parcial sobre `(professional_id, whatsapp_number)` para activos).
  `createPatient` detecta el 23505 y devuelve el id del paciente existente; el
  form muestra "Ya existe un paciente activo con este WhatsApp" + enlace.
  **Bruno debe correr la query de duplicados y limpiarlos ANTES de aplicar la
  migración** (si hay duplicados activos, el índice falla al crearse).
- **Bloque 4 (M2)** — el inline-edit de la tabla de antropometría propaga
  `height_cm` a `patients.height_cm`. El guardado desde consulta ya lo hacía.
- **Bloque 5 (M1)** — `AnthroSkinfolds` + `SkinfoldSparklines` suman los 3
  pliegues ISAK extra (axilar medial, muslo medial, tórax). Grid ya responsive.
- **Bloque 6 (M3)** — "Últimas notas" del Resumen: las consultas de CONTROL
  guardan la evolución en `anamnesis_text` (no en `internal_notes`), por eso
  solo salía 1 nota. Ahora cada consulta aporta una nota (internal_notes con
  prioridad; anamnesis_text en controles). El inline-edit apunta a la columna
  correcta (whitelist).
- **Bloque 7 (M4/U4)** — dashboard "Necesitan tu atención": solo marca
  adherencia baja si hay plan activo; con plan pero sin logs muestra "Sin data
  de adherencia aún". Card de adherencia del perfil sin plan activo muestra
  mensaje con icono Clock en vez de la línea placeholder.
- **Bloque 8 (U2/U3)** — columna OBJETIVO del listado usa `goals[0]` (query
  tolerante separada) y cae a `formatGoal(goal)` legacy. El card OBJETIVO del
  perfil ya funcionaba.
- **Bloque 9 (U1)** — encabezado del listado más compacto (`space-y-4`, sin
  eyebrow redundante, form de filtros `p-3`).
- **Bloque 10 (G2)** — `PatientTab` acepta `zeroHint`; tabs con contador 0
  (Reportes/Planes/Galería) muestran tooltip explicativo al hover.

**Query informativa de duplicados (correr manual en Supabase antes de 0084):**

```sql
SELECT professional_id, whatsapp_number, COUNT(*) as duplicados,
       array_agg(full_name || ' (' || id || ')') as pacientes
FROM public.patients
WHERE archived_at IS NULL AND whatsapp_number IS NOT NULL
GROUP BY professional_id, whatsapp_number
HAVING COUNT(*) > 1;
```

**Pendiente (backlog futuro):** adherencia como feature real (hoy derivada de
`meal_logs`); auto-extracción con IA de campos clínicos desde notas libres.

---

## Lote "MEGA-FIX exhaustivo" (1 jul 2026)

Resuelve críticos + altos + medios del análisis exhaustivo de la web. 5 bloques,
un commit por bloque. Sin migraciones nuevas.

- **Bloque A (e146418)** — Pacientes: **bug raíz de "Archivar"**: el `<Menu>`
  cerraba (`setOpen(false)` en el contenedor) en el mismo click, desmontando el
  `<form>` antes de que el submit nativo se disparara (y también impedía montar
  el diálogo de eliminar). Ahora el menú solo autocierra al navegar por un
  enlace. Nueva opción "Eliminar paciente" en el kebab (activo/archivado) con
  `DeletePatientDialog` (confirmación por nombre completo) + action
  `deletePatient` (hard delete, valida `professional_id`, cascada FK). Empty
  state propio del tab Archivados.
- **Bloque B (b93753c)** — Data + badges: `formatGoal` único en `lib/utils`
  (home/listado/perfil, prefieren `goals[0]`); badge de objetivo del perfil se
  oculta si no hay objetivo. Badge "Sin contactar +30d" usa `created_at` como
  referencia si nunca se contactó. Badges de adherencia neutrales "Sin data"
  (gris) cuando no hay plan activo/registros. Count "Alertas" del sidebar
  alineado al inbox (`action_type IN ALERT_TYPES`, constante compartida
  `lib/alerts/types`). Card motivación con empty-state. Input del chat
  deshabilitado hasta que el paciente active su portal.
- **Bloque C (43798a4)** — Consulta/antropometría: Paso 2 prefilla peso/%grasa
  con la ÚLTIMA medición (el "72.5" era placeholder). `buildAnthroHistory` solo
  usa la talla de la ficha como fallback para la medición MÁS RECIENTE (las
  históricas sin talla dan IMC "—"). Voseo → imperativo neutro + 404 propio de
  `/n/[slug]`. Scroll-to-top al cambiar de paso. Slider de cumplimiento arranca
  sin respuesta ("—", default null). "Salir" abre diálogo (pausar/descartar/
  volver); nueva action `discardConsultation`.
- **Bloque D (a6ac897)** — Seguridad: helper `assertPatientOwnership` aplicado
  como defensa en profundidad en TODAS las actions de mutación de paciente
  (archivar, reactivar, updatePatient, delete, inline-edit, mediciones, galería,
  notas, chat, deportista, campos propios, tags).
- **Bloque E (e248c5b)** — UX polish: "Mi marca" con autoguardado; banner Packs
  sin `CULQI_SECRET_KEY`; copy de Reportes; filtro "Fuente" de Alimentos a chips;
  calendario con fines de semana + label de horario; eje de meses del hero de
  Finanzas legible; atajos G+L/O/R/T/1; FAB con "Nuevo paciente" y "Nueva cita".

**Decisiones tomadas (ambigüedades):**
- **A2**: la causa real no era la action de archivar (correcta) sino el `<Menu>`;
  se arregló ahí (beneficia a todo dropdown con forms/diálogos). No hizo falta
  migración `archived_at` (la columna ya existe).
- **C6 "Descartar"**: borra solo la fila de `consultations`; las mediciones
  autoguardadas viven en `measurements` y son data clínica real, no se borran.
- **E2**: el "Importar" del listado ya apunta al wizard genérico multi-fuente
  (superset del importador Almendra por-paciente); no se tocó para no romper el
  import masivo.
- **E5**: los filtros "Base de datos" (query al servidor) y "Fuente" (filtro
  cliente) operan en capas distintas; en vez de eliminar uno (rompería la
  búsqueda) se unificó el patrón visual a chips.
- **E9 "Nueva cita"**: enlaza a `/dashboard/appointments` (la agenda no auto-abre
  el modal por searchParam); desde ahí el nutri usa "Agendar".

**No cubierto (para un lote futuro):** integración real de pagos (Culqi/Yape);
merge de fondo de los dos filtros de Alimentos (necesita rework de la búsqueda);
abrir el modal "Agendar" directo desde el FAB (hoy solo navega a la agenda).
