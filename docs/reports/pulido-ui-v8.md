# Pulido visual UI v8

Lote de pulido visual (sin cambios de lógica, queries ni server actions).
Castellano neutro. Sistema v8 (cream `#F5EFE4` + verde botánico `#1F4E3D`).
No se tocó ningún archivo del Importer Almendra v2.

## Paso 0 — Tokens + ámbar único

- `globals.css`: nuevos tokens `--warn` / `--warn-tint` / `--warn-ink` (en `:root`
  y `.dark`) + escala de radios `--radius-card` (16) · `--radius-panel` (12) ·
  `--radius-control` (8).
- `tailwind.config.ts`: alias de color `warn` (DEFAULT/tint/ink) y `borderRadius`
  `card`/`panel`/`control`.
- **Barrido de ámbares**: reemplazados todos los `#A6772A` y `#D4B872`/`rgba(212,184,114,*)`
  por el token (`var(--warn*)` en valores inline/SVG; clases `bg-warn`/`text-warn`/
  `border-warn`/`bg-warn-tint`/`text-warn-ink`). Archivos: alerts, toast, badge,
  active-consultation-badge, actividad-reciente, necesitan-atencion, plan-builder,
  patient-profile-card, finances-kpis, macros-donut (ui y plans), imc-bar,
  plan-clinical-alerts, macros-target-comparison, appointments-calendar,
  adherence (page + summary), finances/page, patients/page, plans/[planId],
  manage-tags-modal, password-field.
- **Criterio cumplido**: `grep -E '#A6772A|#D4B872'` fuera del token = **0**.
  (Quedan, a propósito: el badge "Nueva" `#F5E8C8` — tono pálido distinto a
  "Revisar"; los hex literales del picker de tags y del medidor de contraseña,
  por seguridad al persistir; y los archivos del Importer v2, intactos.)

## Paso 1 — Sidebar fijo + pegado a la izquierda (`(dashboard)/layout.tsx`)

- El shell ya no centra todo en `max-w-7xl`: el `max-width` se aplica solo a
  `<main>`. El `<aside>` queda pegado al borde izquierdo del viewport.
- `<aside>` ahora es `sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto`; solo
  scrollea `<main>`.
- Para que `top-16` tenga sentido sin dejar hueco, el **header** pasa a
  `sticky top-0 z-40` (shell con header + sidebar fijos).

## Paso 2 — Consulta (`consultation-workspace.tsx`)

1. `<aside>` de contexto+notas: `lg:sticky lg:top-[136px] … lg:overflow-y-auto`
   (queda fijo bajo el header global + la topbar de la consulta).
2. Notas colapsables con estado recordado: `notes-panel.tsx` persiste
   `kc-notes-collapsed` en `localStorage` (default abierto).
3. Ensanchado: `max-w-6xl` → `max-w-[1240px]` en topbar y grid.
4. Menos boxy: las `SideCard` del aside pierden el borde y usan `bg-surface-soft`
   con divisor interno bajo el título.
5. Stepper con línea conectora: track gris de fondo + tramo `--accent` según
   progreso (paso activo / último completado). Oculto en móvil (las pills envuelven).
6. "Finalizar consulta" pide confirmación con `useConfirm()` (menciona los pasos
   sin completar si los hay).
7. `text-red-600` → `text-destructive` (paypalError).
8. Cronómetro unificado: nuevo hook `lib/consultation/use-elapsed.ts`
   (`useElapsed` + `formatElapsed` + `consultationLevel`), usado por el workspace
   y por `active-consultation-badge` (antes duplicaban tick + fmtTime + niveles).
9. Reloj en móvil: la topbar muestra el tiempo compacto en `< sm` (antes
   `hidden sm:flex`).
- Topbar de la consulta anidada bajo el header global (`sticky top-16`).

## Paso 3 — Hover (2 niveles)

- Lift (`kc-card-lift`) en cards/filas grandes clicables: filas de `agenda-hoy`,
  items de `necesitan-atencion`, KPIs de `cockpit-kpis` (ya lo tenían).
- `actividad-reciente`: se mantiene hover de fondo (es una tabla; el lift con
  `translateY` rompería la alineación de columnas y el `border-b`). Decisión
  documentada.

## Paso 4 — Dashboard

1. `actividad-reciente`: nombres de paciente `text-2xl` → `text-lg`.
2. `cockpit-kpis`: Pacientes e Ingresos ahora muestran un `DeltaIndicator` con
   flecha ↑/↓ (verde sube / rojo baja); Adherencia conserva su sparkline.

## Paso 5 — Plan Builder

1. Ámbar → `--warn` (Paso 0).
3. Número "Objetivo del día" (46px Big Shoulders) pasa a tinta (`text-ink`); el
   verde queda reservado para las barras de progreso.

## Verificación

- `pnpm typecheck` — **OK** (5 proyectos).
- `pnpm lint` — **0 errores** (solo warnings pre-existentes ajenos).
- `pnpm --filter web build` — **compila** todas las rutas.
- Pruebas manuales en navegador: **no ejecutadas** en este entorno (requieren
  sesión). Checklist en el "Criterio de hecho" del prompt.

## Segunda pasada — pendientes completados

- **Paso 2.7b** — `consultations/[id]/page.tsx` ahora trackea `pricingConfigured`;
  si el profesional no configuró tarifas, `suggestedAmount = null` (campo de monto
  vacío) y el workspace muestra el hint "Configura tus tarifas en Ajustes…".
- **Paso 2.2 / 5.2** — filas del plan-builder menos densas: `py-2.5`→`py-3.5`,
  `gap-y-2`→`gap-y-2.5`, controles `h-8`→`h-9`.
- **Paso 3** — realce sin lift en los tabs segmentados de notas (inactivos ahora
  `hover:bg-surface/60`). El resto de chips/pills/botones ya tenía hover.
- **Paso 6 — SectionHeader**: nuevo `components/ui/section-header.tsx` (eyebrow +
  título + regla), aplicado al `StepCard` de la consulta. El plan-builder usa un
  título editable + eyebrows de panel (no un header de sección clásico), así que
  no se force-fiteó ahí.
- **Paso 6 — avatar**: unificado a **squircle**. Topbar (`layout.tsx`),
  `best-patients-month` e `image-uploader` (foto) pasan de `rounded-full` a
  `rounded-xl`; la ficha ya era `rounded-[22px]`.
- **Paso 6 — radii**: superficies grandes a `rounded-card` (cockpit-kpis,
  finances-kpis, secciones de agenda/necesitan/actividad); cards internas a
  `rounded-panel` (filas de agenda/necesitan/best-patients, banner de alerts
  `rounded-[10px]`→`rounded-panel`). Quedan radios de controles/pills sin tocar
  (ya consistentes en `rounded-lg`/`rounded-full`).

### Nota de verificación visual

`typecheck` + `lint` (0 errores) + `build` en verde. El ajuste fino visual
(offsets sticky exactos, look del squircle, densidad en móvil) conviene revisarlo
con `pnpm dev`, ya que no puedo levantar la app con tu sesión de Supabase.
