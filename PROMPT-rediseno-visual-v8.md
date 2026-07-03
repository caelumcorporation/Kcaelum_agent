# Rediseño visual KCAELUM v8 — modo autónomo turbo

> **IMPORTANTE: este prompt reemplaza al anterior `PROMPT-rediseno-visual-kcaelum.md`**,
> que tenía spec desactualizada (Cormorant + Inter + landing oscuro = formato
> descartado tras 8 iteraciones). El que vale es **este**.
>
> **Cómo usar:**
> 1. Commitea cualquier diff pendiente. Árbol limpio.
> 2. Cierra cualquier sesión activa de Claude Code (Ctrl+C dos veces).
> 3. Re-lanza con bypass: `claude --dangerously-skip-permissions`.
> 4. Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Déjalo correr sin atender. Te detendrá solo en operaciones destructivas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Respóndeme en **castellano neutro, sin voseo**. Sigue
`CLAUDE.md` y `/docs/`.

## ANTES DE CUALQUIER COSA — verifica estado

Ejecuta:
```
git log --oneline -10
git status -s
```

Si hay commits del Lote 3 (BD alimentos avanzada, recetas, plan builder dos
modos, deportista, indicaciones, HTML compartible) — confirma que están y NO
los rehagas. Si hay diff sin commitear, evalúa qué es y commitea apropiadamente
antes de continuar.

## Misión

Rediseñar el visual de la app a la dirección **v8 aprobada por Bruno** tras 8
iteraciones de mockups. La spec visual exacta vive en
**`docs/reference/kcaelum-visual-v8.html`** — ábrelo y míralo antes de tocar
código. Es tu fuente de verdad visual.

**Resumen del v8 (de qué se trata):**

- **Base cream cálida**, no dark fullscreen. El cream `#F5EFE4` domina.
- **Asimétrico**, no centrado. Copy a la izquierda, **dashboard preview real
  a la derecha** como protagonista (Linear-style).
- **Tipografía: Big Shoulders Display 700-900 SOLO en headlines de impacto y
  números display**. Inter Tight para subtítulos. Geist para body. Geist Mono
  para data.
- **Acento verde botánico**: `#1F4E3D` (no dorado, no gold).
- **Marquee mono horizontal** entre hero y secciones (detalle de edge).
- **Pill eyebrow con dot pulsing** verde botánico arriba del headline.
- **CERO**: foto de comida, italic Cormorant, dark cinematográfico fullscreen,
  formato "blog de recetas".

## Sistema de diseño (tokens locked)

Reescribe `apps/web/app/globals.css` con estos tokens. Reemplaza los actuales.

```css
:root {
  /* Cream theme (default — dashboard interior, landing, todo) */
  --bg: #F5EFE4;
  --bg-elevated: #FFFFFF;
  --bg-soft: #FBF7EC;
  --fg: #1A1714;
  --fg-muted: #5C503F;
  --fg-faint: #9A8F76;
  --border: #E5DECE;

  /* Acento verde botánico */
  --accent: #1F4E3D;
  --accent-bright: #2A6B53;
  --accent-glow: rgba(31, 78, 61, 0.10);

  --radius: 8px;
}

.dark {
  /* Dark theme (opcional, solo para el CTA final dramático o si el nutri elige tema oscuro) */
  --bg: #11100E;
  --bg-elevated: #1A1814;
  --bg-soft: #07060A;
  --fg: #EFE9DC;
  --fg-muted: #9C9588;
  --fg-faint: #5C564C;
  --border: #2A2620;
}
```

## Tipografía (Google Fonts, registra con `next/font/google`)

```typescript
import { Big_Shoulders_Display, Inter_Tight, Geist, Geist_Mono } from 'next/font/google';

const bigShoulders = Big_Shoulders_Display({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '700', '800', '900'],
});
const interTight = Inter_Tight({
  subsets: ['latin'],
  variable: '--font-display-sans',
  weight: ['300', '400', '500', '600', '700'],
});
const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['300', '400', '500', '600', '700'],
});
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500'],
});
```

Aplica las variables en `<html className={`${bigShoulders.variable} ${interTight.variable} ${geist.variable} ${geistMono.variable}`}>` del layout root.

## Escala tipográfica (matcheada al v8 HTML)

- **Hero display headline**: Big Shoulders Display 800, `clamp(56px, 7.5vw, 108px)`, line-height 0.9, letter-spacing -0.025em, UPPERCASE, color `--fg`.
- **Headline accent word** (las palabras destacadas dentro del headline): Big Shoulders Display 800, color `--accent`.
- **Section title**: Inter Tight 600, `clamp(40px, 5vw, 72px)`, letter-spacing -0.04em.
- **Sub** (debajo del headline): Inter o Geist 400, `18px`, line-height 1.55, color `--fg-muted`, max-width 480px.
- **Eyebrow pill**: Geist Mono 500, `11px`, padding `7px 14px`, border radius 100px, bg `rgba(31,78,61,0.07)`, color `--accent`, border `1px solid rgba(31,78,61,0.18)`, con un dot verde con pulse animation.
- **Body**: Geist 400, `16px`, line-height 1.6.
- **Data / números display** (stats del dashboard, KPIs): Big Shoulders 800 a 60-80px o Geist Mono 500 a 22-28px (depende del contexto).
- **Tabla**: th en Geist Mono 500 `9px` letter-spacing 0.18em UPPERCASE. td en Geist 400 `12-13px`.
- **Botones**: Geist 500, `14px`, padding `13px 22px`, border-radius 8px.

## Componentes recurrentes (con classes / patterns del v8)

### Pill eyebrow
```html
<div class="pill"><span class="dot"></span> <texto></div>
```
Estilo: inline-flex, gap 10px, mono font, fondo `rgba(31,78,61,0.07)`, color accent, border sutil. El `.dot` con animation pulse.

### Hero asimétrico
- Grid 2 columnas (1fr 1.05fr).
- Left: pill + Big Shoulders headline + Inter sub + 2 botones (primary + secondary) + meta mono con checks verdes.
- Right: dashboard preview card (estilo Linear/Vercel mockup): browser bar + body con eyebrow mono + h3 Inter Tight + grid de 3 stats (con valor en Geist Mono) + tabla con headers mono + filas con pills de estado.

### Marquee strip
Entre hero y secciones. Fondo `--ink` (dark contrast), padding 16px, items mono `11px` letter-spacing 0.4em UPPERCASE separados por bullets de accent. Animation scroll 40s linear infinite.

### Features grid asimétrica
- 1 card grande (col span 2 rows) + 2 cards chicas a la derecha.
- Big card con gradient sutil `linear-gradient(170deg, white 0%, var(--bg-soft) 100%)`.
- Cards chicas con número display Big Shoulders gigante (76px).

### Botones
- Primary: `bg: var(--fg) | color: var(--bg) | border: var(--fg)`. Hover: `bg: var(--accent)`.
- Secondary: `bg: var(--bg-elevated) | color: var(--fg) | border: var(--border)`. Hover: `border-color: var(--fg)`.
- Radius 8px. Mismo pattern que el v8 HTML.

### Tarjetas (Card)
- `bg: var(--bg-elevated)`, border `1px var(--border)`, radius 14px, padding 28-32px.
- Shadow: muy sutil (`0 18px 60px -12px rgba(26,23,20,0.15)`) solo en cards que destacan.

## Etapas (un commit por etapa)

### Etapa 1 — Rename de marca

Reemplaza en toda la UI y metadatos:
- "Plataforma Nutri" → "KCAELUM NUTRITION" (forma larga)
- En logos/nav → "Kcaelum" (con "k" mayúscula tipo wordmark, en Big Shoulders bold)

Toca: `app/layout.tsx` metadata, README, BRIEF.md, componentes landing,
defaults de profesionales, strings hardcoded.

Commit: `feat(brand): rename completo a KCAELUM NUTRITION`.

### Etapa 2 — Tokens + fuentes (globals.css + layout)

- Reescribe `apps/web/app/globals.css` con los tokens de arriba (cream theme default + dark theme opcional).
- Registra las 4 fuentes en `app/layout.tsx` con `next/font/google`.
- Actualiza `tailwind.config.ts` para extender colors con las variables CSS y fontFamily con las variables font.
- Documenta en `docs/design-system.md`.

Commit: `feat(design): tokens KCAELUM v8 + fuentes (Big Shoulders, Inter Tight, Geist, Geist Mono)`.

### Etapa 3 — Componentes UI base (shadcn extension)

Reescribe `components/ui/button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`,
`select.tsx`, `table.tsx`, `textarea.tsx` con los tokens y patterns del v8.

- Button: variantes `primary` (bg ink → hover bg accent), `secondary` (border sutil → hover border ink), `ghost`.
- Card: variante default + variante `featured` (con gradient sutil para destacar).
- Inputs: focus ring color accent, border radius 8px.

Commit: `feat(ui): componentes base con sistema KCAELUM v8`.

### Etapa 4 — Landing rediseño (v8)

Mira **`docs/reference/kcaelum-visual-v8.html`** como spec visual exacta. Reescribe:

- **`apps/web/app/page.tsx`**: structure de la landing (Nav → Hero → Marquee → Features → CTA → Footer).
- **`components/landing/navbar.tsx`**: logo Big Shoulders + nav minimal + CTA pill.
- **`components/landing/hero.tsx`**: asimétrico 2 col, pill + headline (con palabra accent) + sub + CTAs + meta. **Lado derecho: dashboard preview card** (componente nuevo `<DashboardPreview />`).
- **`components/landing/marquee.tsx`** (nuevo): strip mono con animation scroll.
- **`components/landing/features.tsx`** (rehacer): grid asimétrica (1 big + 2 chicas), big card con simulación de chat o un caso de uso visual.
- **`components/landing/pricing.tsx`**: actualiza al estilo cream (4 cards, una "destacada" con border accent y badge "Más popular").
- **`components/landing/cta.tsx`** y `footer.tsx`: minimal cream.

Importante:
- Dashboard preview a la derecha del hero **debe verse real** — usa datos de ejemplo realistas (Milagros Giglio, Joaquín Camborda, etc. — los mismos del v8 HTML).
- Marquee items: "Plan clínico", "WhatsApp Cloud API", "Antropometría ISAK", "220+ alimentos peruanos", "Yape · Plin · Culqi", "4 agentes IA", "Coach diario".

Commit: `feat(landing): rediseño completo v8 (cream + Big Shoulders + asimétrico + dashboard preview)`.

### Etapa 5 — Dashboard refresh (cream coherente)

Aplica el mismo sistema al dashboard del nutri:

- **`app/(dashboard)/layout.tsx`**: sidebar `--bg-elevated` (blanco), border derecho `--border`, logo "Kcaelum" Big Shoulders arriba, items Inter 500, item activo con trazo izquierdo accent de 2px (no fondo coloreado), avatar abajo con inicial en Big Shoulders italic.
- **Páginas del dashboard**: eyebrow mono uppercase con el contexto (ej. "Pacientes · 19 jun 2026"), h1 Inter Tight 600, sub Inter 400.
- **Tablas**: th en Geist Mono uppercase, td en Geist regular, pills de estado con verde botánico para "En plan", warm tone para "Revisar".
- **Cards de stats** (dashboard home): valor en Geist Mono 28-32px, label mono uppercase 9-10px.
- **Empty states**: eyebrow mono + h2 Inter Tight + body + CTA ghost.
- **Botones**: aplicar variantes nuevas.

Commit: `feat(dashboard): refresh visual cream coherente con landing v8`.

### Etapa 6 — Ficha del paciente (rediseño completo)

Specs visuales obligatorias:
- **`docs/reference/patient-detail-D-tabs-dashboard.html`** — layout con datos.
- **`docs/reference/patient-detail-E-empty-state.html`** — empty state paciente nuevo.

Rehacer `app/(dashboard)/dashboard/patients/[id]/page.tsx`:

- **Header limpio**: nombre Big Shoulders 64px, tags inline (objetivo accent + sexo·edad + activo Nd + plan vigente), contacto en Geist Mono.
- **Botonera**: `[✏ icon] [Enviar mensaje] [⋯ Más] [+ Armar plan ▾] [▶ Iniciar consulta]`
  - **"Iniciar consulta"** = acción primaria (siempre disponible, no depende de cita previa).
  - **"Armar plan"** = botón secondary con dropdown de 5 modalidades:
    - Por intercambios (grupos por porciones · estilo INTA)
    - Por equivalencias (cambia un alimento por otro de su grupo)
    - Estricto (gramaje exacto · sin sustituciones)
    - Menú semanal (7 días definidos · sin opciones)
    - ─────────
    - ✦ Generar con IA (verde · separado con divider)
- **Tabs horizontales** debajo del header con `border-bottom` accent en el activo: Resumen · Ficha clínica · Planes (count) · Mediciones (count) · Adherencia · Indicaciones · Notas.
- **Tab Resumen = dashboard tipo hub** (3 quick cards 1.4fr / 1fr / 1fr):
  - Card 1 featured (bg `--accent`, texto blanco): "Plan vigente" + título Big Shoulders + sub mono + grid de 4 macros (Carbos / Proteína / Grasa / Fibra) con valor Big Shoulders 22px.
  - Card 2: "Adherencia · 14 días" + número Big Shoulders 52px + sparkline de barras (días sin registro como `--border` chiquitas) + meta racha.
  - Card 3: "Antropometría · fecha" + peso Big Shoulders 52px + delta pill + sub mono (cintura, IMC, altura).
- **Secondary row**: última medición (cintura, % grasa, Σ6) + próxima cita.

**Empty state** (paciente sin plan ni mediciones — usa la spec del mockup E):
- En vez de mostrar los KPIs vacíos, reemplaza todo el tab Resumen por una **onboarding card central** con 4 pasos:
  1. Datos básicos cargados (done ✓)
  2. Completar ficha clínica
  3. Registrar primera medición
  4. Armar primer plan
- Aside derecho "Lo que sabemos hoy" con solo los campos llenos (no penalizar visualmente los vacíos).
- CTA secundaria "+ Programar primera consulta".

Commit: `feat(patients): rediseño ficha paciente (hub dashboard) + empty state nuevo`.

### Etapa 7 — Workflow de consulta (Iniciar + 5 pasos + 4 tipos)

Specs visuales obligatorias:
- **`docs/reference/patient-detail-F2-modal-iniciar-consulta-v2.html`** — modal con 4 tipos.
- **`docs/reference/patient-detail-G-consulta-en-curso.html`** — pantalla con stepper.

**Migración `0032_consultations.sql`** (idempotente, RLS por professional_id):
```sql
create type consultation_type as enum ('virtual','presencial','domicilio','cuestionario');
create type consultation_status as enum ('draft','in_progress','completed','cancelled');

create table if not exists consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  professional_id uuid references professionals(id) on delete cascade,
  type consultation_type not null,
  status consultation_status not null default 'draft',
  location_id uuid,         -- references professional_locations(id) si presencial
  video_app text,           -- 'meet','zoom','whereby' si virtual
  video_link text,
  domicile_address text,    -- si domicilio
  questionnaire_response_id uuid,  -- si tipo='cuestionario'
  started_at timestamptz,
  completed_at timestamptz,
  steps_completed jsonb default '{}'::jsonb,
  anamnesis_text text,
  next_appointment_id uuid,
  internal_notes text,
  created_at timestamptz default now()
);
create index if not exists consultations_patient_idx on consultations(patient_id, completed_at desc);
-- + RLS standard del proyecto
```

**Modal "Iniciar consulta"** (`components/dashboard/consultations/start-modal.tsx`):
- Trigger desde el botón ▶ Iniciar consulta de la ficha (siempre disponible, ad-hoc o agendado).
- 4 type cards en grid 2x2:
  - Virtual ⊡ (videollamada con app vinculada)
  - Presencial ▤ (en sede)
  - Domicilio ⌂ (visita al paciente)
  - Por cuestionario ✎ (asincrónica · con badge "Nuevo")
- Form contextual según tipo:
  - **Virtual**: muestra la app vinculada del nutri (lee `professionals.default_video_app`), "Cambiar app" → settings. Hint verde: "Link se genera al iniciar y se envía por WhatsApp".
  - **Presencial**: dropdown de sedes (lee `professional_locations`). Si solo tiene 1, autoselect.
  - **Domicilio**: textarea con dirección autolle
**Pantalla "Consulta en curso"** (`app/(dashboard)/dashboard/consultations/[id]/page.tsx`):
- **Topbar sticky**: "← Salir" + nombre paciente + badge tipo (color accent) + timer "En curso · MM:SS" con dot pulse + "Guardar y pausar" | "Finalizar consulta →".
- **Layout grid**: 1fr / 320px (main + sidebar contexto).
- **Stepper horizontal de 5 pasos**: Anamnesis · Mediciones · Plan · Pago · Próxima cita. Done en verde, active con border accent, otros con borde sutil. Cada paso clickeable (no lineal estricto).
- **Paso 1 — Anamnesis**: textarea grande "Cómo se sintió esta semana", chips síntomas, slider 0-100% cumplimiento del plan reportado, textarea cambios en medicación.
- **Paso 2 — Mediciones**: REUTILIZA `<AnthropometryFields>` existente (`apps/web/components/dashboard/anthropometry-fields.tsx`). Permite "Saltar este paso".
- **Paso 3 — Plan**: muestra plan vigente con CTAs "Ajustar plan actual" o "Crear nuevo plan".
- **Paso 4 — Pago (control interno de finanzas)**:
  - Radio: ¿Cobraste? Sí / No (bono prepago) / Sí pero después.
  - Si Sí: input monto S/ + dropdown método (lee `professionals.accepted_payment_methods`).
  - Auto-llena monto sugerido desde `professionals.consultation_pricing[type]`.
  - Crea registro en `payments` (migración 0033).
- **Paso 5 — Próxima cita**:
  - 3 quick-options grandes: **"+15 días, mismo horario"** | **"+30 días, mismo horario"** | "Elegir fecha y hora".
  - Tipo de próxima consulta (default = mismo tipo de la actual).
  - Botón "Crear cita y enviar recordatorio por WhatsApp".
- **Sidebar derecha**: objetivo + edad/sexo + altura · Medición anterior · Plan vigente con macros + alerta adherencia · Banderas clínicas.
- **Al "Finalizar consulta"**: actualiza `consultations.status = 'completed'`, manda WhatsApp al paciente con resumen + link próxima cita + plan actualizado si cambió.

Commit: `feat(consultations): workflow completo (iniciar + 5 pasos + 4 tipos consulta)`.

### Etapa 8 — Onboarding asincrónico del paciente (link compartible · mobile + desktop)

Specs visuales obligatorias:
- **`docs/reference/patient-detail-H-onboarding-link.html`** — split nutri ↔ paciente mobile.
- **`docs/reference/patient-detail-K-cuestionario-desktop.html`** — vista desktop responsive del paciente.

**Migración `0030_questionnaire_templates_and_responses.sql`** (idempotente, RLS):
```sql
create table if not exists questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  kind text check (kind in ('first_consultation','follow_up','custom')),
  sections jsonb not null,
  is_default boolean default false,
  created_at timestamptz default now()
);

create table if not exists onboarding_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  professional_id uuid references professionals(id) on delete cascade,
  template_id uuid references questionnaire_templates(id),
  access_token text unique not null,
  status text check (status in ('sent','in_progress','completed','expired')) default 'sent',
  responses jsonb default '{}'::jsonb,
  steps_completed int default 0,
  total_steps int not null,
  last_activity_at timestamptz,
  completed_at timestamptz,
  sent_at timestamptz default now()
);
-- RLS: professional_id ve los suyos; RPC SECURITY DEFINER pública via access_token.
```

**Vista del nutri** (`app/(dashboard)/dashboard/patients/[id]/onboarding/page.tsx`):
- Selector de plantilla (cards): "Onboarding básico" / "Onboarding + anamnesis" / "+ Crear plantilla".
- Toggles configurables de secciones (mediciones / antecedentes / hábitos / preferencias / foto).
- Link generado con copiar (`/p/<slug>/onboarding/<accessToken>`).
- 3 botones share: WhatsApp (mensaje pre-armado), Email, QR (qrcode.react).
- Status card con progreso en vivo + barra accent + meta última actividad.

**Vista del paciente** (ruta pública sin auth) — `app/p/[slug]/onboarding/[accessToken]/page.tsx`:

**OBLIGATORIO RESPONSIVE: mobile y desktop. AMBAS deben verse pulidas.** Almendra solo tiene mobile; nosotros somos los dos.

- **Mobile** (< 768px): stack vertical, 1-2 preguntas por viewport, header sticky con brand + paso/total + barra, footer fijo Atrás/Continuar.
- **Desktop** (>= 768px): layout `260px / 1fr / 320px` (mira mockup K):
  - **Izquierda**: índice de los N pasos con num + nombre + tiempo. Done verde, active border accent.
  - **Centro** (max-width 800px): eyebrow mono + h1 Big Shoulders + sub + field groups con `<h3>` Big Shoulders 22px y border-bottom.
  - **Derecha**: card del nutri (foto + nombre + CNP), card próxima cita si hay, tip card accent, privacy card mono.
- **Branding**: lee `professionals.brand_name` / `logo_url` / `accent_color` / `display_font`. Fallback KCAELUM default.
- **Form**: chips, radio cards, sliders, textarea según tipo de pregunta.
- **Guardado automático** debounced (server action que upserta `onboarding_responses.responses`).
- **Al completar**: notifica al nutri, precarga datos en `patients` SIN sobreescribir lo cargado manualmente.

**Plantillas seed** (insertar 2 por professional al crearse vía trigger):

1. **Primera consulta** — 7 pasos · ~12 min · `kind = 'first_consultation'`:
   P1 Datos personales · P2 Antecedentes médicos · P3 Hábitos y rutina · P4 Mediciones básicas · P5 Preferencias alimentarias · P6 Anamnesis 24h recall · P7 Objetivo y expectativas.

2. **Control / Seguimiento** — 4 pasos · ~4 min · `kind = 'follow_up'`:
   Inspírate en el form de seguimiento existente del repo **SOLO como referencia conceptual** (NO copies entero — es corto a propósito).
   P1 Cómo te has sentido (textarea + chips síntomas) · P2 Peso + cintura · P3 Cumplimiento plan (slider 0-100%) · P4 Cambios o notas.

**Reuso obligatorio**: hereda enums y campos de `PatientForm` (`apps/web/components/dashboard/patient-form.tsx`). NO reinventes selectores de gender, goal, etc.

Commit: `feat(onboarding): cuestionario asincrónico paciente (mobile + desktop responsive)`.

### Etapa 9 — Dashboard de finanzas (control interno del nutri)

Nuevo screen `app/(dashboard)/dashboard/finances/page.tsx`.

**Migración `0033_payments.sql`** (idempotente, RLS):
```sql
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  patient_id uuid references patients(id),
  consultation_id uuid references consultations(id),
  amount numeric(10,2) not null,
  currency text default 'PEN',
  method text check (method in ('cash','yape','plin','card','transfer','prepaid')),
  status text check (status in ('paid','pending','refunded')) default 'paid',
  paid_at timestamptz,
  notes text,
  created_at timestamptz default now()
);
create index if not exists payments_prof_paid_idx on payments(professional_id, paid_at desc);
```

**Pantalla**:
- Header: eyebrow mono "Finanzas · jun 2026" + h1 Big Shoulders 56px "Ingresos del mes".
- 4 KPIs grandes: Ingresos del mes (S/) / Consultas cobradas / Pendientes de cobro (S/) / Ticket promedio (S/).
- Gráfico de barras (recharts) — ingresos por semana últimos 12 meses con barras accent.
- Tabla de movimientos: fecha, paciente, tipo consulta, método (pill), monto, estado.
- Filtros: rango fechas, método, estado. Export CSV.
- Sidebar marca "Finanzas" como nuevo item.

Commit: `feat(finances): dashboard de control interno de pagos`.

### Etapa 10 — Plan builder y editores (aplicar sistema visual)

Aplica el sistema visual al editor de plan (incluyendo modo deportista del Lote 3) y al editor de pacientes/recetas:
- Wizard de plan: pasos con eyebrow mono + título Inter Tight + sub.
- Acordeones del modo deportista (E1-E10 del Lote 3): cabecera con número display Big Shoulders + título Inter Tight + indicador "configurado/sin configurar".
- Forms (intercambios, antropometría, etc.): inputs con focus ring accent, labels mono uppercase, errores en color suave.

Commit: `feat(plans): aplicar sistema visual v8 al plan builder y editores`.

### Etapa 11 — PDF + HTML compartible (heredan el branding)

- **`components/plan-pdf.tsx`**: actualiza header verde botánico para usar `#1F4E3D` por default, usa `pdf_accent_color` / `pdf_theme` / `pdf_tagline` de la migración 0010 + los nuevos `brand_name` / `logo_url` / `photo_url` de la 0028 (etapa 12). Tipografía del PDF se mantiene (Times-Roman / Helvetica builtin — NO rompas el font fix).
- **`app/plan/[token]/page.tsx`**: aplica tokens cream + componentes coherentes con app y PDF, leyendo branding del nutri.

Commit: `feat(pdf+html): branding KCAELUM v8 consistente en deliverables`.

### Etapa 12 — Personalización per-nutri (TIER 1 + 2 + 3 completo)

Esta etapa REEMPLAZA la versión chica de personalización del prompt anterior.

**Migración `0028_professional_branding_extended.sql`** (idempotente):
```sql
alter table professionals
  add column if not exists brand_name text,
  add column if not exists logo_url text,
  add column if not exists photo_url text,
  add column if not exists accent_color text default '#1F4E3D',
  add column if not exists app_theme text default 'cream' check (app_theme in ('cream','dark')),
  add column if not exists display_font text default 'big-shoulders' check (display_font in ('big-shoulders','fraunces','editorial-new','dm-serif')),
  add column if not exists subdomain text unique,
  add column if not exists default_video_app text default 'meet' check (default_video_app in ('meet','zoom','whereby','jitsi')),
  add column if not exists default_followup_days int default 30,
  add column if not exists patient_language text default 'es' check (patient_language in ('es','en')),
  add column if not exists legal_disclaimer text;
```

**Migración `0029_professional_locations_and_pricing.sql`**:
```sql
create table if not exists professional_locations (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  address text,
  maps_url text,
  hours jsonb,
  is_default boolean default false,
  created_at timestamptz default now()
);

alter table professionals
  add column if not exists accepted_payment_methods text[] default array['cash','yape','plin'],
  add column if not exists consultation_pricing jsonb default '{"first":150,"control":80,"home":200,"questionnaire":60}'::jsonb;
```

**Migración `0031_communication_templates.sql`**:
```sql
create table if not exists whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  kind text check (kind in ('welcome','reminder','onboarding_link','plan_delivery','followup','custom')),
  name text,
  body text not null,
  is_default boolean default false,
  created_at timestamptz default now()
);
-- seed: 5 plantillas default por professional via trigger.
```

**Aplicación del branding en runtime**:
- `(dashboard)/layout.tsx`: lee `app_theme` + `accent_color` + `display_font` del profesional logueado.
  - Si `app_theme = 'dark'`: class `.dark` al `<html>`.
  - Si `accent_color` !== default: inyecta `<style>:root{--accent:HEX;--accent-bright:HEX;--accent-glow:rgba(HEX,0.10)}</style>`.
  - Si `display_font` !== 'big-shoulders': carga fuente alternativa con next/font/google e inyecta `--font-display`.
- PDF, HTML compartible, cuestionario del paciente, link público de reservas: TODOS heredan el branding del nutri.

Commit: `feat(branding): personalización per-nutri completa (tier 1+2+3)`.

### Etapa 13 — Settings rediseño completo (estructura tabs)

Rehacer `app/(dashboard)/dashboard/settings/page.tsx` con tabs:

1. **Mi marca**: upload logo + foto, nombre marca, color picker (presets verde / azul `#1E3A8A` / terracota `#A0522D` / coral `#E07856` / morado `#6B21A8` + custom hex), radio cream/dark, select fuente display con preview live.
2. **Sedes**: lista + add/edit con name + address + maps_url + hours.
3. **Apps vinculadas**: dropdown video app default + (futuro) flow OAuth para vincular Google/Zoom.
4. **Pagos y tarifas**: checkboxes de métodos aceptados, inputs de precio por tipo de consulta.
5. **Plantillas WhatsApp**: lista editable de los 5 mensajes pre-armados con preview.
6. **Plantillas cuestionario**: lista de `questionnaire_templates` editables (creator visual de pasos + preguntas).
7. **Reservas**: slug, días/horarios disponibles, frecuencia followup default (15/30/custom).
8. **Legal**: textarea disclaimer personalizado para planes y PDFs + select idioma paciente.

Cada sub-screen con eyebrow mono + h1 Big Shoulders + sistema v8. Previews live cuando aplique (color picker → mini-dashboard cambia accent en vivo).

Commit: `feat(settings): rediseño + tabs (marca · sedes · apps · pagos · plantillas · reservas · legal)`.

### Etapa 14 — Documentación

- `docs/design-system.md`: tokens v8, fuentes, ejemplos de uso.
- `CLAUDE.md`: actualiza convenciones + estructura de personalización.
- `docs/consultations-workflow.md`: 5 pasos, 4 tipos de consulta.
- `docs/patient-onboarding.md`: flujo asincrónico, plantillas seed, endpoint público.
- `docs/handoff-context.md`: lista migraciones nuevas (0028-0033).

Commit: `docs: sistema de diseño KCAELUM v8 + workflows consulta y onboarding`.

## Migraciones nuevas (resumen para aplicar al final en orden)

Al terminar todas las etapas, en el REPORTE FINAL lista las migraciones en orden para que Bruno las aplique manualmente en Supabase SQL Editor:

1. `0028_professional_branding_extended.sql` (etapa 12)
2. `0029_professional_locations_and_pricing.sql` (etapa 12)
3. `0030_questionnaire_templates_and_responses.sql` (etapa 8)
4. `0031_communication_templates.sql` (etapa 12)
5. `0032_consultations.sql` (etapa 7)
6. `0033_payments.sql` (etapa 9)

Todas **idempotentes** (`if not exists`, `drop function if exists` antes de recrear RPCs) y con **RLS habilitada con policies por professional_id**.

## MODO TURBO — guardarraíles

Tienes bypass de permisos activo. Aún así, **detente y pregúntame antes de**:

- DROP, DELETE, RESET --HARD, push --force, rm -rf masivo.
- Tocar `.env*`, exponer secretos, aflojar RLS.
- Romper APIs existentes (Server Actions, endpoints) — el rediseño es de estilo + features nuevas, no rompas contratos existentes.
- Cambiar fuentes del PDF (Times-Roman / Helvetica builtin del @react-pdf/renderer — NO uses fuentes externas, ya hay historia de bugs).

## Velocidad

- Batch git: agrupa commits por etapa, una etapa = un commit.
- Batch typecheck: corre `pnpm typecheck` al final de cada etapa antes de commitear.
- Reads paralelos cuando necesites entender contexto de múltiples archivos.
- Si una build/test falla: máximo 2 intentos. Si falla igual, marca tarea como bloqueada y sigue.

## Reglas inquebrantables

1. **Castellano neutro** en UI, comentarios y commits. CERO voseo (vos/tenés/podés/sos).
2. **TypeScript estricto**. Cero `any`.
3. **Server Components por defecto**. `"use client"` solo donde haya interactividad real.
4. **RLS siempre** en tablas nuevas, policies por professional_id.
5. **Migraciones idempotentes**, numeradas correlativamente.
6. **Reuso de componentes existentes** cuando aplique (`AnthropometryFields`, `PatientForm`, etc.) — no reinventes.
7. **Mockups en `docs/reference/`** son spec visual exacta. Ábrelos y respétalos.
8. **Mobile + desktop** son AMBOS obligatorios en las vistas del paciente (onboarding asincrónico).

## Verificación final

Al terminar TODAS las etapas:

1. `pnpm typecheck` en root debe pasar limpio.
2. `pnpm build` debe pasar limpio.
3. `pnpm test` debe pasar (tests existentes).
4. `pnpm lint` debe pasar.
5. Lista de migraciones nuevas en el REPORTE FINAL.
6. Confirmar que `kcaelum-visual-v8.html` y `patient-detail-*.html` se respetaron visualmente.

Cuando todo esté verde, escribe el reporte final como `docs/reports/rediseno-v8-completo.md` y haz un commit `docs: reporte final rediseño v8`.

=== FIN ===
etapas:

1. `pnpm typecheck` en root debe pasar limpio.
2. `pnpm build` debe pasar limpio.
3. `pnpm test` debe pasar (tests existentes, no agregues nuevos a menos que sean críticos).
4. `pnpm lint` debe pasar.
5. Lista de migraciones nuevas listas en el REPORTE FINAL.
6. Confirmar que el HTML de `kcaelum-visual-v8.html` y los `patient-detail-*.html` se respetaron visualmente.

Cuando todo esté verde, escribe el reporte final como `docs/reports/rediseno-v8-completo.md` y haz un commit `docs: reporte final rediseño v8`.nada del paciente, editable.
  - **Cuestionario**: pills de plantilla + textarea mensaje al paciente + hint sobre flujo asincrónico.
- Notas previas (textarea opcional).
- Footer: Cancelar | Comenzar consulta →.

**Pantalla "Consulta en curso"** (`app/(dashboard)/dashboard/consultations/[id]/page.tsx`):
- **Topbar sticky**: "← Salir" + nombre paciente + badge tipo (color accent) + timer "En curso · MM:SS" con dot pulse + "Guardar y pausar" | "Finalizar consulta →".
- **Layout grid**: 1fr / 320px (main + sidebar contexto).
- **Stepper horizontal de 5 pasos** sobre el main: Anamnesis · Mediciones · Plan · Pago · Próxima cita. Done en verde, active con border accent, otros con borde sutil. Cada paso es clickeable (no lineal estricto).
- **Paso 1 — Anamnesis**: textarea grande "Cómo se sintió esta semana", chips síntomas (energía baja / sueño malo / hambre constante / etc.), slider 0-100% cumplimiento del plan reportado, textarea cambios en medicación.
- **Paso 2 — Mediciones**: REUTILIZA `<AnthropometryFields>` existente (`apps/web/components/dashboard/anthropometry-fields.tsx`) — no reinventes. Permite "Saltar este paso".
- **Paso 3 — Plan**: muestra plan vigente con CTAs "Ajustar plan actual" o "Crear nuevo plan" (lleva al plan builder del Lote 3 en modal o nueva ruta).
- **Paso 4 — Pago (control interno de finanzas)**:
  - Radio: ¿Cobraste? Sí / No (bono prepago) / Sí pero después.
  - Si Sí: input monto S/ + dropdown método (lee `professionals.accepted_payment_methods`: cash / yape / plin / card / transfer).
  - Auto-llena monto sugerido desde `professionals.consultation_pricing[type]`.
  - Notas internas opcional.
  - Crea registro en `payments` (migración 0033, ver etapa 9).
- **Paso 5 — Próxima cita**:
  - 3 quick-options grandes: **"+15 días, mismo horario"** | **"+30 días, mismo horario"** | "Elegir fecha y hora".
  - Tipo de próxima consulta (mismo selector que Iniciar consulta, default = mismo tipo de la actual).
  - Botón "Crear cita y enviar recordatorio por WhatsApp".
- **Sidebar derecha**: objetivo + edad/sexo + altura · sección Medición anterior · sección Plan vigente con macros + alerta adherencia · Banderas clínicas.
- **Al "Finalizar consulta"**: actualiza `consultations.status = 'completed'`, crea snapshot del estado, manda WhatsApp al paciente con resumen + link próxima cita + plan actualizado si cambió.

Commit: `feat(consultations): workflow completo (iniciar + 5 pasos + 4 tipos consulta)`.

### Etapa 8 — Onboarding asincrónico del paciente (link compartible · mobile + desktop)

Specs visuales obligatorias:
- **`docs/reference/patient-detail-H-onboarding-link.html`** — split nutri ↔ paciente mobile.
- **`docs/reference/patient-detail-K-cuestionario-desktop.html`** — vista desktop responsive del paciente.

**Migración `0030_questionnaire_templates_and_responses.sql`** (idempotente, RLS):
```sql
create table if not exists questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  kind text check (kind in ('first_consultation','follow_up','custom')),
  sections jsonb not null,
  is_default boolean default false,
  created_at timestamptz default now()
);

create table if not exists onboarding_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  professional_id uuid references professionals(id) on delete cascade,
  template_id uuid references questionnaire_templates(id),
  access_token text unique not null,
  status text check (status in ('sent','in_progress','completed','expired')) default 'sent',
  responses jsonb default '{}'::jsonb,
  steps_completed int default 0,
  total_steps int not null,
  last_activity_at timestamptz,
  completed_at timestamptz,
  sent_at timestamptz default now()
);
-- RLS: professional_id ve los suyos; RPC SECURITY DEFINER public para acceder via access_token.
```

**Vista del nutri** (`app/(dashboard)/dashboard/patients/[id]/onboarding/page.tsx`):
- Selector de plantilla (cards 2 col): "Onboarding básico" / "Onboarding + anamnesis" / "+ Crear plantilla".
- Toggles configurables de secciones a incluir (mediciones / antecedentes / hábitos / preferencias / foto).
- Link generado con botón copiar (`/p/<professionalSlug>/onboarding/<accessToken>`).
- 3 botones share: WhatsApp (mensaje pre-armado con link), Email, QR (modal con qrcode.react).
- Status card con progreso en vivo: "X de N pasos completados" + barra de progreso accent + meta última actividad.

**Vista del paciente** (ruta pública sin auth) — `app/p/[slug]/onboarding/[accessToken]/page.tsx`:

**OBLIGATORIO RESPONSIVE: mobile y desktop. AMBAS deben verse pulidas.** (Almendra solo tiene mobile; nosotros somos los dos.)

- **Mobile** (viewport < 768px): stack vertical, 1-2 preguntas por viewport, header sticky con brand + paso/total + barra progreso, footer fijo con Atrás/Continuar.
- **Desktop** (viewport >= 768px): layout 3 columnas `260px / 1fr / 320px` (mira mockup K):
  - **Izquierda**: índice de los N pasos con num + nombre + tiempo estimado. Done en verde, active con border accent.
  - **Centro** (max-width 800px): eyebrow mono + h1 Big Shoulders + sub + field groups con `<h3>` Big Shoulders 22px y border-bottom.
  - **Derecha**: card del nutri (foto + nombre + CNP), card de "Tu primera consulta" si hay cita agendada, tip card accent, privacy card mono.
- **Branding**: lee `professionals.brand_name` / `logo_url` / `accent_color` / `display_font`. Si el nutri no setea nada, usa KCAELUM default.
- **Form responsivo**: mix de inputs según tipo de pregunta (chips para escalas cortas, radio cards para selecciones explicativas, slider para escalas numéricas, textarea libre).
- **Guardado automático** cada cambio (debounced, server action que upserta `onboarding_responses.responses` por access_token).
- **Al completar**: notifica al nutri (futuro: WhatsApp/email), precarga datos en `patients` table sin sobreescribir lo que el nutri haya puesto manualmente. Marca `status = 'completed'`, `completed_at = now()`.

**Plantillas seed** (insertar 2 por defecto por cada professional al crearse vía trigger en la migración):

1. **Primera consulta** — 7 pasos · ~12 min · `kind = 'first_consultation'`:
   - Paso 1: Datos personales (full_name, birth_date, gender, phone, email).
   - Paso 2: Antecedentes médicos (medical_conditions, medications, allergies, cirugías previas).
   - Paso 3: Hábitos y rutina (sueño horas + calidad chips, actividad física scale 5 opciones, agua slider vasos/día, alcohol chips, cafés text, fumar chips).
   - Paso 4: Mediciones básicas (peso, altura, cintura — el paciente carga lo que pueda; opcional).
   - Paso 5: Preferencias alimentarias (food_preferences textarea, food_dislikes textarea, restricciones religiosas/éticas chips).
   - Paso 6: Anamnesis 24h recall (textarea "qué comiste ayer" + select número de comidas).
   - Paso 7: Objetivo y expectativas (goal select del enum existente + textarea libre).

2. **Control / Seguimiento** — 4 pasos · ~4 min · `kind = 'follow_up'`:
   - Inspírate en el form de seguimiento existente del repo SOLO como referencia conceptual (NO copies entero — es corto a propósito).
   - Paso 1: Cómo te has sentido esta semana (textarea grande + chips síntomas).
   - Paso 2: Peso actual + cintura.
   - Paso 3: Cumplimiento del plan (slider 0-100% + textarea "qué te costó más").
   - Paso 4: Cambios o notas (textarea libre).

**Reuso obligatorio**: heredá enums y campos de `PatientForm` (`apps/web/components/dashboard/patient-form.tsx`) — gender, goal, etc. NO reinventes selectores.

Commit: `feat(onboarding): cuestionario asincrónico del paciente (mobile + desktop responsive)`.

### Etapa 9 — Dashboard de finanzas (control interno del nutri)

Nuevo screen `app/(dashboard)/dashboard/finances/page.tsx`.

**Migración `0033_payments.sql`** (idempotente, RLS):
```sql
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  patient_id uuid references patients(id),
  consultation_id uuid references consultations(id),
  amount numeric(10,2) not null,
  currency text default 'PEN',
  method text check (method in ('cash','yape','plin','card','transfer','prepaid')),
  status text check (status in ('paid','pending','refunded')) default 'paid',
  paid_at timestamptz,
  notes text,
  created_at timestamptz default now()
);
create index if not exists payments_prof_paid_idx on payments(professional_id, paid_at desc);
-- + RLS por professional_id
```

**Pantalla finanzas**:
- Header: eyebrow mono "Finanzas · jun 2026" + h1 Big Shoulders 56px "Ingresos del mes".
- **4 KPIs grandes** en grid: Ingresos del mes (S/) / Consultas cobradas (count) / Pendientes de cobro (S/) / Ticket promedio (S/).
- **Gráfico de barras** (instala recharts si no está) — ingresos por semana últimos 12 meses con barras accent.
- **Tabla de movimientos**: fecha, paciente (link), tipo consulta, método (pill), monto, estado.
- **Filtros**: rango fechas, método de pago, estado.
- **Export CSV** de los movimientos filtrados.
- Sidebar (mismo del dashboard layout) marca "Finanzas" como nuevo item.

Commit: `feat(finances): dashboard de control interno de pagos`.

### Etapa 10 — Plan builder y editores (aplicar sistema visual)

Aplica el sistema visual al editor de plan (incluyendo modo deportista del Lote 3) y al editor de pacientes/recetas:

- Wizard de plan: pasos con eyebrow mono + título Inter Tight + sub.
- Acordeones del modo deportista (E1-E10 del Lote 3): cabecera con número display Big Shoulders + título Inter Tight + indicador "configurado/sin configurar".
- Forms (intercambios, antropometría, etc.): inputs con focus ring accent, labels mono uppercase, errores en color suave.

Commit: `feat(plans): aplicar sistema visual v8 al plan builder y editores`.

### Etapa 11 — PDF + HTML compartible (heredan el branding)

- **`components/plan-pdf.tsx`**: actualiza el header verde botánico para que use `#1F4E3D` por default, y usa los campos `pdf_accent_color` / `pdf_theme` / `pdf_tagline` de la migración 0010 + los nuevos `brand_name` / `logo_url` / `photo_url` de la migración 0028 (etapa 12) para personalización por nutri. Tipografía del PDF se mantiene (Times-Roman / Helvetica builtin — no rompas el font fix).
- **`app/plan/[token]/page.tsx`** (HTML compartible del Lote 3): aplica los mismos tokens cream + componentes para que se vea cohesivo con la app y el PDF, leyendo el branding del nutri.

Commit: `feat(pdf+html): branding KCAELUM v8 consistente en deliverables`.

### Etapa 12 — Personalización per-nutri (TIER 1 + 2 + 3 completo)

Esta etapa REEMPLAZA la versión chica de "personalización" del prompt anterior. Va con todo.

**Migración `0028_professional_branding_extended.sql`** (idempotente):
```sql
alter table professionals
  add column if not exists brand_name text,                 -- "Centro Camborda" o null = usa KCAELUM
  add column if not exists logo_url text,
  add column if not exists photo_url text,
  add column if not exists accent_color text default '#1F4E3D',
  add column if not exists app_theme text default 'cream' check (app_theme in ('cream','dark')),
  add column if not exists display_font text default 'big-shoulders' check (display_font in ('big-shoulders','fraunces','editorial-new','dm-serif')),
  add column if not exists subdomain text unique,           -- "maria" → maria.kcaelum.com (futuro DNS)
  add column if not exists default_video_app text default 'meet' check (default_video_app in ('meet','zoom','whereby','jitsi')),
  add column if not exists default_followup_days int default 30,
  add column if not exists patient_language text default 'es' check (patient_language in ('es','en')),
  add column if not exists legal_disclaimer text;
```

**Migración `0029_professional_locations_and_pricing.sql`**:
```sql
create table if not exists professional_locations (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  address text,
  maps_url text,
  hours jsonb,
  is_default boolean default false,
  created_at timestamptz default now()
);
-- RLS por professional_id

alter table professionals
  add column if not exists accepted_payment_methods text[] default array['cash','yape','plin'],
  add column if not exists consultation_pricing jsonb default '{"first":150,"control":80,"home":200,"questionnaire":60}'::jsonb;
```

**Migración `0031_communication_templates.sql`**:
```sql
create table if not exists whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  kind text check (kind in ('welcome','reminder','onboarding_link','plan_delivery','followup','custom')),
  name text,
  body text not null,
  is_default boolean default false,
  created_at timestamptz default now()
);
-- seed: 5 plantillas default por cada professional via trigger.
```

**Aplicación del branding en runtime**:
- `(dashboard)/layout.tsx`: lee `app_theme` + `accent_color` + `display_font` del profesional logueado.
  - Si `app_theme = 'dark'`: agrega class `.dark` al `<html>`.
  - Si `accent_color` !== default: inyecta `<style>:root{--accent:HEX;--accent-bright:HEX;--accent-glow:rgba(HEX,0.10)}</style>`.
  - Si `display_font` !== 'big-shoulders': carga la fuente alternativa con next/font/google e inyecta `--font-display`.
- PDF, HTML compartible, cuestionario del paciente, link público de reservas: TODOS leen branding del nutri y aplican consistentemente.

Commit: `feat(branding): personalización per-nutri completa (tier 1+2+3)`.

### Etapa 13 — Settings rediseño completo (estructura tabs)

Rehacer `app/(dashboard)/dashboard/settings/page.tsx` con tabs:

1. **Mi marca**: upload logo + foto, input nombre marca, color picker (presets verde / azul `#1E3A8A` / terracota `#A0522D` / coral `#E07856` / morado `#6B21A8` + custom hex), radio cream/dark, select fuente display con preview.
2. **Sedes**: lista + add/edit con name + address + maps_url + hours table.
3. **Apps vinculadas**: dropdown video app default + (futuro) flow OAuth para vincular Google/Zoom.
4. **Pagos y tarifas**: checkboxes de métodos aceptados, inputs de precio por tipo de consulta (first/control/home/questionnaire).
5. **Plantillas WhatsApp**: lista editable de los 5 mensajes pre-armados (welcome / reminder / onboarding_link / plan_delivery / followup) con preview.
6. **Plantillas cuestionario**: lista de `questionnaire_templates` editables. Creator visual de pasos + preguntas (drag and drop opcional, suficiente con add/remove ordenado).
7. **Reservas**: slug, días/horarios disponibles, frecuencia followup default (15/30/custom).
8. **Legal**: textarea disclaimer personalizado para planes y PDFs + select idioma paciente.

Cada sub-screen con eyebrow mono + h1 Big Shoulders + forms en sistema v8. Previews live cuando aplique (color picker → mini-dashboard cambia accent en vivo).

Commit: `feat(settings): rediseño + tabs (marca · sedes · apps · pagos · plantillas · reservas · legal)`.

### Etapa 14 — Documentación

- Actualiza `docs/design-system.md` con tokens v8, fuentes, ejemplos de uso, screenshots si puedes.
- Actualiza `CLAUDE.md` sección "Convenciones del código" mencionando el sistema KCAELUM v8 + la nueva estructura de personalización.
- Nuevo `docs/consultations-workflow.md` documentando el flujo de los 5 pasos y los 4 tipos.
- Nuevo `docs/patient-onboarding.md` documentando el flujo asincrónico, plantillas seed, y endpoint público.
- Documenta decisiones grandes (cream sobre dark, Big Shoulders sobre Cormorant, hub + drill-down sobre tabs puras) con racional breve.
- Lista completa de migraciones nuevas en `docs/handoff-context.md` (0028-0033).

Commit: `docs: sistema de diseño KCAELUM v8 + workflows consulta y onboarding`.

## Migraciones nuevas (resumen para aplicar al final en orden)

Al terminar todas las etapas, en el REPORTE FINAL lista las migraciones en orden de aplicación. Bruno las aplicará manualmente en Supabase SQL Editor:

1. `0028_professional_branding_extended.sql` (etapa 12)
2. `0029_professional_locations_and_pricing.sql` (etapa 12)
3. `0030_questionnaire_templates_and_responses.sql` (etapa 8)
4. `0031_communication_templates.sql` (etapa 12)
5. `0032_consultations.sql` (etapa 7)
6. `0033_payments.sql` (etapa 9)

Todas deben ser **idempotentes** (`if not exists`, `if not exists` en columnas, `drop function if exists` antes de recrear RPCs) y traer **RLS habilitada con policies por professional_id**.

## MODO TURBO — guardarraíles

Tienes bypass de permisos activo. Aún así, **detente y pregúntame antes de**:

- DROP, DELETE, RESET --HARD, push --force, rm -rf masivo.
- Tocar `.env*`, exponer secretos, aflojar RLS.
- Romper APIs existentes (Server Actions, endpoints) — el rediseño es de estilo,
  NO de lógica. Si una decisión visual requiere cambiar la lógica de un Server
  Action, pausa y pregunta.
- Cualquier cosa irreversible que no se deshaga con `git revert`.

Para todo lo demás (rebuild de componentes, refactor de styles, migraciones
aditivas, instalar fuentes): adelante sin preguntar.

## Velocidad

- Batch git: combina `git add <múltiples archivos> && git commit -m "..."`.
- Reads paralelos cuando necesitas entender contexto multi-archivo.
- No re-leer archivos que ya leíste.
- Si typecheck falla: 2 intentos máximo por tarea. Si no logras, marca tarea
  como `🟡 Bloqueada` y sigue con la siguiente independiente.

## Reglas inquebrantables

- **CERO Cormorant Garamond, CERO formato italic editorial** en headlines. Esa
  era la fórmula descartada.
- **CERO foto de comida** en el landing (descartado, "blog de recetas").
- **CERO dark cinematográfico fullscreen** como base del landing (descartado).
- **EL CREAM `#F5EFE4` ES EL FONDO PRINCIPAL** de todo (landing + dashboard).
  Dark solo en CTA final muy puntual o si el nutri elige tema oscuro en settings.
- **Verde botánico `#1F4E3D`** es el único acento. Nada de dorado, azul, magenta.
- **Big Shoulders Display SOLO en headlines de impacto y números display**, NO
  en body ni en sub-titulares (eso es Inter Tight / Geist).
- **No rompas funcionalidad del Lote 3** (recetas, deportista, indicaciones,
  HTML compartible). Solo aplica visual encima.

## Verificación final

1. `pnpm typecheck` pasa.
2. `pnpm lint` pasa.
3. `pnpm build` compila.
4. `pnpm test` pasa (26/26 + cualquier test nuevo).
5. Smoke test sugerido: levantar `pnpm dev`, comparar visualmente landing y
   dashboard con `docs/reference/kcaelum-visual-v8.html`.
6. Reporte final con lista de commits + archivos tocados + migraciones nuevas
   (0028) + lo que quedó pendiente o ambiguo.

=== FIN ===
