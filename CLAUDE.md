# CLAUDE.md — Plataforma Nutri

> Si es tu primera vez en este repo, lee también `/docs/handoff-context.md`
> para entender el contexto en que se construyó (decisiones, bugs históricos,
> próximos pasos).

Este archivo es la guía rápida para cualquier Claude Code (o humano) que abra
este repo. Conciso por diseño: lo profundo vive en `/docs/`.

---

## 1. Propósito

**Plataforma Nutri** es un SaaS para **nutricionistas peruanos** (y de LATAM):
gestiona pacientes, ficha clínica, mediciones, planes alimenticios generados
por IA, citas con reserva online vía link público, catálogo curado de
alimentos peruanos y packs comerciales. Apunta a ser una alternativa **más
barata y mejor** a Almendra.io, con WhatsApp como canal principal con
pacientes y cobros locales (Yape/Plin/Culqi).

Estado: web funcional end-to-end para el flujo profesional; integraciones
externas (WhatsApp, pagos reales, 3 de los 4 agentes IA, app móvil) aún
pendientes.

---

## 2. Stack

| Capa | Tecnología | Versión |
|---|---|---|
| Web | Next.js (App Router) + TypeScript | 15.x |
| Estilos | Tailwind + shadcn/ui | 3.4 / generado |
| Móvil | Expo + expo-router | SDK 52 / 4.0 |
| Backend | Supabase (Postgres + Auth + RLS + SSR) | `@supabase/ssr` 0.10 |
| IA | Anthropic SDK | `@anthropic-ai/sdk` 0.98 |
| PDF | `@react-pdf/renderer` (server-only) | 4.5 |
| Monorepo | pnpm workspaces | pnpm 9.12 |
| Node | Node | ≥ 20 |
| Lenguaje | TypeScript estricto (`noUncheckedIndexedAccess`) | 5.6 |

Integraciones planificadas, no implementadas todavía: WhatsApp Cloud API
(Meta), Culqi, Stripe, Resend, Daily Coach (servicio externo).

---

## 3. Arquitectura

```
                ┌──────────────────────────────┐
                │  Navegador (profesional)     │
                │  ó app móvil (paciente)      │
                └───────────────┬──────────────┘
                                │ HTTPS
                ┌───────────────▼──────────────┐
                │  Next.js 15 (apps/web)       │
                │  ─ middleware.ts             │
                │     (refresh sesión + auth)  │
                │  ─ Server Components         │
                │     (lib/supabase/server.ts) │
                │  ─ Server Actions            │
                │  ─ /api/* (PDF render)       │
                └───────────────┬──────────────┘
                                │ HTTPS
                ┌───────────────▼──────────────┐
                │  Supabase                    │
                │  ─ Auth (cookies SSR)        │
                │  ─ Postgres + RLS            │
                │  ─ RPCs SECURITY DEFINER     │
                └──────────────────────────────┘

   ─ ─ ─ ─ ─ ─ ─  futuro  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─

      apps/web ──► WhatsApp Cloud API (Meta)
      apps/web ──► Culqi / Yape / Stripe
      apps/web ──► Anthropic API (resto de agentes)
      apps/web ◄─► Daily Coach (servicio externo, webhooks bidireccionales)
```

Flujo de request típico (Server Component): el navegador pega, el middleware
refresca la sesión vía cookies, el RSC instancia un cliente Supabase server-
side, consulta con RLS aplicado por `auth.uid()`, renderiza HTML y vuelve.

---

## 4. Estructura de archivos

```
plataforma-nutri/
├── CLAUDE.md                       ◄── este archivo
├── README.md                       breve para GitHub
├── BRIEF.md                        visión del producto (extensa)
├── package.json                    pnpm.overrides para @types/react
├── pnpm-workspace.yaml             apps/* + packages/* + packages/integrations/*
├── tsconfig.base.json              TS estricto compartido
├── .env.example                    todas las vars (sin valores)
├── .npmrc                          shamefully-hoist=true
├── .gitignore
│
├── apps/
│   ├── web/                        Next.js 15 — landing + dashboard pro + público
│   │   ├── middleware.ts           wrap de updateSession; protege /dashboard*
│   │   ├── next.config.ts          transpilePackages + serverExternalPackages
│   │   ├── tailwind.config.ts
│   │   ├── app/
│   │   │   ├── layout.tsx          Inter + html lang="es"
│   │   │   ├── page.tsx            landing (7 secciones)
│   │   │   ├── globals.css         tokens HSL — verde menta #10B981
│   │   │   ├── (auth)/             login, signup (server actions)
│   │   │   ├── auth/callback/      PKCE + OTP + fallback
│   │   │   ├── auth/confirm-email/
│   │   │   ├── (dashboard)/dashboard/
│   │   │   │   ├── page.tsx        home con 3 stats
│   │   │   │   ├── patients/       lista, new, [id], edit, measurements, plans
│   │   │   │   ├── plans/          índice global
│   │   │   │   ├── appointments/
│   │   │   │   ├── foods/          catálogo + CRUD propio
│   │   │   │   ├── packages/       packs comerciales
│   │   │   │   └── settings/       perfil + slug + disponibilidad
│   │   │   ├── n/[slug]/           página pública de reservas
│   │   │   └── api/
│   │   │       ├── plans/[planId]/pdf/    render PDF server-only
│   │   │       ├── patients/by-phone/[phone]/  Daily Coach: ficha por teléfono
│   │   │       └── events/                Daily Coach: ingesta de eventos
│   │   ├── components/
│   │   │   ├── landing/            7 secciones
│   │   │   ├── dashboard/          sidebar-nav, patient-form, food-form, package-form
│   │   │   ├── ui/                 shadcn (button, card, input, label, select, table, textarea)
│   │   │   └── plan-pdf.tsx        @react-pdf/renderer
│   │   └── lib/
│   │       ├── supabase/server.ts      cliente RSC
│   │       ├── supabase/client.ts      cliente browser
│   │       ├── supabase/middleware.ts  refresh + redirecciones
│   │       ├── supabase/service.ts     cliente con SUPABASE_SECRET_KEY (bypass RLS, server-only)
│   │       ├── daily-coach/auth.ts     verifica X-Service-Token
│   │       └── utils.ts                cn()
│   │
│   └── mobile/                     Expo SDK 52 — solo splash hoy
│       ├── app/_layout.tsx
│       ├── app/index.tsx           placeholder "próximamente"
│       ├── app.json                scheme plataformanutri
│       └── metro.config.js         watchFolders al workspace root
│
├── packages/
│   ├── types/src/index.ts          Goal, Gender, MealType, *Context, PlanDraft…
│   ├── agents/src/
│   │   ├── index.ts                reexporta los 4 agentes
│   │   ├── plan-generator.ts       IMPLEMENTADO (Anthropic + stub local)
│   │   ├── onboarding-agent.ts     stub Fase 2
│   │   ├── progress-analyst.ts     stub Fase 3
│   │   ├── recipe-assistant.ts     stub Fase 3
│   │   └── shared/                 reservado
│   └── integrations/daily-coach/
│       ├── README.md                          contrato completo (auth, endpoints, eventos)
│       ├── examples/python_client.py          cliente Python para el repo del DC
│       └── src/
│           ├── client.ts                      DailyCoachClient (Plataforma → DC)
│           ├── webhook.ts                     verifyServiceToken
│           ├── types.ts                       PatientCardResponse, DailyCoachEvent, etc.
│           └── index.ts                       reexports
│
└── supabase/
    ├── functions/                  reservado para Edge Functions
    └── migrations/
        ├── 0001_initial_schema.sql        19 tablas + RLS + triggers
        ├── 0002_professionals_trigger.sql handle_new_user + backfill
        ├── 0003_seed_peruvian_foods.sql   ~60 alimentos
        ├── 0004_public_professional_view.sql find_professional_by_slug RPC
        ├── 0005_seed_more_peruvian_foods.sql ~160 alimentos más
        ├── 0006_appointments_and_availability.sql  tabla 20 + 2 RPCs booking
        ├── 0007_daily_coach_fields.sql       columnas lesions/supplements/process_stage en patients
        └── 0008…0033 …                       antropometría, alimentos, recetas, deportista,
                                              indicaciones, share tokens, y rediseño v8:
                                              0028 branding extendido · 0029 sedes+tarifas ·
                                              0030 cuestionarios+onboarding · 0031 plantillas WhatsApp ·
                                              0032 consultas · 0033 pagos
```

---

## 5. Cómo correr en local

Requisitos: Node ≥ 20, pnpm ≥ 9 (`npm install -g pnpm`), una cuenta Supabase.

```bash
# 1. Instalar todas las dependencias del monorepo
pnpm install

# 2. Configurar variables de entorno de la web
cp .env.example apps/web/.env.local
# Editar apps/web/.env.local y rellenar al menos:
#   NEXT_PUBLIC_SUPABASE_URL
#   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 3. Aplicar migraciones en Supabase
#    Abrir SQL Editor del proyecto Supabase y ejecutar EN ORDEN:
#    supabase/migrations/0001_initial_schema.sql
#    supabase/migrations/0002_professionals_trigger.sql
#    supabase/migrations/0003_seed_peruvian_foods.sql
#    supabase/migrations/0004_public_professional_view.sql
#    supabase/migrations/0005_seed_more_peruvian_foods.sql
#    supabase/migrations/0006_appointments_and_availability.sql
#    supabase/migrations/0007_daily_coach_fields.sql

# 4. Configurar Supabase → Authentication → URL Configuration:
#    Site URL:      http://localhost:3000
#    Redirect URLs: http://localhost:3000
#                   http://localhost:3000/auth/callback

# 5. (Recomendado en dev) Authentication → Sign In / Providers → Email
#    apagar "Confirm email" para evitar el rate limit del SMTP free.

# 6. Levantar la web
pnpm dev                     # http://localhost:3000

# 7. Móvil (opcional, solo splash hoy)
pnpm dev:mobile
```

Scripts del monorepo (raíz): `pnpm dev`, `pnpm dev:mobile`, `pnpm build`,
`pnpm lint`, `pnpm typecheck`, `pnpm clean`.

---

## 6. Variables de entorno requeridas

**Obligatorias hoy** (en `apps/web/.env.local`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (pública, va al bundle)
- `NEXT_PUBLIC_APP_URL` (default `http://localhost:3000`)

**Obligatorias si la integración Daily Coach está activa:**

- `SUPABASE_SECRET_KEY` (server-only) — la usan `/api/events` y
  `/api/patients/by-phone/*` para bypassear RLS.
- `DAILY_COACH_SERVICE_TOKEN` — token compartido en ambos repos para
  autenticar las llamadas en cualquier dirección.
- `DAILY_COACH_BASE_URL` — solo la Plataforma la necesita para llamar al
  servicio externo.

**Opcionales hoy** (activan features):

- `ANTHROPIC_API_KEY` — sin esta, el Plan Generator cae a un stub local.

**Reservadas para integraciones planificadas** (declaradas en `.env.example`,
sin código que las use todavía): `WHATSAPP_*`, `STRIPE_*`, `CULQI_*`,
`RESEND_API_KEY`.

**Regla de oro:** ninguna variable secreta lleva prefijo `NEXT_PUBLIC_`.

---

## 7. Estado en runtime

Ver `/docs/state-management.md` para el detalle. Resumen:

- **Postgres** es la fuente de verdad. Las 20 tablas sobreviven a reinicios y
  despliegues.
- **Cookies httpOnly** guardan la sesión de Supabase; el middleware las
  refresca en cada request.
- **Server Components** no tienen estado entre requests. Cada render arma su
  cliente Supabase y consulta de cero.
- **Client Components** (solo `SidebarNav` hoy) no comparten estado global.
- **Server Actions** comunican errores vía `redirect("?error=...")`; nada
  vive en memoria entre invocaciones.
- **Reiniciar `pnpm dev`** solo borra el caché de `.next/` y el proceso Node;
  no toca datos.

---

## 8. Convenciones del código

- **Castellano neutro (sin voseo)** en UI, comentarios y commits.
- **TypeScript estricto.** Cero `any`. `noUncheckedIndexedAccess` activo.
- **Server Components por defecto.** `"use client"` solo donde hay
  interactividad real (estado, eventos, hooks).
- **RLS siempre.** Toda tabla nueva debe tener `enable row level security` y
  al menos una policy. Datos públicos van detrás de una RPC `SECURITY
  DEFINER` con `set search_path = public`.
- **Server Actions:** validar input, `redirect("/ruta?error=<msg>")` en
  fallo, `revalidatePath()` antes del redirect en éxito.
- **Naming Supabase nuevo:** `PUBLISHABLE_KEY` y `SECRET_KEY` (no `ANON_KEY`
  ni `SERVICE_ROLE_KEY`).
- **Route groups en paréntesis** (`(auth)/`, `(dashboard)/`) NO agregan
  segmento al URL. El dashboard vive en `(dashboard)/dashboard/*`, no en
  `(dashboard)/*`.
- **Estilos:** sistema de diseño **KCAELUM v8** (ver `docs/design-system.md`).
  Base cream `#F5EFE4` + acento verde botánico `#1F4E3D`. Tokens hex en
  `globals.css` (v8: `--bg`, `--fg`, `--accent`…; los nombres shadcn son
  alias). Tailwind utility-first + componentes en `components/ui/`. Fuentes:
  Big Shoulders (display), Inter Tight (`font-display-sans`), Geist (body),
  Geist Mono (`font-mono`). Marca: "KCAELUM NUTRITION" (wordmark "Kcaelum").
- **Migraciones:** numeradas `NNNN_descripcion.sql`, idempotentes cuando
  contienen seeds (índice único parcial), `drop function if exists` antes de
  recrear RPCs.

---

## 9. Cómo extender

- **Nueva pantalla del dashboard:** crear directorio bajo
  `(dashboard)/dashboard/<feature>/`. Si tiene mutaciones, separar
  `actions.ts` con `"use server"`. Si necesita layout propio, agregar
  `layout.tsx` ahí.
- **Nuevo componente UI básico:** vive en `components/ui/`. Seguir el patrón
  de `button.tsx` (CVA + `cn()` helper).
- **Nueva tabla / cambio de schema:** nueva migración en
  `supabase/migrations/` con el siguiente número correlativo. Aplicarla en
  Supabase → SQL Editor. Si exporta datos al cliente sin auth, exponer vía
  RPC `SECURITY DEFINER`. **Actualizar también** `packages/types/src/` si el
  tipo se comparte con agentes.
- **Nuevo componente del catálogo de alimentos:** agregar fila a una nueva
  migración seed (no editar las existentes).
- **Nuevo agente IA:** crear archivo en `packages/agents/src/` siguiendo el
  patrón de `plan-generator.ts`. Exportarlo desde `index.ts`. Decidir si
  necesita helpers en `shared/`.
- **Nueva integración externa:** crear paquete bajo
  `packages/integrations/<nombre>/` con `client.ts`, `webhook.ts` y `types.ts`
  si aplica. Documentar contrato en su `README.md`.
- **Activar la app móvil:** crear pantallas en `apps/mobile/app/` siguiendo
  el patrón de expo-router. Reusar tipos de `@plataforma-nutri/types`.

---

## 10. Limitaciones conocidas y TODOs

- **Plan Generator IA** solo está implementado de los 4 agentes; el resto son
  stubs que lanzan `not implemented`.
- **WhatsApp Cloud API** no integrada (tabla `whatsapp_messages` existe, envío
  y webhook no).
- **Pagos reales (Culqi, Stripe)** no integrados; UI muestra stubs.
- **Daily Coach**: contrato definido y endpoints HTTP de la Plataforma
  implementados (`/api/patients/by-phone/*`, `/api/events`); cliente
  `DailyCoachClient` listo; **falta wiring desde la UI** del dashboard
  (cuándo llamar `sendPlan` / `reloadPatient` / `sendMessage` desde Server
  Actions). Ver `packages/integrations/daily-coach/README.md`.
- **App móvil**: solo splash.
- **RLS no validado con dos cuentas** end-to-end.
- **Sin tests automatizados** todavía.
- **Email confirmation** desactivada en dev por rate limit de Supabase free;
  decidir proveedor SMTP para producción (`RESEND_API_KEY` reservado).
- **Slug público** valida con `unique` en BD pero no comprueba antes; los
  errores de Postgres se muestran crudos.
- **`schema.sql`** en raíz es legacy desincronizado; la fuente de verdad son
  las migraciones.

Ver `/docs/handoff-context.md` §10 para la lista priorizada de pasos
siguientes.

---

## 11. Referencias

- **`/docs/handoff-context.md`** — contexto conversacional completo, bugs
  históricos, decisiones, próximos pasos.
- **`/docs/architecture.md`** — flujo detallado de request, auth, modelo de
  datos.
- **`/docs/integrations.md`** — setup de Supabase y futuras integraciones.
- **`/docs/deployment.md`** — estado actual y opciones de producción.
- **`/docs/troubleshooting.md`** — errores frecuentes y cómo resolverlos.
- **`/docs/state-management.md`** — dónde vive cada pieza de estado.
- **`/docs/development-workflow.md`** — cómo trabajar en equipo en este repo.
- **`/BRIEF.md`** — visión completa del producto (mercado, pricing, roadmap).
- **`packages/integrations/daily-coach/README.md`** — contrato de la
  integración externa.
