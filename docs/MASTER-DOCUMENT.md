# KCAELUM Nutrition — Documento Maestro del Proyecto

> **Audiencia**: Claude Design + cualquier herramienta externa que necesite contexto completo del proyecto para colaborar (mockups, copy, planning). No es para Claude Code (ese usa `CLAUDE.md`).
>
> **Última actualización**: durante Lote 4 en ejecución. Bruno = owner único.

---

## 1. 🎯 Resumen ejecutivo del producto

**KCAELUM Nutrition** es un SaaS B2B2C para nutricionistas peruanos (con expansión LATAM como roadmap). Compite directo con **Almendra.io** ofreciendo:

- Plataforma más barata.
- Mejor UX (sistema de diseño propio "v8" — cream + Big Shoulders).
- Foco LATAM: WhatsApp como canal principal con pacientes, cobros locales (Yape / Plin / Culqi).
- 4 agentes IA: Plan Generator (implementado con Claude), onboarding-agent, progress-analyst, recipe-assistant (3 últimos son stubs hoy).
- App móvil planeada (Expo) — hoy solo splash.

**Modelo de negocio**: suscripción mensual del nutricionista. Tickets más altos en planes que incluyen IA + WhatsApp Cloud API + portal del paciente.

**Target del nutri**: profesional independiente o de consultorio chico, 25-50 años, con 30-200 pacientes activos.

**Estado de producción**:
- Web del nutri: **funcional end-to-end** (Lote 3 cerrado + rediseño visual v8 cerrado + Lote 4 cerrando ahora).
- Web del paciente: cuestionario asincrónico de onboarding listo, portal del paciente pendiente (Fase 2A).
- App móvil: pendiente (Fase 2B).
- WhatsApp Cloud API: modo "copiar mensaje" (Lote 4), envío real pendiente.
- Daily Coach: contrato definido, wiring pendiente.

**URL producción**: `nutricion.kcaelum.com`.
**Repo**: `github.com/caelumcorporation/kcaelum_nutrition`.

---

## 2. 🧱 Stack técnico

| Capa | Tecnología | Versión |
|---|---|---|
| Web (nutri + portal paciente futuro) | Next.js (App Router) + TypeScript | 15.5.18 |
| Estilos | Tailwind + shadcn/ui | 3.4 |
| Móvil | Expo + expo-router | SDK 52 / 4.0 |
| Backend | Supabase (Postgres + Auth + RLS + SSR) | `@supabase/ssr` 0.10 |
| IA | Anthropic SDK | `@anthropic-ai/sdk` 0.98 |
| PDF | `@react-pdf/renderer` (server-only) | 4.5 |
| Email | Resend (post-Lote 4) | — |
| Observabilidad | Sentry (post-Lote 4) | — |
| Monorepo | pnpm workspaces | pnpm 9.12 |
| Node | Node | ≥ 20 |
| TypeScript | estricto (`noUncheckedIndexedAccess`) | 5.6 |
| Deploy | Vercel (auto en push a `main`) | — |
| DB hosting | Supabase (Free → Pro al escalar) | — |

**Estructura del monorepo**:
```
plataforma-nutri/
├── apps/
│   ├── web/         Next.js — TODO el frontend (nutri + paciente)
│   └── mobile/      Expo — solo splash hoy
├── packages/
│   ├── types/             Tipos TypeScript compartidos
│   ├── agents/            4 agentes IA (1 implementado, 3 stubs)
│   └── integrations/
│       └── daily-coach/   Cliente del servicio externo
└── supabase/
    └── migrations/        ~43 migraciones SQL
```

---

## 3. 🎨 Sistema de diseño v8 (LOCKED)

Tras 8 iteraciones de mockups con Bruno, el sistema visual está cerrado. **No se rediseña**.

### Tokens (en `apps/web/app/globals.css`)

```css
:root {
  /* Cream theme (default) */
  --bg: #F5EFE4;              /* fondo principal */
  --bg-elevated: #FFFFFF;     /* cards, modales */
  --bg-soft: #FBF7EC;         /* secundario */
  --fg: #1A1714;              /* texto principal */
  --fg-muted: #5C503F;        /* texto secundario */
  --fg-faint: #9A8F76;        /* texto sutil */
  --border: #E5DECE;          /* bordes */
  --border-strong: #D8CFB8;   /* bordes destacados */

  /* Acento verde botánico (override per-nutri en runtime) */
  --accent: #1F4E3D;
  --accent-bright: #2A6B53;
  --accent-glow: rgba(31, 78, 61, 0.10);

  --radius: 8px;
}

.dark {
  /* Tema oscuro opcional per-nutri */
  --bg: #11100E;
  --bg-elevated: #1A1814;
  --bg-soft: #07060A;
  --fg: #EFE9DC;
  --fg-muted: #9C9588;
  --fg-faint: #5C564C;
  --border: #2A2620;
}
```

### Tipografía (registrar con `next/font/google`)

- **Big Shoulders Display 700-900** → headlines de impacto, números display, KPIs, h1 hero.
- **Inter Tight 400-600** → títulos secundarios, h2/h3.
- **Geist 400-500** → body, UI controls, botones, párrafos.
- **Geist Mono 400-500** → eyebrows uppercase, tags, data tabular, breadcrumbs, monoespaciado en general.

### Escala tipográfica

| Elemento | Fuente | Tamaño | Notas |
|---|---|---|---|
| Hero display headline | Big Shoulders 800 | `clamp(56px, 7.5vw, 108px)` | line-height 0.9, letter-spacing -0.025em, UPPERCASE |
| Headline accent word | Big Shoulders 800 | igual al headline | color `--accent` |
| Section title | Inter Tight 600 | `clamp(40px, 5vw, 72px)` | letter-spacing -0.04em |
| Sub | Inter / Geist 400 | 18px | line-height 1.55, max-width 480px |
| Eyebrow pill | Geist Mono 500 | 11px | UPPERCASE, letter-spacing 0.16em, dot pulsing |
| Body | Geist 400 | 16px | line-height 1.6 |
| Data / KPIs | Big Shoulders 800 (60-80px) o Geist Mono 500 (22-28px) | — | depende del contexto |
| Tabla header | Geist Mono 500 | 9px | UPPERCASE letter-spacing 0.18em |
| Botones | Geist 500 | 14px | padding 13px 22px, radius 8px |

### Componentes recurrentes

**Pill eyebrow**:
```html
<div class="pill"><span class="dot"></span> CONTEXTO</div>
```
Inline-flex, gap 10px, mono font, fondo `rgba(31,78,61,0.07)`, color accent, border sutil 1px. El `.dot` con animation pulse 1.5s.

**Card**:
- bg `--bg-elevated`
- border 1px `--border`
- radius 14px
- padding 22-32px
- shadow muy sutil solo en cards destacadas: `0 18px 60px -12px rgba(26,23,20,0.15)`

**Featured card** (highlight, plan vigente, etc.):
- bg `--accent` (verde)
- texto blanco
- mismo radius y shadow

**Botón primary**:
- bg `--fg` o `--accent` según contexto
- text white
- padding 11px 16px
- radius 8px
- hover: bg `--accent-bright`

**Botón secondary**:
- bg `--bg-elevated`
- border 1px `--border-strong`
- color `--fg`
- hover: border `--fg`

**Marquee strip** (entre secciones):
- Fondo dark contrast
- Items mono 11px UPPERCASE letter-spacing 0.4em
- Separados por bullets accent
- Animation scroll 40s linear infinite

**Hero asimétrico** (landing):
- Grid 2 columnas (1fr 1.05fr)
- Left: pill + Big Shoulders headline + Inter sub + 2 botones + meta mono
- Right: dashboard preview card (browser bar + stats + tabla)

**Stepper horizontal** (consulta):
- 5 pasos numerados
- Done: bg accent, texto blanco
- Active: border 2px accent, texto accent
- Pendiente: border 1px sutil, texto faint
- Clickeable (no lineal estricto)

**Quick view cards** (3 cards grandes en dashboard):
- Grid 1.4fr / 1fr / 1fr
- Card 1 featured (plan vigente, color accent)
- Card 2 con sparkline (adherencia)
- Card 3 con KPI grande (antropometría)

### Branding per-nutri (overrides en runtime)

El profesional puede customizar (via Settings → Mi marca):
- `accent_color` (override del verde botánico)
- `app_theme` (cream/dark)
- `display_font` (big-shoulders / fraunces / editorial-new / dm-serif)
- `brand_name`, `logo_url`, `photo_url`
- Subdomain custom

El layout del dashboard lee estos campos y los aplica vía CSS variables inyectadas.

---

## 4. 🗄️ Modelo de datos

### Tablas principales

```sql
professionals (
  id uuid primary key,           -- = auth.users.id (vía trigger handle_new_user)
  email text,
  full_name text,
  cnp text,                       -- Colegio Nutricionistas Perú
  slug text unique,               -- URL pública /n/<slug>
  -- Branding (Lote 3 + Lote 4):
  brand_name text,
  logo_url text,
  photo_url text,
  accent_color text default '#1F4E3D',
  app_theme text default 'cream',
  display_font text default 'big-shoulders',
  subdomain text unique,
  default_video_app text default 'meet',
  default_followup_days int default 30,
  patient_language text default 'es',
  legal_disclaimer text,
  accepted_payment_methods text[] default array['cash','yape','plin'],
  consultation_pricing jsonb default '{"first":150,"control":80,...}',
  onboarded_at timestamptz       -- wizard de bienvenida
)

patients (
  id uuid primary key,
  professional_id uuid not null,  -- vínculo con el nutri
  user_id uuid,                    -- ⚠️ se agrega en Fase 2A
  full_name text,
  email text,
  phone text,
  whatsapp_number text,
  birth_date date,
  gender text,
  initial_weight_kg numeric,
  height_cm numeric,
  target_weight_kg numeric,
  goal text,                      -- enum: lose_weight, gain_muscle, maintain, health, sports
  allergies text,
  medical_conditions text,
  medications text,
  food_preferences text,
  food_dislikes text,
  notes text,                     -- notas del nutri (no visible al paciente)
  archived_at timestamptz,        -- soft-delete
  consent_accepted_at timestamptz
)

plans (
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  title text,
  description text,
  mode text,                      -- 'exchanges','equivalencies','strict','weekly','ai'
  meals jsonb,                    -- estructura completa del plan
  athlete_modules jsonb,          -- modo deportista (Lote 3): 10 protocolos
  total_kcal int,
  macros jsonb,
  is_current boolean,
  share_token text unique,        -- token público para /plan/[token] HTML
  clinical_notes text,
  has_training_variant boolean,
  -- Modo deportista (Lote 3):
  hydration_protocol jsonb,
  sodium_protocol jsonb,
  water_cut jsonb,
  carb_cycling jsonb,
  protein_detail jsonb,
  supplements jsonb,
  micronutrients_target jsonb,
  training_timing jsonb,
  recovery_indicators jsonb,
  body_composition_targets jsonb
)

measurements (
  id uuid primary key,
  patient_id uuid,
  measured_at timestamptz,
  weight_kg, body_fat_percent, muscle_mass_kg,
  waist_cm, hip_cm, arm_cm, neck_cm, thigh_cm, calf_cm, chest_cm, forearm_cm,
  -- Pliegues ISAK (Lote 2):
  triceps_skinfold_mm, subscapular_skinfold_mm, supraspinal_skinfold_mm,
  abdominal_skinfold_mm, thigh_skinfold_mm, calf_skinfold_mm,
  biceps_skinfold_mm, suprailiac_skinfold_mm,
  notes text,
  source text                     -- 'nutri','patient_self','patient_onboarding','daily_coach'
)

consultations (                   -- Lote 4 (migración 0032)
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  type text,                      -- 'virtual','presencial','domicilio','cuestionario'
  status text,                    -- 'draft','in_progress','completed','cancelled'
  location_id uuid,
  video_app text, video_link text,
  domicile_address text,
  questionnaire_response_id uuid,
  started_at timestamptz, completed_at timestamptz,
  steps_completed jsonb,
  anamnesis_text text,
  next_appointment_id uuid,
  internal_notes text
)

appointments (                    -- Lote 2 (migración 0006)
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  scheduled_at timestamptz,
  type text,
  status text
)

payments (                        -- Lote 4 (migración 0033)
  id uuid primary key,
  professional_id uuid,
  patient_id uuid,
  consultation_id uuid,
  amount numeric, currency text default 'PEN',
  method text,                    -- 'cash','yape','plin','card','transfer','prepaid'
  status text default 'paid',
  paid_at timestamptz,
  notes text
)

onboarding_responses (            -- Lote 3 (migración 0030)
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  template_id uuid,
  access_token text unique,       -- token público sin auth
  status text,                    -- 'sent','in_progress','completed','expired'
  responses jsonb,
  steps_completed int,
  total_steps int
)

questionnaire_templates (         -- Lote 3
  id uuid primary key,
  professional_id uuid,
  name text,
  kind text,                      -- 'first_consultation','follow_up','custom'
  sections jsonb,
  is_default boolean
)

foods (                           -- catálogo de alimentos
  id uuid primary key,
  professional_id uuid,           -- null = global/community
  name text,
  source text,                    -- 'kcaelum','peruana','usda','off'
  external_id text,
  external_url text,
  scan_count int,                 -- para crowdsourcing (Lote 3)
  -- macros, fibra, micronutrientes, etc.
)

recipes (                         -- Lote 3
  id uuid primary key,
  professional_id uuid,
  name text, description text,
  ingredients jsonb, steps jsonb,
  servings int, kcal_per_serving int,
  image_url text
)

professional_locations (          -- Lote 4 (migración 0029)
  id uuid primary key,
  professional_id uuid,
  name text, address text, maps_url text,
  hours jsonb,
  is_default boolean
)

whatsapp_templates (              -- Lote 4 (migración 0031)
  id uuid primary key,
  professional_id uuid,
  kind text,                      -- 'welcome','reminder','onboarding_link','plan_delivery','followup','custom'
  name text, body text,
  is_default boolean
)

whatsapp_outbound_log (           -- Lote 4 (migración 0036)
  -- log de mensajes enviados
)

patient_tags + patient_tag_assignments (  -- Lote 4 (migración 0037)
  -- tags personalizables por nutri
)

plan_templates (                  -- Lote 4 (migración 0041)
  -- planes reutilizables guardados por nutri
)

audit_log (                       -- Lote 4 (migración 0038)
  -- log de acciones sensibles
)
```

### RLS — convención obligatoria

Toda tabla tiene `enable row level security`. Policies por `professional_id` (lo que el nutri ve). Datos públicos vía RPC `SECURITY DEFINER` con `set search_path = public`.

---

## 5. 📍 Estado del proyecto (timeline)

### ✅ Completado

**Lote 1** (inicio):
- Setup Next.js + Supabase + Tailwind + shadcn/ui.
- Auth (signup, login, callback PKCE).
- Schema inicial (19 tablas).
- CRUD pacientes.
- Plan generator IA (1 de 4 agentes).
- PDF render de plan.

**Lote 2** (clínico):
- Antropometría ISAK 1/2/3 con pliegues + percentil Holway.
- Agenda + citas + RPCs de booking.
- Página pública de reservas `/n/[slug]`.
- WhatsApp send (manual link wa.me).

**Lote 3** (funcionalidades grandes):
- BD alimentos avanzada con crowdsourcing + barcode/QR scan.
- Recetas (con foto, ingredientes, pasos).
- Plan builder 2 modos: básico + deportista (10 protocolos).
- Indicaciones clínicas.
- HTML compartible del plan con share tokens.
- Modo deportista completo (hydration, sodium, water cut, carb cycling, etc.).

**Rediseño visual v8** (cierre):
- Rename completo a KCAELUM NUTRITION.
- Sistema visual locked: cream + Big Shoulders + verde botánico + asimétrico.
- Aplicado a landing, dashboard, ficha paciente (hub + drill-down), plan builder.
- Workflow consulta (modal 4 tipos + stepper 5 pasos).
- Onboarding asincrónico del paciente (mobile + desktop).
- Dashboard finanzas (control interno).
- Personalización per-nutri completa (tier 1+2+3).
- Settings con 8 tabs (marca, sedes, apps, pagos, plantillas WhatsApp, plantillas cuestionario, reservas, legal).

### 🔄 En ejecución ahora (Lote 4 — Cerrar nutri al 100%)

Bloque A — Auth + Datos: recovery email, Resend SMTP, email verification, auditoría persistencia, trigger onboarding→patients, backups, gating migraciones.

Bloque B — WhatsApp copy mode: composer wa.me + log + recordatorios automáticos.

Bloque C — Workflow operativo: invitación paciente, vista global adherencia, búsqueda+filtros+tags, archivado+audit log, timeline cronológico.

Bloque D — Clínica + compliance: smoke tests, disclaimer médico, export habeas data, terminos+privacidad.

Bloque E — Infra: Sentry, env vars checklist, smoke test E2E.

Bloque F — Operación diaria: wizard bienvenida, FAB calculadora, dashboard métricas reales, Cmd+K.

Bloque G — Plan builder ampliado: templates reutilizables, versionado, validaciones clínicas.

Bloque H — Seguridad: 2FA TOTP, sesiones activas, consentimiento paciente, uploads Storage.

### 🟡 Pendiente (Fase 2)

**Fase 2A — Portal web responsive PWA del paciente** (próximo):
- Auth del paciente (signup vía link de invitación del nutri).
- Portal `/portal/...` con: home, plan, mediciones, agenda, chat, perfil.
- Branding del nutri heredado.
- Mobile-first responsive.
- PWA básica (manifest + service worker + Add to Home Screen).
- Premium UX (animaciones suaves, microinteracciones — el ticket es alto).

**Fase 2B — App Expo nativa** (cuando haya tracción):
- Reutiliza lógica de `packages/portal-logic/` (que se crea en Fase 2A).
- Push notifications nativas, cámara, offline robusto.
- Distribución en App Store + Google Play.

**Otros pendientes**:
- WhatsApp Cloud API real (hoy modo copy).
- Daily Coach wiring desde Server Actions.
- Pagos reales Culqi/Stripe/Yape.
- 3 de 4 agentes IA siguen siendo stubs.
- Migración de pacientes desde Almendra (cuando Bruno lo pida).

---

## 6. 📺 Inventario de pantallas

### Pantallas del nutricionista (existentes)

**Públicas**:
- `/` — landing v8 (hero asimétrico + features + pricing + CTA + footer).
- `/login`, `/signup`, `/auth/callback`, `/auth/confirm-email` — auth.
- `/n/[slug]` — página pública de reservas del nutri.
- `/plan/[token]` — HTML compartible del plan (sin auth, con token).
- `/p/[slug]/onboarding/[accessToken]` — cuestionario asincrónico del paciente (sin auth).
- `/terminos`, `/privacidad` — legal (post-Lote 4).

**Dashboard del nutri** (`/(dashboard)/dashboard/...`):
- `/dashboard` — home con stats + métricas reales (post-Lote 4: pacientes activos, próximas citas, ingresos mes, adherencia promedio, pendientes hoy).
- `/dashboard/patients` — lista con búsqueda + filtros + tags (post-Lote 4).
- `/dashboard/patients/new` — form crear paciente.
- `/dashboard/patients/[id]` — ficha con tabs (Resumen hub, Ficha clínica, Planes, Mediciones, Adherencia, Indicaciones, Notas).
- `/dashboard/patients/[id]/edit` — editar.
- `/dashboard/patients/[id]/measurements` — antropometría ISAK completa.
- `/dashboard/patients/[id]/plans/[planId]/edit` — plan builder (5 modos + deportista).
- `/dashboard/patients/[id]/onboarding` — generar link de cuestionario.
- `/dashboard/plans` — índice global.
- `/dashboard/appointments` — agenda + citas.
- `/dashboard/consultations/[id]` — consulta en curso (stepper 5 pasos, post-Lote 4).
- `/dashboard/foods` — catálogo + CRUD propio + scan barcode.
- `/dashboard/packages` — packs comerciales.
- `/dashboard/adherence` — vista global adherencia (post-Lote 4).
- `/dashboard/finances` — dashboard finanzas.
- `/dashboard/settings` — 8 tabs: marca / sedes / apps / pagos / plantillas WhatsApp / plantillas cuestionario / reservas / legal.

### Pantallas nuevas del Lote 4 (en construcción)

Auth + Datos:
- `/forgot-password`, `/reset-password`.
- `/auth/confirm-email` (refresh con CTA reenviar).
- Banner setup checklist incompleto.

WhatsApp:
- Modal "Quick send WhatsApp" con selector de plantilla.
- Widget "Pendientes de hoy" en dashboard.

Workflow:
- Lista pacientes con búsqueda/filtros/tags.
- Modal CRUD de tags.
- Modal "Archivar paciente" / "Restaurar" / "Eliminar permanentemente".
- Tab Notas funcional con timeline cronológico.
- Modal "Invitar paciente con link de onboarding".

Compliance:
- `/terminos`, `/privacidad`.
- Checkbox T&C en signup.
- Modal "Exportar datos del paciente" (ZIP habeas data).

Infra:
- Toast notifications.

Operación diaria:
- Wizard de bienvenida (5 pasos).
- FAB con menú: mensaje rápido + calculadora flotante.
- Búsqueda global Cmd+K.

Plan builder:
- Lista de plantillas de plan.
- Modal "Usar template".
- Vista de versionado de planes.
- Lista de compras agregada (print-friendly).
- Alertas de validación clínica suave.

Seguridad:
- Settings → Seguridad → Activar 2FA (3 pasos).
- Settings → Sesiones activas.
- Consentimiento informado en onboarding paciente.
- Upload Storage de logo/foto (vs URL).

### Pantallas del portal del paciente (Fase 2A, próximo)

Públicas:
- `/invite/[token]` — landing de invitación: paciente se entera quién lo invitó + signup form.
- `/portal/login`, `/portal/forgot-password`, `/portal/reset-password`.

Portal (`/(portal)/portal/...`):
- `/portal` — home: plan vigente, próxima cita, adherencia 7d, alerta si nuevo plan.
- `/portal/plan` — detalle del plan vigente con marca de cumplimiento.
- `/portal/plan/[planId]` — vista de plan específico (histórico opcional).
- `/portal/mediciones` — autoreport + historial.
- `/portal/agenda` — próximas citas + opción de pedir reprogramar.
- `/portal/chat` — mensajería con nutri.
- `/portal/perfil` — editar datos personales.

Todas las del portal: **mobile-first responsive**, branding heredado del nutri.

### Pantallas del Expo nativa (Fase 2B, después)

Replica del portal web pero en React Native con:
- Push notifications nativas.
- Cámara nativa para fotos de progreso + escaneo barcode.
- Offline mode con MMKV/SQLite.
- Distribución App Store + Google Play.

---

## 7. 📝 Convenciones de UX y código

### UX

- **Castellano neutro peruano**. CERO voseo (no "tenés", sí "tienes"; no "podés", sí "puedes"). CERO argentinismos. Tono profesional pero cálido.
- **Datos realistas peruanos** en mockups y placeholders: nombres ("Bruno Chávez", "María Quispe", "Joaquín Camborda"), alimentos peruanos (quinua, palta, ceviche, lomo saltado, anticuchos), moneda S/, fechas en formato local.
- **Empty states amables**: CTA clara + copy explicativo + icon mínimo. Nunca dejar pantallas vacías sin contexto.
- **Loading states con skeletons** del color `--border-strong`, no spinners genéricos.
- **Error states con copy claro y CTA de recuperación**, NO "Algo salió mal :(".
- **Microinteracciones cuidadas** (especialmente en el portal del paciente — ticket alto, público premium).
- **Accesibilidad básica**: labels, contraste WCAG AA mínimo, navegación con teclado.

### Código

- TypeScript estricto, cero `any`.
- Server Components por defecto, `"use client"` solo donde hay interactividad real.
- Server Actions: validar input, `redirect("/ruta?error=<msg>")` en fallo, `revalidatePath()` antes del redirect en éxito.
- Naming Supabase: `PUBLISHABLE_KEY` y `SECRET_KEY` (no `ANON_KEY` ni `SERVICE_ROLE_KEY`).
- Route groups en paréntesis NO agregan segmento al URL.
- Migraciones aditivas e idempotentes (`if not exists`, `drop function if exists`).
- Cero credenciales en archivos.
- NEXT_PUBLIC_ solo para variables públicas.

### Tono per-usuario (importante para Claude)

Tres usuarios en esta cuenta de Claude:
- **Bruno** (owner del proyecto KCAELUM): tono serio, directo, sin diminutivos cariñosos.
- **Camborda** (otra persona, no trabaja en este proyecto): usa "papi", tono más relajado.
- **Default**: neutral.

Al responder a Bruno: NUNCA usar "papi", "cariño", "mi querido", etc.

---

## 8. 🖼️ Mockups de referencia

Todos en `docs/reference/`:

| Archivo | Descripción |
|---|---|
| `kcaelum-visual-v8.html` | Landing + patrones base. **Spec visual master.** |
| `patient-detail-A-tabs.html` | Opción descartada (referencia histórica). |
| `patient-detail-B-hub.html` | Opción descartada (referencia histórica). |
| `patient-detail-C-sidebar.html` | Opción descartada (referencia histórica). |
| `patient-detail-D-tabs-dashboard.html` | **LOCKED**. Ficha paciente con tabs + dashboard tipo hub. |
| `patient-detail-E-empty-state.html` | **LOCKED**. Empty state con onboarding card. |
| `patient-detail-F-modal-iniciar-consulta.html` | Modal consulta v1 (descartado). |
| `patient-detail-F2-modal-iniciar-consulta-v2.html` | **LOCKED**. Modal consulta con 4 tipos. |
| `patient-detail-G-consulta-en-curso.html` | **LOCKED**. Stepper de 5 pasos. |
| `patient-detail-H-onboarding-link.html` | **LOCKED**. Split vista nutri ↔ paciente mobile. |
| `patient-detail-K-cuestionario-desktop.html` | **LOCKED**. Cuestionario paciente desktop responsive. |

Próximamente (Claude Design generando ahora): `catalogo-estados-lote4/` con ~150 artboards de estados de las pantallas nuevas del Lote 4.

---

## 9. 🎨 Personalización per-nutri

Cada nutri puede customizar (Settings → Mi marca):
- **Color de acento** (override del verde botánico — presets verde / azul / terracota / coral / morado + custom hex).
- **Tema** (cream default / dark opcional).
- **Fuente display** (big-shoulders / fraunces / editorial-new / dm-serif).
- **Logo + foto del nutri**.
- **Nombre de marca** (reemplaza KCAELUM en superficies del paciente).
- **Subdomain custom** (futuro DNS: `maria.kcaelum.com`).
- **App de videollamada default** (Meet / Zoom / Whereby / Jitsi).
- **Métodos de pago aceptados** (multi-select).
- **Tarifas por tipo de consulta** (primera / control / domicilio / cuestionario).
- **Plantillas WhatsApp** (5 default + custom).
- **Plantillas cuestionario** (anamnesis, control, etc.).
- **Idioma del paciente** (es / en).
- **Disclaimer legal** custom para planes/PDFs.

Todo se hereda automáticamente al portal del paciente, PDF, HTML compartible, link público de reservas, cuestionario asincrónico.

---

## 10. 📅 Próximos pasos visibles

```
HOY:
├── Lote 4 corriendo en CC (modo turbo, ~10h autónomo)
├── Claude Design mapeando catálogo de estados Lote 4 (en paralelo)
└── Bruno preparando: cuenta Resend + Sentry, DNS para emails

PRÓXIMOS DÍAS:
├── Aplicar migraciones 0034-0043 del Lote 4 en Supabase
├── Configurar SMTP Resend en Supabase Auth
├── Activar email confirmation
├── Smoke test E2E del Lote 4
└── Decidir opción A (PWA primero) vs B (Expo desde día 1) para Fase 2

PRÓXIMAS 2-4 SEMANAS:
├── Fase 2A: Portal web responsive PWA del paciente
│   ├── Auth del paciente (link de invitación + signup)
│   ├── 6 pantallas mobile-first (home / plan / mediciones / agenda / chat / perfil)
│   ├── Branding del nutri heredado
│   ├── PWA básica (manifest + service worker + Add to Home Screen)
│   └── Premium UX (Framer Motion, microinteracciones)
└── Migración de pacientes desde Almendra (cuando Bruno lo pida)

PRÓXIMOS 2-3 MESES:
├── Fase 2B: App Expo nativa
│   ├── Reusa packages/portal-logic/
│   ├── Push notifications, cámara, offline
│   └── Distribución App Store + Google Play
├── WhatsApp Cloud API real (envío automático)
├── Daily Coach wiring completo
└── Pagos reales (Culqi / Stripe / Yape)

ROADMAP MAYOR:
├── 3 agentes IA restantes (onboarding-agent, progress-analyst, recipe-assistant)
├── Multi-usuario (asistentes, recepcionistas, clínica con varios nutris)
├── Integraciones con Apple Health, Google Fit, Garmin
└── Tests automatizados
```

---

## 11. 🎯 Cómo usar este documento con Claude Design

Claude Design — al recibir este documento — tiene contexto para:

1. **Generar mockups de pantallas nuevas** que respeten el sistema v8 sin desviarse.
2. **Mapear casuísticas/estados** de cualquier feature (empty / con data / loading / error / responsive).
3. **Proponer variantes** dentro del sistema (no reinventando).
4. **Generar copy** en castellano peruano neutro.
5. **Diseñar el portal del paciente** (Fase 2A) en línea con el resto.
6. **Diseñar las pantallas de la app Expo** (Fase 2B) reusando el lenguaje visual.

Lo que Claude Design NO debe hacer:
- ❌ Rediseñar el sistema v8 (locked tras 8 iteraciones).
- ❌ Proponer cambios estructurales al schema de datos.
- ❌ Tomar decisiones de producto sin consultar a Bruno.
- ❌ Usar fuentes/colores fuera del sistema.

---

## 12. 📞 Contacto y workflow

- **Owner**: Bruno (caelumcorporation2026@gmail.com).
- **Comunicación**: castellano neutro, sin voseo, sin diminutivos cariñosos con Bruno.
- **Trabajo en paralelo**: Claude Code (terminal) + Claude Design (web) + Cowork (escritorio) pueden correr simultáneamente; cada uno tiene scope claro.
- **Repo**: cada herramienta commitea SOLO sus archivos para evitar conflictos.
- **Deploys**: automáticos en push a `main` vía Vercel.
- **Migraciones**: Bruno las aplica manualmente en Supabase SQL Editor.

---

**Última actualización**: Lote 4 corriendo en Claude Code. Este documento puede actualizarse cuando termine el Lote 4 con el inventario real de pantallas creadas (post-reporte de CC).
