# Handoff — Fase 2: App del paciente

> **Para qué sirve este documento:** arrancar un chat completamente nuevo (o instancia de Claude) enfocada exclusivamente en construir la **aplicación del paciente** de KCAELUM Nutrition. Toda la web del nutricionista queda en otro track (Lote 4 corriendo ahora). Este handoff te da el contexto mínimo necesario para no reexplicar el proyecto entero.

---

## 🎯 Misión Fase 2

Diseñar y construir el **portal del paciente** de KCAELUM Nutrition. Hoy el paciente solo puede llenar un cuestionario de onboarding asincrónico (sin login).

**ORDEN DEFINIDO (Bruno aprobó)**:

1. **Fase 2A — Portal web responsive PWA (primero)** — mismo codebase Next.js, mobile-first, auth con email + password, branding heredado del nutri. Justificación: paciente peruano abre links de WhatsApp directo en navegador, no descarga apps. PWA con "Add to Home Screen" cubre 80% de la sensación nativa con 30% del esfuerzo.

2. **Fase 2B — App Expo nativa (después de validar tracción)** — dispara cuando haya 50+ pacientes activos usando el portal web. Reusa lógica del portal. Push notifications, cámara nativa, offline robusto, distribución en stores.

3. **Eventualmente**: integración WhatsApp Cloud API (recordatorios, plan delivery) y **Daily Coach** (servicio externo de coaching diario).

**NO ARMAR la app Expo nativa en Fase 2A**. La carpeta `apps/mobile/` queda como splash hasta Fase 2B.

---

## 🏢 Contexto del producto

**KCAELUM Nutrition** es un SaaS para nutricionistas peruanos (y LATAM). Compite con Almendra.io con foco en mercado local: WhatsApp como canal principal, cobros locales (Yape/Plin/Culqi), planes adaptados a alimentos peruanos.

**Hoy**: web del nutricionista funcional end-to-end (gestión pacientes, planes IA, citas, finanzas, branding per-nutri). Aplicación móvil = solo splash. App del paciente = inexistente excepto cuestionario de onboarding asincrónico.

**Owner**: Bruno (caelumcorporation2026@gmail.com). Tono serio/directo, castellano peruano neutro, sin voseo.

---

## 📦 Stack técnico

| Capa | Tecnología | Versión |
|---|---|---|
| Web (nutri y portal paciente) | Next.js (App Router) + TypeScript | 15.5.18 |
| Estilos | Tailwind + shadcn/ui | 3.4 |
| Móvil | Expo + expo-router | SDK 52 / 4.0 |
| Backend | Supabase (Postgres + Auth + RLS + SSR) | `@supabase/ssr` 0.10 |
| IA | Anthropic SDK | `@anthropic-ai/sdk` 0.98 |
| PDF | `@react-pdf/renderer` (server-only) | 4.5 |
| Email | Resend (post-Lote 4) | — |
| Monorepo | pnpm workspaces | pnpm 9.12 |
| Node | Node | ≥ 20 |
| TypeScript | estricto (`noUncheckedIndexedAccess`) | 5.6 |
| Lenguaje UI | Castellano neutro peruano (CERO voseo) | — |
| Observabilidad | Sentry (post-Lote 4) | — |

**Repo**: `github.com/caelumcorporation/kcaelum_nutrition` (rama `main`, deploy Vercel auto en push).

**URL producción**: `nutricion.kcaelum.com`.

---

## 🎨 Sistema visual LOCKED — NO MODIFICAR

El sistema de diseño "v8" está cerrado tras 8 iteraciones de mockups con Bruno. Cualquier pantalla nueva del paciente debe respetarlo al pie de la letra.

### Tokens (en `apps/web/app/globals.css`)
```css
:root {
  --bg: #F5EFE4;            /* cream cálido, fondo principal */
  --bg-elevated: #FFFFFF;
  --bg-soft: #FBF7EC;
  --fg: #1A1714;            /* texto principal */
  --fg-muted: #5C503F;
  --fg-faint: #9A8F76;
  --border: #E5DECE;
  --accent: #1F4E3D;        /* verde botánico — acción primaria */
  --accent-bright: #2A6B53;
  --accent-glow: rgba(31, 78, 61, 0.10);
  --radius: 8px;
}
```

El branding es **per-nutri**: el paciente ve la marca de SU nutri (logo, color accent custom, nombre marca, foto). El portal del paciente debe leer `professionals.brand_name` / `logo_url` / `accent_color` / `display_font` y aplicarlo dinámicamente.

### Tipografía (registrar con `next/font/google`)

- **Big Shoulders Display 700-900**: headlines, números grandes, KPIs.
- **Inter Tight 400-600**: subtítulos, h2/h3.
- **Geist 400-500**: body, UI controls, botones.
- **Geist Mono 400-500**: eyebrows uppercase, tags, data.

### Patrones reutilizables
- **Eyebrow pill**: Geist Mono 11px UPPERCASE, color accent, dot pulsing.
- **Card**: bg `--bg-elevated`, border 1px `--border`, radius 14px.
- **Featured card**: bg `--accent`, texto blanco (highlight de plan vigente, etc.).
- **Stepper**: usado en consulta nutri, replicar el patrón.

### Mockups de referencia (en `docs/reference/`)

- `kcaelum-visual-v8.html` — landing y patrones base.
- `patient-detail-D-tabs-dashboard.html` — ficha paciente del nutri (referencia visual del hub).
- `patient-detail-H-onboarding-link.html` — split nutri ↔ paciente mobile.
- `patient-detail-K-cuestionario-desktop.html` — cuestionario paciente desktop responsive.

---

## 🗄️ Modelo de datos relevante para Fase 2

### Tablas existentes que el paciente usa

```sql
patients (
  id uuid primary key,
  professional_id uuid not null,     -- vínculo con el nutri
  user_id uuid,                       -- ⚠️ AGREGAR en Fase 2 (vínculo con auth.users)
  full_name text,
  email text,
  phone text,
  whatsapp_number text,
  birth_date date,
  gender text,
  initial_weight_kg numeric,
  height_cm numeric,
  target_weight_kg numeric,
  goal text,                          -- enum: lose_weight, gain_muscle, maintain, health, sports
  allergies text,
  medical_conditions text,
  medications text,
  food_preferences text,
  food_dislikes text,
  notes text,                         -- notas del nutri (no visible al paciente)
  archived_at timestamptz,            -- migración 0039
  consent_accepted_at timestamptz,    -- migración 0042
  -- ... más columnas de mediciones, etc.
)

plans (
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  title text,
  description text,
  mode text,                          -- 'exchanges', 'equivalencies', 'strict', 'weekly', 'ai'
  meals jsonb,
  athlete_modules jsonb,
  total_kcal int,
  macros jsonb,
  is_current boolean,
  share_token text,                   -- token público para /plan/[token] (HTML compartible)
  -- ...
)

measurements (
  id uuid primary key,
  patient_id uuid,
  measured_at timestamptz,
  weight_kg, body_fat_percent, waist_cm, hip_cm, arm_cm, ...
  source text,                        -- 'nutri', 'patient_self', 'patient_onboarding', 'daily_coach'
)

consultations (                       -- migración 0032
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  type text,                          -- 'virtual', 'presencial', 'domicilio', 'cuestionario'
  status text,                        -- 'draft', 'in_progress', 'completed', 'cancelled'
  steps_completed jsonb,
  anamnesis_text text,
  -- ...
)

onboarding_responses (                -- migración 0030
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  template_id uuid,
  access_token text unique,           -- token público para acceder sin login
  status text,                        -- 'sent', 'in_progress', 'completed'
  responses jsonb,
  steps_completed int,
  total_steps int,
)

appointments (                        -- migración 0006
  id uuid primary key,
  patient_id uuid,
  professional_id uuid,
  scheduled_at timestamptz,
  type text,
  status text,
)

patient_notes (                       -- migración 0043
  -- timeline de notas + interacciones
)
```

### RLS — convención obligatoria

Toda tabla tiene `enable row level security`. Las policies del nutri son por `professional_id`. Para el paciente, cuando tenga cuenta:
```sql
-- Ejemplo de policy del paciente sobre sus propios datos:
create policy "patients can read own data" on patients
  for select using (user_id = auth.uid());
```

---

## ✅ Lo que YA existe del lado del paciente

### 1. Cuestionario de onboarding asincrónico (sin auth)

Ruta pública: `app/p/[slug]/onboarding/[accessToken]/page.tsx`
- El nutri genera un `access_token` único y lo manda al paciente por WhatsApp/email.
- El paciente abre el link, llena el cuestionario.
- Cada cambio se persiste vía RPC SECURITY DEFINER `save_onboarding_response(token, responses, steps)`.
- Al completar, un trigger SQL (`0035_apply_onboarding_to_patient`) copia los campos del JSON a la tabla `patients` SIN sobreescribir lo cargado por el nutri.

**Componentes existentes** en `apps/web/components/onboarding/`:
- `copy-link-button.tsx`
- `onboarding-form.tsx`
- `qr-code.tsx`
- `types.ts`

**Responsive**: mobile + desktop (mockup K como spec).

### 2. Plan compartible HTML

Ruta pública: `app/plan/[token]/page.tsx` (Lote 3)
- Paciente abre link del plan y ve menú completo en HTML.
- Puede marcar comidas cumplidas vía RPC público (registra `meal_logged_via_barcode` + adherencia).

### 3. Branding heredado del nutri

Las páginas públicas leen `professionals.brand_name` / `logo_url` / `accent_color` / `display_font` y aplican consistentemente.

---

## ⏳ Lo que VA a existir cuando termine el Lote 4 (corriendo ahora)

El Lote 4 está ejecutándose en Claude Code modo turbo. Cuando termine (en ~10 horas desde su lanzamiento), va a sumar al lado del paciente:

- **Invitación de paciente con link** (etapa 11): nutri crea ficha mínima + manda link de onboarding por WhatsApp/email. Paciente aún NO se crea cuenta — el ticket de "patient auth + portal" es justamente la misión de Fase 2.
- **Consentimiento informado** (etapa 30): primer paso del onboarding pide aceptación legal con timestamp + IP.
- **Trigger SQL apply onboarding → patients** (etapa 5): garantiza que datos del cuestionario terminan en la ficha.

Verifica con `git log --oneline -15` en `C:\Users\bruno\plataforma-nutri` cuando el Lote 4 esté terminado.

---

## 🎯 Lo que TOCA hacer en Fase 2

### Bloque 1 — Auth del paciente
- Agregar `patients.user_id uuid references auth.users(id)` (migración nueva).
- Página `/invite/[token]/page.tsx` (público): paciente abre link de invitación, hace signup con email + password, queda vinculado al `patient.id` por match de email.
- Adaptar el cuestionario de onboarding actual para que post-completed redirija a signup si el paciente quiere acceso al portal.
- Recovery password reusa el flujo del nutri (Lote 4 etapa 1).

### Bloque 2 — Portal del paciente web
- Ruta nueva `app/(portal)/portal/...` con `layout.tsx` propio (sin sidebar del nutri).
- Páginas:
  - `/portal` (home): plan vigente, próxima cita, adherencia 7d, alerta si hay nuevo plan.
  - `/portal/plan` (detalle del plan): igual al HTML compartible pero con interactividad.
  - `/portal/mediciones` (autoregistro de peso + cintura).
  - `/portal/agenda` (ver próximas citas).
  - `/portal/chat` (mensajería con nutri — usa `patient_notes` + nuevo tipo `message`).
  - `/portal/perfil` (editar datos personales).
- Layout responsive (mobile-first porque el paciente lo usa en celular >80%).
- Branding del nutri aplicado dinámicamente.

### Bloque 3 — PWA del portal web (NO Expo todavía)
- Convertir el portal web en PWA: `manifest.json` + service worker básico (cache de assets + offline mínimo).
- "Add to Home Screen" funcional en iOS y Android.
- Push notifications via Web Push API (limitada en iOS pre-16.4, pero suficiente para Android y web).
- La carpeta `apps/mobile/` (Expo) queda **intacta como splash** hasta Fase 2B.

### Bloque 4 — Daily Coach wiring
- El contrato del Daily Coach está documentado en `packages/integrations/daily-coach/README.md`.
- Endpoints HTTP de Plataforma listos: `/api/patients/by-phone/[phone]` + `/api/events`.
- Cliente `DailyCoachClient` listo.
- **Falta**: cuándo llamar `sendPlan` / `reloadPatient` / `sendMessage` desde Server Actions del nutri o del portal.

### Bloque 5 — WhatsApp Cloud API (cuando se justifique)
- Hoy modo "copiar mensaje" (Lote 4 etapa 8).
- Cuando Bruno active Meta Business Account, agregar envío real automático.
- Recordatorios cron, plan delivery, OTP via WA (alternativa al email).

---

## 🤔 Decisiones abiertas que el nuevo chat debe resolver con Bruno

1. ~~¿Portal web responsive o app Expo nativa?~~ **DECIDIDO**: portal web responsive PWA primero (Fase 2A). Expo nativa después de validar tracción (Fase 2B, >50 pacientes activos).

2. **¿El paciente puede invitar a familiares?** (esposa + hijos en mismo plan familiar)

3. **¿Chat asincrónico simple o realtime?**
   - Simple: notas con timestamp, ambos lados refrescan.
   - Realtime: Supabase Realtime subscriptions, presencia online.

4. **¿Cuándo el paciente puede ver historial completo?** ¿Todos los planes anteriores? ¿Solo el vigente?

5. **¿Auto-tracking opcional?** Integración con Apple Health / Google Fit para que el paciente no tenga que cargar peso a mano.

6. **¿Gamificación?** Rachas, badges por adherencia, etc. — Bruno lo mencionó en alguna sesión anterior pero sin profundizar.

---

## 🚫 Lo que NO toca hacer

- **NO rediseñar el sistema visual** — está locked tras 8 iteraciones.
- **NO tocar la web del nutricionista** — es otro track, Lote 4 está cerrándolo.
- **NO romper el schema de `patients`** existente — solo agregar columnas con `if not exists`.
- **NO crear migraciones que destruyan datos** — siempre aditivas.
- **NO manejar credenciales en archivos** — el repo de Bruno no acepta secretos commiteados.
- **NO escribir UI en voseo argentino** — castellano neutro peruano siempre.

---

## 📁 Mockups y referencias disponibles

```
docs/reference/
├── kcaelum-visual-v8.html              # landing + patrones base
├── patient-detail-A-tabs.html          # opción descartada (referencia histórica)
├── patient-detail-B-hub.html           # opción descartada (referencia histórica)
├── patient-detail-C-sidebar.html       # opción descartada (referencia histórica)
├── patient-detail-D-tabs-dashboard.html  # ficha paciente nutri (LOCKED)
├── patient-detail-E-empty-state.html     # empty state (LOCKED)
├── patient-detail-F-modal-iniciar-consulta.html   # modal consulta v1
├── patient-detail-F2-modal-iniciar-consulta-v2.html  # modal consulta v2 (LOCKED)
├── patient-detail-G-consulta-en-curso.html  # stepper consulta (LOCKED)
├── patient-detail-H-onboarding-link.html    # split nutri/paciente mobile (LOCKED)
└── patient-detail-K-cuestionario-desktop.html  # paciente desktop responsive (LOCKED)
```

Adicional: cuando termine el catálogo de Claude Design (corriendo en paralelo), se sumará `docs/reference/catalogo-estados-lote4/` con ~150 artboards de estados.

---

## 🧠 Skills disponibles

11 skills ya armadas en el workspace de Bruno:

1. `kcaelum-prompt-builder` — generar prompts para Claude Code en formato standard.
2. `claude-code-turbo` — modo bypass + máxima velocidad.
3. `competitor-recon` — mapear competencia con Chrome MCP.
4. `design-mockup-builder` — generar HTML mockups con el sistema v8.
5. `migration-writer` — escribir migraciones Supabase con convenciones.
6. `session-handoff` — generar handoffs de fin de sesión (esta skill).
7. `nutrition-domain-helper` — fórmulas clínicas + reference ranges.
8. `voice-to-spec` — convertir voice notes a specs.
9. `spanish-tone-keeper` — enforcer del castellano neutro sin voseo (3-user memory).
10. `agent-prompt-designer` — diseñar prompts para agentes IA del proyecto.
11. `code-review-pre-commit` — revisar diff antes de commit.

---

## 🚀 Cómo arrancar el nuevo chat / instancia

Pega este mensaje en el chat nuevo:

> Estoy arrancando Fase 2 del proyecto KCAELUM Nutrition: construir la **aplicación del paciente** (portal web + Expo móvil). Lee primero estos 3 archivos en este orden:
>
> 1. `C:\Users\bruno\plataforma-nutri\docs\internal\HANDOFF-portal-paciente-fase2.md` (este documento — todo el contexto Fase 2).
> 2. `C:\Users\bruno\plataforma-nutri\CLAUDE.md` (guía rápida del proyecto).
> 3. `C:\Users\bruno\plataforma-nutri\docs\reports\lote4-cerrar-nutri-completo.md` si ya existe (reporte del Lote 4 — para entender qué se terminó del lado del nutri).
>
> Después: resume qué entendiste, qué decisiones abiertas viste, y qué propones hacer primero. NO escribas código todavía — espera mi confirmación.

El nuevo chat va a:
1. Leer el contexto.
2. Hacerte las preguntas abiertas (las 6 listadas arriba).
3. Proponer un plan ordenado (probablemente arrancando por Bloque 1 — auth del paciente).
4. Después de tu OK, arma el primer PROMPT para Claude Code.

---

## 📋 Convenciones a recordar siempre

- **Castellano neutro peruano**, CERO voseo (no "tenés", sí "tienes"; no "podés", sí "puedes").
- **Bruno = tono serio y directo**. No "papi", no "cariño", no diminutivos cariñosos.
- **TypeScript estricto**, cero `any`.
- **Server Components por defecto**, `"use client"` solo donde hay interactividad real.
- **RLS siempre** en tablas nuevas, policies por `professional_id` o `user_id` (paciente).
- **Migraciones aditivas e idempotentes**, Bruno las aplica manual en Supabase SQL Editor.
- **NEXT_PUBLIC_** solo para variables públicas — NUNCA en secretos.
- **Cero credenciales** en archivos commiteados.
- **PDF**: NO usar fuentes externas en `@react-pdf/renderer`, solo Times-Roman / Helvetica builtin (historial de bugs).
- **Mockups en `docs/reference/`** son spec visual exacta — abrir y respetar.

---

## ⚠️ Riesgos / notas

- **El Lote 4 está corriendo todavía**. Antes de empezar Fase 2 en serio, esperar que termine (verificar con `git log --oneline -20` que aparezca el commit final `docs: reporte final Lote 4 cerrar nutri`).
- **Migraciones del Lote 4 (0034-0043)** deben aplicarse en Supabase antes de que Fase 2 toque nada. Documentadas en el reporte final del Lote 4.
- Hoy `apps/mobile/` solo tiene splash. Activarlo va a requerir cargar las dependencias (`pnpm install` en `apps/mobile/`).
- Vercel deploy es auto en push a `main`. No tocar settings de Vercel sin avisar a Bruno.

---

**Última actualización**: durante el Lote 4 corriendo. Cuando el Lote 4 termine, este documento puede necesitar mini-actualización con lo que efectivamente quedó del lado del nutri.
