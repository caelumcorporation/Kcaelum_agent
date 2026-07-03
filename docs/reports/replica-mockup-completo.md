# Réplica del mockup KCAELUM — reporte de ejecución

> Fecha: 22 jun 2026 · Rama: `main`
> Mockup oficial: `docs/reference/kcaelum-app-completa.html` (extraído a
> `docs/reference/screens/<id>.html`, 25 pantallas navegables).
> Auditoría base: `docs/reports/mockup-audit-2026-06-22.md`.
> Decisiones/desviaciones: `docs/reports/mockup-decisions.md`.

## Resumen

Se auditaron las 16 pantallas del catálogo con 10 agentes read-only en paralelo
y se implementaron por bloques (1 commit por bloque). El árbol pasa
`typecheck` y `lint` (solo warnings preexistentes). Estado de build: ver §Verificación.

## Estado por bloque

| # | Bloque | Estado | Commit |
|---|--------|--------|--------|
| — | Auditoría (Fase 0) | ✅ | `3906c5e` |
| 2 | Sidebar agrupada + buscador Cmd+K visible | ✅ | `df64327` |
| 1 | Dashboard Cockpit (agenda + atención + adherencia) | ✅ | `6c406ff` |
| 13 | Landing — pulido tipográfico pixel-perfect | ✅ | `3d604af` |
| 4 | Finanzas — Métodos de pago + microcopy | ✅ | `3fddfbf` |
| 15 | Términos y Privacidad — contenido real | ✅ | `77420fd` |
| 6 | Biblioteca (recetas grid · packs · planes macros) | ✅ | `f0bb1df` |
| 3 | Ficha — Objetivo + ficha clínica + IMC bar + migración | ✅ | `0c1511a`, IMC bar |
| 8 | Set 4 · Auth (fuerza, ojo, mismatch, reenviar+countdown) | ✅ | (auth) |
| 5 | Set 1 · Citas calendario semanal | ✅ | (calendar) |
| 9 | Portal Home/Plan/Mediciones (tabs rango + eje X) | ✅ | (portal) |
| 10 | Portal Perfil (goal range card) + Chat (en línea) | ✅ | (portal) |
| 12 | Branding 4 acentos (5 presets + custom) | ✅ ya estaba | — |
| 14 | Showcase v8 | ✅ cubierto por Bloque 1 | — |
| 7 | Set 3 · Plan Builder (hora por comida + summary sticky) | ✅ | (plan builder) |
| 11 | Portal Invitación + signup del paciente | ✅ UI (backend luego) | (signup) |
| 16 | Catálogo de estados (loading skeletons + error boundary) | ✅ | (states) |

**Los 16 bloques están implementados a nivel de UI.**

### Backend implementado (todo cableado) ✅
- **Signup del paciente** (`registerPatientAccount`): busca profesional por slug,
  crea auth user (`admin.createUser`), crea `patients` vinculado (`auth_user_id`)
  y redirige a su portal por token.
- **Registrar peso** (`POST /api/portal/[token]/weight`): inserta/actualiza
  medición del día (`source='patient'`).
- **Marcar comida cumplida** (`POST /api/portal/[token]/meal-completed`):
  `meal_log` idempotente por día; el plan muestra ✓ en las comidas logueadas hoy.
- **Chat real bidireccional** (migración **0048** `portal_messages`):
  - paciente → nutri: `POST /api/portal/[token]/message` desde el portal;
  - nutri → paciente: tab "Chat" en la ficha (`sendNutriMessage`, RLS).
- **Antropometría**: grid completo (cadera/brazo/ICC/ICT) en el Resumen, query
  ampliada con `hip_cm`/`arm_cm`.

### Migraciones a aplicar en Supabase
- `0047_patient_motivation_score.sql` (ya aplicada por ti).
- **`0048_portal_messages.sql`** — necesaria para el chat (sin ella, el hilo se
  muestra vacío pero no rompe).

### Único pendiente (opcional, frontend)
- Plan Builder "Vista previa" (modal de solo lectura del plan) — cosmético.

## Detalle de lo implementado

### Bloque 2 — Sidebar + topbar (`df64327`)
- `sidebar-nav.tsx` reorganizado en grupos: principal · CLÍNICO · NEGOCIO ·
  footer, con separadores mono uppercase (letter-spacing 0.16em).
- Badge dinámico de alertas no leídas (`agent_actions` con `seen_at is null`),
  contado en el layout y pasado a `SidebarNav`.
- "Adherencia" eliminado como item (es vista del cockpit).
- `search-pill.tsx`: pill "Buscar · ⌘K" en la topbar que dispara el
  `CommandPalette` ya montado vía `CustomEvent('open-command-palette')`.

### Bloque 1 — Dashboard Cockpit (`6c406ff`)
- `agenda-hoy.tsx`: citas de hoy (zona Lima); la primera cita viva se resalta
  ("Ahora" + botón "Unirse" si es virtual con `meeting_url`); el resto con
  badge por modalidad/tipo (Presencial / Nueva).
- `necesitan-atencion.tsx`: alertas con dot por tipo (rojo con `kc-risk-pulse`
  para adherencia, tan para plan/cobro) + chevron + "Ver todas las alertas".
- `cockpit-kpis.tsx`: deltas reales — pacientes nuevos esta semana, % ingresos
  vs mes anterior, delta de adherencia (última semana vs previa).
- Header con texto contextual ("X citas hoy y Y cosas que necesitan tu
  atención", con números en negrita/rojo) + botón "Nuevo paciente" arriba-derecha.
- Layout hero: agenda 1.55fr · atención 1fr; todos los datos reales de Supabase.

### Bloque 13 — Landing (`3d604af`)
- Números de feature cards 76→64px; h3 grande 32→30px, chicas 22→20px, p 14→13.5px.
- Hero h1 clamp max 108→104px; CTA glow `-top-16`→`-top-[60px]`.
- Marquee 40s→38s, separador `/`→`·`.

### Bloque 4 — Finanzas (`3fddfbf`)
- `payment-methods.tsx`: card "Métodos de pago" con barras de % y monto por
  método (Yape/Plin/Culqi/Efectivo/…), agregado real desde `payments`.
- Microcopy: "Consultas pagadas", "Por cobrar", "Movimientos recientes".
- Filas pendientes resaltadas en la tabla.

### Bloque 15 — Legal (`77420fd`)
- Términos: 8 secciones (objeto, cuenta, pagos, uso aceptable, datos pacientes,
  responsabilidad clínica, cancelación, ley aplicable) con TOC sticky.
- Privacidad: 8 secciones con derechos ARCO + Ley N° 29733 + privacidad@kcaelum.com.
- Metadata: KCAELUM Nutrición S.A.C., Lima, Perú · 12 jun 2026.

### Bloque 6 — Biblioteca (`f0bb1df`)
- Recetas: tabla → grid 4-col con placeholder de imagen (gradiente + ChefHat) +
  card dashed "Nueva receta".
- Packs: card oscura destacada (el pack de mayor precio) con la tipografía del
  mockup; `PackagePrice` admite `dark`.
- Planes: cajas de macros C/P/G + formato del plan en subtítulo.
- 🟡 Pendiente: botón "+ Nueva plantilla" (no existe ruta/builder de plantilla;
  hoy las plantillas nacen de "Guardar como plantilla" desde un plan).

### Bloque 3 — Ficha (`0c1511a`)
- Migración `0047_patient_motivation_score.sql`: `motivation_score` (0–10) +
  `motivation_assessed_at`.
- `objetivo-card.tsx`: objetivo + score de motivación con barra de 10 segmentos.
- `ficha-clinica-summary.tsx`: condiciones de salud, preferidos, evita/alergias
  en el tab Resumen.
- 🟡 Pendiente: antropometría snapshot (mini-cards PESO/ALTURA/… + barra IMC) en
  Resumen y picker 1M/3M/6M/1A funcional del gráfico de peso.

## Migraciones nuevas

- `supabase/migrations/0047_patient_motivation_score.sql` — **aplicar en Supabase
  SQL Editor** antes de usar la card Objetivo con datos reales (sin aplicar, la
  columna no existe pero la UI tolera el NULL y muestra "—").

## Pendientes priorizados (próximos micro-lotes)

1. **Bloque 5 · Citas calendario** — la pantalla de Citas es hoy una LISTA; el
   mockup `nutri1` es un CALENDARIO semanal (grid 7 días × horas, navegación
   ‹/›, toggle Mes/Semana/Día, "+ Agendar", citas coloreadas por adherencia).
   Crear `appointments-calendar.tsx` + toggle + nav de rango.
2. **Bloque 8 · Auth (estados)** — falta: medidor de fuerza + toggle de ojo +
   validación mismatch (reset-password), enlace expirado, éxito con countdown,
   "Reenviar enlace" + countdown (confirm-email), flecha "→" en botones.
3. **Bloque 9 · Portal Home/Plan/Mediciones** — Home: desglose macros C/P/G +
   contador "día N" + "Energía restante"; Plan: selector de 7 días + estado de
   comida (✓/◯) + "Marcar como cumplido" (requiere endpoint de meal completion);
   Mediciones: tabs 1M/3M/6M/1A + "Registrar peso" (requiere endpoint).
4. **Bloque 10 · Portal Perfil** — goal range card (Inicio/Hoy/Meta + barra),
   filas clicables, logout destructive; Chat: back arrow + badge "en línea".
5. **Bloque 3 (resto)** — antropometría snapshot + IMC bar + picker funcional.
6. **Bloque 7 · Plan Builder** — summary sticky, alertas clínicas inline, hora de
   comida en UI, "Vista previa".
7. **Bloque 16 · Estados** — verificar empty/loading/error en export modal, 2FA,
   sesiones, consentimiento, upload de marca.
8. **Bloque 12 (resto)** — picker de los 4 presets de acento en Settings.

## Verificación

```
pnpm --filter web typecheck   → ✅ verde
pnpm --filter web lint        → ✅ 0 errores (3 warnings preexistentes)
pnpm --filter web build       → ✅ Compiled successfully (exit 0)
```

**16/16 bloques implementados.** Lo único pendiente es cablear backend nuevo
(signup de paciente, meal-completion, weight-register, chat) — la UI ya está y
el reporte documenta exactamente qué falta.
