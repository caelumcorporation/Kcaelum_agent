# Workflow consulta v2 — anamnesis diferencial + notas flotantes + timer + historial (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que NO hay otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 3.5-4 horas autónomas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano peruano neutro, **CERO voseo argentino**. Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá", "decime", "pasame". Usa siempre formas de "tú": haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega, dime, pásame.

## Misión

Mejorar el workflow de consulta del nutricionista con 7 features que cierran gaps importantes de UX. Claude Design ya generó los mockups pixel-perfect en `docs/reference/screens/workflow-consulta-v2/` — esos HTML son la **spec visual obligatoria**.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Si hay diff sin commitear, reportar y detener. Árbol limpio.

Lee y abre estos 8 archivos del repo (son los mockups oficiales de Claude Design):

```
docs/reference/screens/workflow-consulta-v2/index.html              ← catálogo de navegación
docs/reference/screens/workflow-consulta-v2/1-timer-flotante.html
docs/reference/screens/workflow-consulta-v2/2-notas-flotantes.html
docs/reference/screens/workflow-consulta-v2/3-anamnesis-primera.html
docs/reference/screens/workflow-consulta-v2/4-anamnesis-seguimiento.html
docs/reference/screens/workflow-consulta-v2/5-alertas-contextuales.html
docs/reference/screens/workflow-consulta-v2/6-mi-historial.html
docs/reference/screens/workflow-consulta-v2/7-sidebar-colapsable.html
```

Tu trabajo: **replicarlos pixel-perfect** en código React + integrar con la lógica de datos real de Supabase.

## Reglas inquebrantables

1. **Castellano peruano neutro, sin voseo** (regla #1 de arriba).
2. TypeScript estricto, cero `any`.
3. Server Components por defecto.
4. RLS y backend NO se tocan a menos que se indique explícitamente.
5. Reuso de componentes existentes (no reinventes).
6. Sistema visual v8 locked — usa exactamente los tokens (`--accent`, `--bg`, `--fg`, etc.) y las clases (`kc-pill`, `kc-eyebrow`, etc.) ya definidas en `globals.css`.
7. Migraciones aditivas e idempotentes.
8. Sentry / Resend / Vercel NO se tocan en este lote.

## Detente y pregunta antes de:

- DROP / DELETE / TRUNCATE.
- Tocar `.env*` o secretos.
- Aflojar RLS.
- Cambiar fuentes del PDF.

---

## BLOQUE 1 — Timer flotante de consulta activa

**Spec visual obligatoria**: `docs/reference/screens/workflow-consulta-v2/1-timer-flotante.html`.

### 1.1 Componente `<ActiveConsultationBadge />`

Crea `apps/web/components/dashboard/active-consultation-badge.tsx` (Client Component).

Características:
- Círculo de 56 px con border 2 px verde botánico (`--accent`).
- Dentro: tiempo en `MM:SS` (font display Big Shoulders 700, 14-16 px).
- Pulse sutil del border (animation CSS).
- Color del border cambia por duración:
  - Verde (`--accent` `#1F4E3D`) para 0-30 min.
  - Amarillo (`#D4B872`) para 30-60 min.
  - Rojo (`#A0522D` suave) para +60 min.
- Debajo del círculo: nombre del paciente (truncado a 12 chars) en `Geist Mono` 10 px.
- Tooltip al hover: "Consulta con [paciente] — X minutos · click para volver".
- Click → `router.push('/dashboard/consultations/[id]')`.
- Click derecho → context menu con: Pausar consulta · Finalizar · Ir a la consulta.
- Sidebar colapsado (mobile/tablet) → solo el círculo, sin nombre debajo.

### 1.2 Integración en sidebar layout

En `apps/web/app/(dashboard)/layout.tsx`:
- Server query: ¿hay alguna `consultation` con `status = 'in_progress'` del professional logueado?
- Si sí → renderiza `<ActiveConsultationBadge consultation={...} />` en el sidebar (encima de "Configuración").
- Si no → no renderiza nada (sin spacer).

### 1.3 Tick + cálculo de tiempo

En el client component:
- Calcula tiempo desde `started_at` con `requestAnimationFrame` throttle a 1 seg (mejor para battery que `setInterval`).
- Si han pasado +2 horas → además del color rojo, mostrar banner global en el dashboard: "Tienes una consulta abierta desde hace X horas — ¿finalizarla?".

Commit: `feat(consultations): badge flotante de consulta activa visible desde cualquier pantalla`.

---

## BLOQUE 2 — Notas flotantes con 3 tabs

**Spec visual obligatoria**: `docs/reference/screens/workflow-consulta-v2/2-notas-flotantes.html`.

### 2.1 Componente `<ConsultationNotesPanel />`

Crea `apps/web/components/dashboard/consultations/notes-panel.tsx` (Client Component).

Ubicación: drawer/panel lateral derecho **dentro** del stepper de consulta (`/dashboard/consultations/[id]`).

Estructura visual (matching mockup):
- Header del módulo con eyebrow mono "NOTAS DE ESTA CONSULTA" + botón minimizar/expandir.
- Indicador de autoguardado: "Guardado hace X seg" en mono 10 px.
- 3 tabs: "Esta consulta" · "Anteriores" · "Cuestionarios".

### 2.2 Tab "Esta consulta"

- Textarea grande (min 240 px alto, expansible).
- Placeholder: "Lo que el paciente cuenta, observaciones, ideas para el plan…".
- Autoguardado cada 5 seg via server action `saveConsultationNotes(consultationId, text)`.
- Atajo `Cmd+/` enfoca el textarea (usa `useHotkey` hook si existe, o implementa con `keydown` listener).
- Atajo `Cmd+Shift+T` inserta `[14:23]` al cursor (timestamp del momento).
- Tags rápidos con `#`: detecta `#importante`, `#seguir`, `#siguiente-consulta` en el texto (no requiere parser, solo coloreado al guardar).

Persistencia: las notas se guardan en `consultations.internal_notes` (campo existente).

### 2.3 Tab "Anteriores"

Server component que carga las últimas N consultas previas del paciente.

Layout:
- Timeline reverso (más reciente arriba).
- Cada item es una card cream con border sutil:
  - Header: icono calendario · fecha (ej. "15 jun 2026") · tipo (ej. "Control mensual · Virtual").
  - Snippet de las notas (3 líneas con ellipsis).
  - Tags clínicos detectados: cintura -2 cm · peso -1.2 kg · cumplimiento 78%.
  - CTA "Ver detalle ↓" → expande inline mostrando todo (anamnesis + mediciones + plan asignado).
- Filtros arriba: por tipo (todas / primera / control) · rango de fechas.
- Estado vacío: "Primera consulta con este paciente — todavía no hay historial."

### 2.4 Tab "Cuestionarios"

Server component que carga `onboarding_responses` + `reportes_semanales` del paciente.

Cada card:
- Header: icono cuestionario · tipo (ej. "Reporte semanal · semana 16-22 jun") · fecha.
- Resumen visual: peso, adherencia, top 3 síntomas reportados.
- CTA "Ver respuestas completas →" → modal con todas las respuestas estructuradas.
- Estado vacío: "Aún no hay cuestionarios completados."

Commit: `feat(consultations): panel de notas flotantes con 3 tabs (esta · anteriores · cuestionarios)`.

---

## BLOQUE 3 — Anamnesis diferencial: Primera vs Seguimiento

**Spec visual obligatoria**: 
- `docs/reference/screens/workflow-consulta-v2/3-anamnesis-primera.html`
- `docs/reference/screens/workflow-consulta-v2/4-anamnesis-seguimiento.html`

### 3.1 Migración 0051 — campos de anamnesis primera consulta

Crea `supabase/migrations/0051_consultation_first_anamnesis.sql`:

```sql
-- Campos específicos de anamnesis de primera consulta
alter table public.consultations
  add column if not exists first_visit_motivo text,
  add column if not exists first_visit_medical_history jsonb,
  add column if not exists first_visit_family_history text[],
  add column if not exists first_visit_lifestyle jsonb,
  add column if not exists first_visit_previous_treatments text,
  add column if not exists first_visit_patient_goals text,
  add column if not exists first_visit_expectations_timeframe text,
  add column if not exists is_first_visit boolean;

comment on column public.consultations.first_visit_medical_history is
  'JSONB: { conditions, hospitalizations, medications, allergies }';
comment on column public.consultations.first_visit_lifestyle is
  'JSONB: { typical_meals, exercise_level, sleep_hours, sleep_quality, stress, alcohol, tobacco }';
```

### 3.2 Detección automática del tipo

Lógica en server al cargar `/dashboard/consultations/[id]`:

```typescript
const previousConsultations = await supabase
  .from("consultations")
  .select("id", { count: "exact", head: true })
  .eq("patient_id", patientId)
  .neq("id", consultationId)
  .eq("status", "completed");

const isFirstVisit = (previousConsultations.count ?? 0) === 0;
```

Si no se ha guardado `is_first_visit` en la consulta actual → setearlo desde la detección.

El nutri puede override manualmente con un toggle en la parte superior del paso (matching mockup).

### 3.3 Componente `<FirstConsultAnamnesis />` (Primera consulta)

Crea `apps/web/components/dashboard/consultations/first-consult-anamnesis.tsx`.

Replica pixel-perfect el mockup `3-anamnesis-primera.html`:
- Header con eyebrow "PASO 1 · ANAMNESIS · PRIMERA CONSULTA" + h2 Big Shoulders "Conozcamos a [paciente]" + toggle "¿Es primera consulta?".
- Secciones colapsables:
  - **Motivo de consulta** (textarea).
  - **Historia médica** (enfermedades chips multi-select + textarea libre, hospitalizaciones/cirugías, medicamentos, alergias chips).
  - **Antecedentes familiares** (chips multi-select).
  - **Hábitos actuales** (alimentación textarea, ejercicio chips, sueño input+slider, estrés slider, alcohol chips, tabaco chips).
  - **Tratamientos previos** (sí/no + textarea).
  - **Objetivos del paciente** (textarea).
  - **Expectativas y plazos** (chips de tiempo).
- Banner superior si hay cuestionario completado:
  - "ℹ️ El paciente completó el cuestionario de onboarding el 18 jun. **[Pre-llenar campos]**".

### 3.4 Componente `<FollowupAnamnesis />` (Seguimiento — el actual)

Renombra el componente actual de anamnesis a `<FollowupAnamnesis />` y aplica pulidos del mockup `4-anamnesis-seguimiento.html`:
- Eyebrow "PASO 1 · ANAMNESIS · CONTROL".
- H2 "¿Cómo se sintió [paciente]?".
- Quick action arriba: **"Copiar anamnesis de consulta anterior"** → pre-rellena campos.
- Banner si hay alerta:
  - "⚠️ Adherencia bajó 30% esta semana vs la anterior. Conversar."

### 3.5 Pre-llenado desde cuestionario

Función `prefillFromOnboardingResponse(consultationId, responseId)`:
- Lee `onboarding_responses.responses` (JSONB).
- Mapea respuestas a `consultations.first_visit_*` o `consultations.anamnesis_text` según tipo.
- Solo escribe campos NULL — no sobreescribe.

Botón "Pre-llenar campos" del banner llama esta función + muestra toast "Pre-llenado desde cuestionario del 18 jun".

Commit: `feat(consultations): anamnesis diferencial (primera vs seguimiento) + pre-llenado desde cuestionario + detección automática`.

---

## BLOQUE 4 — Alertas contextuales en el stepper

**Spec visual obligatoria**: `docs/reference/screens/workflow-consulta-v2/5-alertas-contextuales.html`.

### 4.1 Componente `<ConsultationAlerts />`

Crea `apps/web/components/dashboard/consultations/alerts.tsx`.

Ubicación: banner debajo del stepper, arriba del card del paso activo.

3 niveles de alerta (matching mockup):
- **Info** (verde claro / accent glow): border-left 4 px `--accent`.
- **Atención** (amarillo cream): border-left 4 px `#D4B872`.
- **Crítico** (rojo suave): border-left 4 px `#A0522D`.

Estructura de cada alerta:
- Icono al inicio.
- Texto principal en bold + sub-texto explicativo.
- CTA inline (link subrayado).

### 4.2 Lógica de detección server-side

Server function `getConsultationAlerts(consultationId)`:

```typescript
const alerts: Alert[] = [];

// Cuestionario completado pendiente de aplicar
const lastOnboarding = await getCompletedOnboardingNotApplied(patientId);
if (lastOnboarding) {
  alerts.push({
    level: "info",
    text: `El paciente completó el cuestionario el ${formatDate(lastOnboarding.completed_at)}.`,
    cta: { label: "Pre-llenar anamnesis", action: "prefill" },
  });
}

// Plan vence pronto
const planExpiringDays = await getPlanExpiringDays(patientId);
if (planExpiringDays !== null && planExpiringDays <= 7) {
  alerts.push({
    level: planExpiringDays <= 3 ? "warning" : "info",
    text: `El plan vence en ${planExpiringDays} días.`,
    cta: { label: "Renovar o ajustar", action: "renew-plan" },
  });
}

// Adherencia baja
const recentAdherence = await getRecentAdherence(patientId, 14);
if (recentAdherence < 0.4) {
  alerts.push({
    level: "critical",
    text: `Adherencia bajó ${Math.round((1 - recentAdherence) * 100)}% en las últimas 2 semanas.`,
    cta: { label: "Conversar", action: "open-chat" },
  });
}

// Sin medición reciente
const lastMeasurementDays = await getDaysSinceLastMeasurement(patientId);
if (lastMeasurementDays > 30) {
  alerts.push({
    level: "warning",
    text: `No tienes peso registrado en ${lastMeasurementDays} días.`,
    cta: { label: "Tomar medición ahora", action: "go-to-measurements" },
  });
}

return alerts.sort(byPriority); // critical → warning → info
```

### 4.3 Integración

En `/dashboard/consultations/[id]/page.tsx`, antes del stepper:
```tsx
<ConsultationAlerts consultationId={id} />
```

Commit: `feat(consultations): alertas contextuales priorizadas en el stepper`.

---

## BLOQUE 5 — Plantillas personalizables del nutri

Permite que cada nutri tenga sus propias plantillas de anamnesis con sus preguntas favoritas.

### 5.1 Migración 0052 — plantillas de anamnesis

Crea `supabase/migrations/0052_anamnesis_templates.sql`:

```sql
create table if not exists public.anamnesis_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null,
  kind text check (kind in ('first_visit','followup','custom')),
  sections jsonb not null,
  is_default boolean default false,
  created_at timestamptz not null default now()
);

alter table public.anamnesis_templates enable row level security;

create policy "anamnesis_templates: professional"
  on public.anamnesis_templates for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create index if not exists idx_anamnesis_templates_professional
  on public.anamnesis_templates(professional_id, kind);
```

### 5.2 UI en Settings

En `apps/web/app/(dashboard)/dashboard/settings/page.tsx`, agrega tab "Plantillas de anamnesis":
- Lista de plantillas con tipo (Primera / Seguimiento / Custom).
- CRUD básico: crear, editar nombre, editar secciones, eliminar.
- Editor visual de secciones con drag & drop (si es complejo, usar simple add/remove ordenado por flechas).

### 5.3 Selector en consulta

Al iniciar el paso de Anamnesis, selector "Usar plantilla:" con dropdown que muestra las plantillas del nutri según el tipo (primera/seguimiento). Default: la marcada `is_default`.

Commit: `feat(consultations): plantillas personalizables de anamnesis por nutri`.

---

## BLOQUE 6 — Tab "Mi historial" en portal del paciente

**Spec visual obligatoria**: `docs/reference/screens/workflow-consulta-v2/6-mi-historial.html`.

### 6.1 Nueva sección en `portal-app.tsx`

Agrega tab/sección "Mi historial" junto a las existentes (Mi plan, Mediciones, Chat).

Layout matching mockup:
- Header: eyebrow mono "MI HISTORIAL" + h1 Big Shoulders "Tu evolución con Dra. Ana".
- Sub: "Aquí ves todo lo que han trabajado juntos."

Secciones:

**Consultas**:
- Timeline reverso de `consultations` con `status = 'completed'` del paciente.
- Cada item: fecha + tipo (Primera/Control) + modalidad (virtual/presencial/cuestionario) + resumen 1 línea generado server-side.
- **CRÍTICO: NO mostrar `internal_notes` del nutri** (esas son privadas).
- Solo mostrar campos no-internal: tipo, fecha, modalidad, medidas tomadas.

**Tus mediciones**:
- Gráfico de evolución de peso (últimos 3 meses, sparkline o recharts).
- Cards: peso actual vs inicial, cintura, cadera, IMC con clasificación.

**Tus planes**:
- Plan vigente destacado en card oscura.
- Planes anteriores en lista colapsada ("Ver planes anteriores ↓").

**Tus reportes semanales**:
- Lista cronológica reverso.
- Cada uno: fecha + síntomas reportados + cumplimiento %.
- Click → ver respuestas completas.

### 6.2 RPC para leer historial sin auth

Crea RPC SECURITY DEFINER `get_patient_history(portal_token text)`:
- Valida token contra `patients.portal_token`.
- Devuelve consultations + measurements + meal_plans + reportes_semanales **SIN internal_notes**.

Server action `getPatientHistoryByToken(token)` que llama la RPC.

Commit: `feat(portal): tab "Mi historial" del paciente con consultas + mediciones + planes + reportes (sin notas internas)`.

---

## BLOQUE 7 — Sidebar colapsable (bonus de Claude Design)

**Spec visual obligatoria**: `docs/reference/screens/workflow-consulta-v2/7-sidebar-colapsable.html`.

Esta es una mejora del sidebar dashboard que Claude Design incluyó como bonus.

### 7.1 Toggle de colapso

En `apps/web/components/dashboard/sidebar-nav.tsx`:
- Botón de colapso/expansión en la parte superior del sidebar (o en el footer del avatar).
- Estado persistido en localStorage: `kcaelum:sidebar-collapsed = true/false`.
- En estado colapsado:
  - Solo iconos visibles, sin labels.
  - Width 64 px (vs 240 px expandido).
  - Tooltips al hover de cada icono.
  - Si hay `<ActiveConsultationBadge />`, solo muestra el círculo sin nombre.

### 7.2 Responsive automático

En mobile (< 768 px), el sidebar siempre arranca colapsado. El usuario puede expandirlo con un overlay temporal.

Commit: `feat(dashboard): sidebar colapsable con persistencia + responsive`.

---

## BLOQUE 8 — Quick action "copiar anamnesis anterior"

Ya incluido en Bloque 3.4 pero asegurar que esté funcional:
- Botón "Copiar anamnesis de consulta anterior" en seguimiento.
- Modal de preview con los campos a copiar.
- Confirmar → carga los valores en el form actual.

Commit: ya cubierto por Bloque 3.

---

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde.

## Reporte final

Crea `docs/reports/workflow-consulta-v2.md` con:
- Tabla de los 7 bloques + commits.
- Migraciones nuevas (0051 + 0052).
- Pendientes documentados como "🟡".

Commit final: `docs: reporte workflow consulta v2`.

=== FIN ===

---

## 📋 Después de que CC termine

1. **Aplicar migraciones**:
   - `supabase/migrations/0051_consultation_first_anamnesis.sql`
   - `supabase/migrations/0052_anamnesis_templates.sql`
2. Push + esperar deploy Vercel.
3. Smoke test:
   - Iniciar consulta de un paciente con consultas previas → verificar que aparece como "Seguimiento".
   - Iniciar consulta de un paciente NUEVO → verificar "Primera consulta".
   - Verificar timer flotante visible al navegar a otra pantalla.
   - Probar atajos Cmd+/ y Cmd+Shift+T en notas.
   - Generar alerta (poner adherencia <40% en BD) y verificar que aparece el banner.
   - En portal del paciente → ir a "Mi historial" → verificar que NO se ven notas internas.

## ⏱️ Estimado

3.5-4 horas autónomas. Incluye 2 migraciones nuevas + 7 commits.
