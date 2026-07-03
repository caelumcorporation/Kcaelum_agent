# Handoff — Plataforma Nutri

> **Para vos, próxima sesión de Claude (o desarrollador humano) que va a
> desplegar y afinar este repo.** Este documento te pone al día con lo que
> está hecho, lo que falta, y lo crítico que tenés que saber antes de tocar
> nada. Léelo de principio a fin antes de actuar.

**Fecha del handoff:** 2026-05-26
**Última sesión:** ~3 semanas de trabajo intensivo con Claude Code (modo
asistido + dos modos autónomos largos). Total ~60 commits en `master`.

---

## 1. Qué es Plataforma Nutri

SaaS para **nutricionistas en Perú** (y LATAM). Una alternativa más barata y
mejor a Almendra.io. Tres canales:
- **Dashboard web** para el nutricionista (Next.js 15).
- **App móvil del paciente** (Expo, solo splash todavía).
- **Daily Coach** — bot de WhatsApp del paciente, servicio externo Python
  ya construido por el dueño. La plataforma se integra vía HTTP/webhooks.

**Estado:** funcional end-to-end para el flujo del nutri (CRUD pacientes,
planes IA + manuales, antropometría completa, citas con booking público,
catálogo de ~220 alimentos peruanos, PDF editorial premium, bandeja de
alertas, motor adaptativo v1). **No monetiza todavía** (faltan integraciones
Stripe y Culqi).

---

## 2. Antes de tocar nada — leer estos archivos en orden

Si pudiera elegir un solo orden de lectura para entender este repo:

1. **`README.md`** — quickstart de 4 pasos.
2. **`CLAUDE.md`** (raíz) — guía rápida del repo (~340 líneas): stack,
   arquitectura, estructura de archivos, convenciones, cómo extender.
3. **`docs/handoff-context.md`** — contexto conversacional reconciliado contra
   el código: por qué existen las cosas que existen, bugs históricos,
   decisiones tomadas.
4. **`docs/architecture.md`** — flujo de un request, modelo de datos, las
   ~20 tablas de Supabase.
5. **`docs/integrations.md`** — Supabase, Anthropic, Daily Coach.
6. **`packages/integrations/daily-coach/README.md`** — contrato HTTP completo
   con el Daily Coach (endpoints, autenticación X-Service-Token, payloads).

Si vas a desplegar: leé también `docs/deployment.md` y `docs/troubleshooting.md`.

---

## 3. Stack

| Capa | Tecnología | Versión |
|---|---|---|
| Web | Next.js (App Router) + TypeScript estricto | 15.x |
| Estilos | Tailwind + shadcn/ui | 3.4 / generado |
| Móvil | Expo + expo-router | SDK 52 (solo splash placeholder) |
| Backend | Supabase (Postgres + Auth + RLS + SSR) | `@supabase/ssr` 0.10 |
| IA | Anthropic SDK | `@anthropic-ai/sdk` 0.98 |
| PDF | `@react-pdf/renderer` 4.5 (server-only) | + variable fonts locales |
| Tests | Vitest | 4.x (26 specs verdes) |
| Monorepo | pnpm workspaces | pnpm 9.12 |
| Node | Node | ≥ 20 |

**Pendientes de integración** (variables ya en `.env.example`, sin código que
las consuma todavía): WhatsApp Cloud API, Culqi, Stripe, Resend.

---

## 4. Estado de migraciones de Supabase

Las migraciones viven en `supabase/migrations/`. **Aplicar en orden** en el
SQL Editor de Supabase. El dueño ya las aplicó hasta la **0017** en su
proyecto dev. Para un proyecto nuevo (dev de un nuevo dev, staging, prod):

| # | Archivo | Qué hace | Aditiva? |
|---|---|---|---|
| 0001 | initial_schema.sql | 19 tablas + RLS + triggers fundacionales | — |
| 0002 | professionals_trigger.sql | Crear fila en `professionals` al signup + backfill | sí |
| 0003 | seed_peruvian_foods.sql | ~60 alimentos peruanos | sí (idempotente) |
| 0004 | public_professional_view.sql | RPC `find_professional_by_slug` | sí |
| 0005 | seed_more_peruvian_foods.sql | ~160 alimentos más | sí (idempotente) |
| 0006 | appointments_and_availability.sql | Tabla 20 + RPCs de booking | sí |
| 0007 | daily_coach_fields.sql | `lesions`, `supplements_*`, `process_stage` en patients | sí |
| 0008 | exchange_groups.sql | Tabla `exchange_groups` + `foods.exchange_group_id` + backfill | sí |
| 0009 | anthropometry_fields.sql | 8 pliegues + 5 perímetros en measurements | sí |
| 0010 | professional_branding.sql | `pdf_theme`, `pdf_accent_color`, `pdf_tagline` en professionals | sí |
| 0011 | agent_actions_seen_at.sql | `seen_at` en agent_actions (bandeja de alertas) | sí |
| 0012 | meal_day_type.sql | `has_training_variant` + `meals.day_type` | sí |
| 0013 | meal_scheduled_time.sql | `meals.scheduled_time` | sí |
| 0014 | meal_plans_clinical_notes.sql | `meal_plans.clinical_notes` jsonb | sí |
| 0015 | meal_items_slot_index.sql | `meal_items.slot_index` (alternativas) | sí |
| 0016 | holway_reference_tables.sql | Tabla seed con percentiles Holway | sí |
| 0017 | bone_diameters_for_somatotype.sql | 3 columnas para Heath-Carter | sí |

Total: **17 migraciones, ~20 tablas, ~6 RPCs, 2 triggers críticos
(handle_new_user con backfill, set_updated_at)**. Schema completo viene de la
fuente real (las migraciones), NO de `schema.sql` en la raíz que es legacy
desincronizado — ignoralo.

---

## 5. Variables de entorno

Plantilla completa en `.env.example` (raíz). Copia a `apps/web/.env.local` y
rellená:

### Obligatorias hoy
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — pública, va al bundle
- `NEXT_PUBLIC_APP_URL` (default `http://localhost:3000`)

### Obligatorias para la integración Daily Coach
- `SUPABASE_SECRET_KEY` — server-only, las usan `/api/events` y
  `/api/patients/by-phone/*` para bypassear RLS
- `DAILY_COACH_BASE_URL` — URL del servicio externo
- `DAILY_COACH_SERVICE_TOKEN` — token compartido **idéntico** entre ambos
  repos, va en el header `X-Service-Token`

### Opcional pero recomendada
- `ANTHROPIC_API_KEY` — sin ella, los agentes IA caen a stubs locales

### Reservadas (declaradas en .env.example, sin código que las use todavía)
- `WHATSAPP_*`, `STRIPE_*`, `CULQI_*`, `RESEND_API_KEY`

**Regla de oro:** ninguna variable secreta lleva prefijo `NEXT_PUBLIC_`.

---

## 6. Qué hay vivo en el dashboard

### Rutas del nutri (`/dashboard/*`, todas protegidas por middleware)

- **`/dashboard`** — home con 3 stats (pacientes activos, planes generados,
  citas de la semana).
- **`/dashboard/patients`** — listado + ficha con bloques de:
  - Datos clínicos completos.
  - Última medición + historial.
  - **Adherencia y actividad** (meal_logs últimos 30 días, sparkline de peso
    reportado por Daily Coach, 4 stats, sugerencia del motor adaptativo v1
    cuando aplica).
  - Planes alimenticios del paciente.
  - Formulario "Enviar mensaje por WhatsApp" (solo si tiene `whatsapp_number`).
- **`/dashboard/patients/[id]/measurements`** — historial + form con
  perímetros + 8 pliegues + Σ6 con percentiles Holway + ICC/ICT con badges
  de riesgo + somatotipo Heath-Carter en vivo + selector ISAK 1/2/3.
- **`/dashboard/patients/[id]/plans/new`** — generador IA con calculadora de
  requerimientos pre-cableada (TMB Mifflin-St Jeor + factor actividad +
  macros en % o g/kg).
- **`/dashboard/patients/[id]/plans/builder`** — armador por intercambios
  (sistema ADA, 7 grupos, macros en vivo vs target).
- **`/dashboard/patients/[id]/plans/from-template`** — aplicar plantilla.
- **`/dashboard/patients/[id]/plans/[planId]`** — vista del plan con
  acciones: Editar, Lista de compras, Descargar PDF, Enviar por WhatsApp,
  Duplicar, Guardar como plantilla, Eliminar.
- **`/dashboard/patients/[id]/plans/[planId]/edit`** — editor item por item.
- **`/dashboard/patients/[id]/plans/[planId]/shopping`** — lista de compras
  agrupada por categoría + sugerencia de rotación de proteínas.
- **`/dashboard/templates`** — listado de plantillas.
- **`/dashboard/plans`** — índice global de planes.
- **`/dashboard/appointments`** — citas + acciones (confirmar, completar,
  cancelar, convertir invitado a paciente).
- **`/dashboard/inbox`** — bandeja de alertas del Daily Coach (4 tipos:
  TCA, clínica, suplemento prohibido, cambio de plan) con marcar visto.
- **`/dashboard/foods`** — catálogo público + propios.
- **`/dashboard/packages`** — packs comerciales.
- **`/dashboard/settings`** — perfil + slug público + disponibilidad +
  branding del PDF (tema oscuro/claro, color de acento, tagline).

### Rutas públicas
- **`/`** — landing con copy reposicionado.
- **`/n/[slug]`** — perfil público del nutri + slots de cita libres + booking
  sin auth (vía RPC).
- **`/login`, `/signup`, `/auth/callback`, `/auth/confirm-email`** — auth.

### Endpoints API
- **`/api/plans/[planId]/pdf`** — descarga PDF editorial premium del plan,
  con fuentes Cormorant Garamond + Inter locales, branding del nutri, tema
  oscuro o claro, secciones de portada/macros/comidas/indicaciones clínicas/
  firma, día entreno/descanso, alternativas de intercambio.
- **`/api/patients/by-phone/[phone]`** — consumido por Daily Coach, devuelve
  ficha completa del paciente por número E.164.
- **`/api/events`** — consumido por Daily Coach, ingesta de 7 tipos de
  eventos (conversation_message, meal_logged, weight_logged, 4 alertas).

---

## 7. Lo que está pendiente / lo que necesita arreglo

### Bugs conocidos (mirar antes de tocar)

1. **PDF requiere reinicio de `pnpm dev` después de cambios en
   `plan-pdf.tsx`.** Font.register registra en memoria del proceso y el HMR
   de Next no re-ejecuta side-effects de top-level. Si tocás ese archivo,
   `Ctrl+C` y `pnpm dev` de nuevo, **siempre**. Hay un comentario en el
   código explicándolo.
2. **`pnpm` field deprecation warning** al instalar / typecheck. No es bug:
   el override de `@types/react` está en `package.json` (para pnpm 9) y
   también en `pnpm-workspace.yaml` (para pnpm 10+). Funciona, solo molesta
   visualmente.

### Lo grande que falta para monetizar (Fase 1 MVP del BRIEF.md)

1. **Stripe** — suscripción del profesional. Tabla `subscriptions` lista,
   variables en `.env.example`, sin código todavía. ~1 semana.
2. **Culqi** — cobros al paciente (Yape/Plin/tarjeta). Tabla
   `package_purchases` lista, UI con stubs en `/dashboard/packages`.
   ~1 semana.
3. **Envío real de plan por WhatsApp** — hoy el botón llama a Daily Coach
   (`sendPlan`); falta validar end-to-end con el DC corriendo.

### Lo que queda del BRIEF (post-MVP)

- **App móvil del paciente** (Expo) — solo splash hoy. ~1-2 meses.
- **WhatsApp Cloud API directa** (sin pasar por DC) para mensajes
  iniciados desde la plataforma — opcional, el DC ya cubre el caso.
- **Notificaciones push**.
- **Estadísticas del negocio** del nutri (ingresos del mes, etc.).
- **Recuperación de pacientes inactivos**.
- **Plan Teams** para clínicas.

### Cosas técnicas anotadas para refinar

1. **Sidebar badge dinámico** de alertas pendientes — hoy no muestra
   contador en el sidebar (requeriría fetch en cada navegación).
2. **UI para alternativas de intercambio** (`slot_index`) — modelo + render
   PDF listos, falta exponer en el editor.
3. **Holway por edad consumido desde BD** — la tabla `anthropometry_holway_reference`
   existe con seed; el componente sigue usando el vector hardcoded.
4. **3 pliegues extra de ISAK 3** (axilar medial, muslo medial, tórax) — se
   muestran pero no se persisten. Migración 0018 pendiente si se quieren
   guardar.
5. **UI de los agentes onboarding/progress-analyst/recipe-assistant** —
   implementados a nivel librería, sin pantalla todavía.
6. **Tests de Server Actions** — postergados. Hoy solo cálculos puros
   testeados (Vitest, 26 specs verdes). Ver `docs/testing-strategy.md`.
7. **Validación RLS con dos profesionales** — matriz y checklist en
   `docs/rls-validation.md`, no ejecutada todavía.

### Limpieza pendiente

- **Paciente de prueba** `519ba70c-b39b-46b4-bcf3-92b04606e6d4` ("Test
  Paciente DC") en la BD dev. Borralo con
  `delete from public.patients where id = '519ba70c-...'` (cascade limpia
  todo lo asociado).
- **`schema.sql` en raíz** es legacy desincronizado. Las migraciones son la
  fuente. Se puede borrar.

---

## 8. Despliegue

Plan documentado en `docs/deployment.md`. Resumen:

### Web (Vercel)
1. **Proyecto Supabase de producción** (separado del dev), región
   `sa-east-1` (São Paulo). Aplicar las 17 migraciones en orden en el SQL
   Editor.
2. **Auth → URL Configuration**: Site URL = dominio prod, Redirect URLs =
   `https://tu-dominio.com` + `https://tu-dominio.com/auth/callback`.
3. **Activar "Confirm email"** y configurar SMTP propio (Resend) en
   `Authentication → SMTP Settings`.
4. **Vercel**: import del repo de GitHub, root directory `apps/web`. Build
   detecta Next.js automáticamente; install command si hace falta:
   `cd ../.. && pnpm install`.
5. **Variables de entorno en Vercel** — replicar `apps/web/.env.local` real
   de producción. **Cuidado** con `NEXT_PUBLIC_*` que se incrustan al bundle.
6. **Dominio**: Vercel → Project → Settings → Domains.

### Particularidades a verificar en build
- `@react-pdf/renderer` debe seguir en `serverExternalPackages` en
  `next.config.ts` (sino el bundle rompe).
- Las fuentes en `apps/web/public/fonts/` (4 TTFs, ~3.7 MB) tienen que
  llegar al build. Como `public/` es estándar de Next, debería funcionar
  automáticamente.
- Las RPCs SQL usan timezone `America/Lima` hardcodeado. Si después atendés
  otros países hay que internacionalizar.

### Daily Coach
Es un repo separado, no parte de este. Para que la integración funcione en
producción:
1. Desplegar el Daily Coach (Python/FastAPI) en su propio servicio.
2. En la plataforma: `DAILY_COACH_BASE_URL=https://...` apuntando al deploy
   del DC.
3. `DAILY_COACH_SERVICE_TOKEN` idéntico en ambos repos.
4. En el DC: que apunte a `PLATAFORMA_BASE_URL=https://tu-dominio.com` con
   el mismo `DAILY_COACH_SERVICE_TOKEN`.

Cliente Python de referencia para el DC en
`packages/integrations/daily-coach/examples/python_client.py`.

---

## 9. Decisiones de arquitectura clave

Documentadas en `docs/`:

- **`docs/architecture.md`** — por qué SSR con `@supabase/ssr`, por qué RLS
  estricto, por qué monorepo, modelo de datos completo.
- **`docs/exchange-groups.md`** — por qué los 7 grupos de intercambio como
  tabla normalizada en vez de derivar de category.
- **`docs/state-management.md`** — dónde vive cada pieza de estado (Postgres,
  cookies, Server Components, Server Actions).
- **`docs/adaptive-engine.md`** — método del motor adaptativo v1 (estilo
  MacroFactor: velocidad real vs meta semanal, regla 7700 kcal/kg, cap
  ±300 kcal/día).
- **`docs/testing-strategy.md`** — qué se testea (cálculos puros) y qué no
  (Server Actions completos, postergados).
- **`docs/rls-validation.md`** — matriz de aislamiento esperado por tabla.

---

## 10. Convenciones del código

- **TypeScript estricto**, cero `any`, `noUncheckedIndexedAccess` activo.
- **Server Components por defecto**; `"use client"` solo donde hay
  interactividad.
- **Server Actions con redirect** para errores:
  `redirect("/ruta?error=<msg>")`. Patrón uniforme en todo el dashboard.
  Helper `lib/errors.ts` mapea códigos PG a mensajes legibles.
- **RLS siempre** en toda tabla nueva (`enable row level security` + policy).
  Datos públicos via RPCs `SECURITY DEFINER` con `set search_path = public`.
- **Naming Supabase moderno**: `PUBLISHABLE_KEY` / `SECRET_KEY` (no
  `ANON_KEY` / `SERVICE_ROLE_KEY`).
- **Route groups en paréntesis** (`(auth)/`, `(dashboard)/`) NO agregan
  segmento al URL. El dashboard vive en `(dashboard)/dashboard/*`.
- **UI en castellano neutro, sin voseo.**
- **Migraciones**: numeradas `NNNN_descripcion.sql`, idempotentes con
  seeds (índice único parcial), `drop function if exists` antes de recrear
  RPCs.
- **Commits**: mensaje claro con prefijo (`feat:`, `fix:`, `chore:`,
  `docs:`, `test:`, `refactor:`). Co-Authored-By al final.

---

## 11. Slash commands de Claude Code

Si volvés a usar Claude Code en este repo, hay 3 slash commands listos
(`.claude/commands/`):

- **`/onboard`** — lee CLAUDE.md + handoff + docs y te da resumen.
- **`/update-docs`** — diff contra el último commit que tocó docs y propone
  actualizaciones.
- **`/check-state`** — auditoría read-only: TODOs, rutas o tablas no
  documentadas.

Plus la carpeta `docs/internal/` con los prompts maestros usados para
guiar las sesiones (10 archivos, conservados como referencia histórica).

---

## 12. Qué se hizo en la última sesión (resumen rápido)

**Trabajo:** desde lo fundacional (Paso 1-7 de hacer el repo
autocontenido) hasta dos modos autónomos largos (Lote 1 con Daily Coach
+ Etapa 1-4 del armador clínico; Lote 2 con 23 tareas que cubren editor de
plan, plantillas, duplicar, skeletons, errores amistosos, adherencia, motor
adaptativo, bandeja de alertas, día entreno/descanso, horarios, indicaciones
clínicas, alternativas de slot, los 3 agentes IA restantes, Holway por edad,
somatotipo, tests, SEO).

**Lo último que se cerró:** un 500 al exportar PDF causado por URLs de
jsDelivr/fontsource que devolvían 404. Se descargaron 4 TTFs (variable
fonts) de `github.com/google/fonts` a `apps/web/public/fonts/`, se cambió
`Font.register` para usar paths locales con fallback que cubre tanto
`cwd = monorepo root` como `cwd = apps/web` (relevante para Vercel build).

**Working tree:** limpio, todo commiteado en `master`. Último commit:
`2b7bd32 refactor(pdf): pasar path absoluto al Font.register en vez de Buffer`.

---

## 13. Si te toca afinar algo, hacelo en este orden

1. **Verificar que el PDF funciona** end-to-end. Reiniciar `pnpm dev`, hacer
   signup → crear paciente → generar plan → descargar PDF. Si rompe, mirar
   el log del server y comparar con `docs/troubleshooting.md`.
2. **Aplicar todas las migraciones** si vas a un proyecto Supabase nuevo
   (ver §4).
3. **Limpiar el paciente de prueba** y `schema.sql` si querés repo limpio
   antes de deployar.
4. **Cerrar las 3 integraciones de pago** (Stripe + Culqi + envío real
   WhatsApp) — bloquean monetización.
5. **Deploy a Vercel** + **DNS** + **Auth Site URL en Supabase prod**.

---

## 14. Archivos clave para encontrar cosas rápido

```
CLAUDE.md                          ← guía rápida del repo
README.md                          ← quickstart
HANDOFF-PROXIMA-SESION.md          ← este archivo
BRIEF.md                           ← visión completa del producto
docs/
├── handoff-context.md             ← contexto conversacional
├── architecture.md                ← flujo + modelo de datos
├── integrations.md                ← Supabase + Daily Coach + futuras
├── deployment.md                  ← Vercel + Supabase prod
├── troubleshooting.md             ← 10 errores comunes + fix
├── state-management.md            ← dónde vive cada estado
├── development-workflow.md        ← flujo de trabajo en equipo
├── exchange-groups.md             ← decisión de los 7 grupos
├── adaptive-engine.md             ← método del motor adaptativo
├── testing-strategy.md            ← qué se testea y por qué
├── rls-validation.md              ← matriz RLS + checklist
└── internal/                      ← prompts maestros históricos
supabase/migrations/               ← 17 archivos .sql en orden
apps/web/                          ← Next.js 15
apps/mobile/                       ← Expo (solo splash)
packages/types/                    ← tipos compartidos
packages/agents/                   ← 4 agentes IA (3 con Claude real, 1 con stub)
packages/integrations/daily-coach/ ← contrato + cliente HTTP + ejemplo Python
```

Suerte. Cualquier cosa no clara, leé el `docs/troubleshooting.md` o mirá
los commits — los mensajes son descriptivos y explican el "porqué".
