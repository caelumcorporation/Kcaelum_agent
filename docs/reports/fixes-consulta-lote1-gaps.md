# Fixes consulta — gaps del Lote 1

Tres fixes acotados (no rediseños) detectados en el audit visual del Lote 1 en
producción. Castellano neutro, sin voseo. No se tocó ningún archivo del Importer
Almendra v2 (worktree paralelo).

## Archivos tocados

| Archivo | Fix |
|---|---|
| `apps/web/components/dashboard/active-consultation-badge.tsx` | 1 |
| `apps/web/components/dashboard/consultations/consultation-workspace.tsx` | 2 |
| `apps/web/app/(dashboard)/dashboard/consultations/[id]/page.tsx` | 2 |
| `apps/web/components/dashboard/patients/armar-plan-menu.tsx` | 3 |
| `apps/web/components/dashboard/patients/patient-profile-card.tsx` | 3 (ficha) |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx` | 3 (ficha) |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx` | 3 (página) |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/actions.ts` | 3 (persistencia) |
| `docs/reports/fixes-consulta-lote1-gaps.md` | reporte |

---

## Fix 1 — Cronómetro flotante con controles visibles

**Antes:** el círculo del cronómetro navegaba a la consulta con click izquierdo;
las acciones (Ir / Pausar / Finalizar) solo aparecían con **click derecho**
(`onContextMenu`). Nadie las descubría.

**Después:** el click izquierdo en el cronómetro abre/cierra el popover con las
3 acciones. Se eliminó `onContextMenu` de los wrappers. El círculo con el tiempo
sigue siempre visible; solo aparece/desaparece el menú.

- **Ir a la consulta** (primary, primera, `ChevronRight`) → navega.
- **Pausar consulta** (`Pause`) → server action `pauseAction`.
- **Finalizar** (`Square`, color `destructive`) → server action `finalizeAction`.
- Click fuera o **ESC** cierran el popover (lógica `useEffect` ya existente).

**Sin cambios:** cálculo de los 3 niveles de color por duración
(verde/ámbar/rojo), animación `ring`, tick por `requestAnimationFrame`, tooltip
al hover (`Consulta con [paciente] — N min`), header del popover con nombre +
`en curso · MM:SS`. Solo se actualizó el segundo renglón del tooltip de
«click para volver» → «click para opciones» para reflejar el nuevo gesto.

Snippet clave:

```tsx
// El círculo ahora togglea el popover en vez de navegar
<div
  role="button"
  tabIndex={0}
  aria-haspopup="menu"
  aria-expanded={menuOpen}
  onClick={() => setMenuOpen((o) => !o)}
  onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setMenuOpen((o) => !o);
    }
  }}
  className="grid cursor-pointer place-items-center rounded-full border-2 bg-white"
>
```

**Decisión técnica:** se mantuvo el popover como `div` posicionado a mano (el
mismo que ya existía para el menú contextual), no se introdujo Radix Popover, para
no agregar dependencias y conservar el posicionamiento `collapsed`/expandido y la
animación existentes. Se añadió `role="button"` + `tabIndex` + `onKeyDown` al
círculo para accesibilidad de teclado (antes era un `div` con solo `onClick`).

---

## Fix 2 — Wizard de consulta paso 3 usa `<ArmarPlanMenu />`

**Antes:** el paso 3 mostraba un botón «Crear plan» / «Crear nuevo plan» que
saltaba directo a `/plans/new` (generador IA), sin ofrecer las modalidades.

**Después:** se reemplazó por `<ArmarPlanMenu patientId={patient.id}
patientIsAthlete={patientIsAthlete} />`, el mismo dropdown de la ficha. Abre las
6 modalidades (Intercambios / Equivalencias / Estricto / Menú semanal / IA / Plan
deportivo).

- **Sin plan activo:** se muestra el menú directamente.
- **Con plan activo:** se muestra el plan vigente (ahora con link al plan) +
  «Ajustar plan actual», y a su lado el `<ArmarPlanMenu />` con el texto «crear
  nuevo plan para reemplazo».

`patientIsAthlete` ya se calculaba en `consultations/[id]/page.tsx` (flag
`is_athlete`, mig 0071, tolerante); solo se propagó como prop a
`ConsultationWorkspace` y de ahí al menú. No se tocó el estado del wizard ni la
lógica de pasos.

Snippet clave:

```tsx
{activePlan ? (
  /* … plan vigente + "Ajustar plan actual" … */
  <ArmarPlanMenu patientId={patient.id} patientIsAthlete={patientIsAthlete} />
) : (
  <ArmarPlanMenu patientId={patient.id} patientIsAthlete={patientIsAthlete} />
)}
```

---

## Fix 3 — 6ta opción «Plan deportivo» en `<ArmarPlanMenu />`

### 3a. El selector

Se agregó la prop opcional `patientIsAthlete` y la 6ta opción al final del menú,
después de «Generar con IA», con icono `Dumbbell`:

```tsx
<MenuItem
  onClick={patientIsAthlete ? () => router.push(`${base}/new?mode=athlete`) : undefined}
  disabled={!patientIsAthlete}
  title={patientIsAthlete ? undefined :
    "Marca a este paciente como deportista en su ficha clínica para desbloquear el plan deportivo"}
  className={cn("flex-col items-start gap-0.5",
    !patientIsAthlete && "cursor-not-allowed opacity-50 hover:bg-transparent")}
>
  <span className="flex items-center gap-2 font-medium">
    <Dumbbell className="size-4" aria-hidden="true" /> Plan deportivo
  </span>
  <span className="pl-6 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
    Sub-protocolos por deporte (carbs, hidratación, suplementos)
  </span>
</MenuItem>
```

- `patientIsAthlete === true` → habilitada, navega a `/plans/new?mode=athlete`.
- `patientIsAthlete === false` → `disabled`, atenuada (`opacity-50`), con tooltip
  nativo (`title`).

Como `ArmarPlanMenu` también vive en la ficha (`patient-profile-card.tsx`), se le
agregó la prop `isAthlete` a `PatientProfileCard` y se propaga desde
`patients/[id]/page.tsx` (que ya calculaba `isAthlete`). Sin esto, la opción
quedaría siempre deshabilitada en la ficha.

### 3b. Soporte de `?mode=athlete` en `plans/new/page.tsx`

- Lee `searchParams.mode`. Si `=== "athlete"`, carga (tolerante) el flag
  `is_athlete` y el `athlete_profiles` más reciente (`sport`, `level`, `phase`).
- Si **es deportista**: computa `getAthleteDefaults(sport, level, phase)` y
  muestra el banner **«Plan deportivo pre-cargado para [deporte]. Ajusta los
  sub-protocolos abajo.»** + un resumen read-only de los defaults (Hidratación
  ml/kg, Proteína g/kg, Sueño objetivo). Los defaults viajan en el form como
  `<input hidden name="mode" value="athlete">` y
  `<input hidden name="athlete_modules" value={JSON.stringify(defaults)}>`.
- Si `mode=athlete` pero **no es deportista**: banner con «Este paciente no está
  marcado como deportista» + CTA «Marcar como deportista» →
  `/dashboard/patients/[id]?tab=ficha`. El form normal sigue disponible.

### 3c. Persistencia (`plans/actions.ts`)

`generateAndSavePlan` ahora lee `mode` + `athlete_modules` del form y, si vienen,
mergea `mode: "athlete"` y las columnas jsonb de los sub-protocolos (whitelist de
las 10 columnas de mig 0024/0025) en el `insert` de `meal_plans`. Así el plan
generado nace como deportista con los defaults; el nutri los afina luego en el
**editor del plan** (`/plans/[planId]/edit`, sección «Plan deportista»), que ya
soporta los 10 sub-protocolos.

**Decisión técnica (importante):** el prompt pedía «pre-cargar valores iniciales»
sin modificar el editor ni los sub-protocolos. La página `/plans/new` es el
**generador IA**, no tiene el panel editable de sub-protocolos (ese vive en
`PlanEditor`). Para no reimplementar el editor en la página de creación, el
enfoque fue:

1. mostrar los defaults **pre-cargados en read-only** bajo el banner, y
2. **persistirlos** en el plan vía un cambio aditivo y mínimo en
   `generateAndSavePlan` (lee 2 inputs hidden → mergea columnas jsonb).

El ajuste fino de los sub-protocolos se hace en el editor existente, que es su
hogar natural. No se modificó `athlete-modules-panel.tsx` ni los forms de
sub-protocolos. `getAthleteDefaults` solo rellena 3 módulos (hidratación,
proteína, recuperación); los otros 7 quedan `null` para que el nutri los active a
mano, igual que en el editor.

---

## Verificación

Gates automáticos (ejecutados, todos en verde):

- `pnpm typecheck` — **OK** en todo el monorepo (5 proyectos).
- `pnpm lint` — **0 errores** (solo warnings pre-existentes en archivos ajenos:
  notes-panel, plan-builder, security-panel, onboarding-form).
- `pnpm --filter web build` — **compila** (todas las rutas, incl.
  `/plans/new` y `/dashboard/consultations/[id]`).

Pruebas manuales en navegador (`pnpm dev`): **no ejecutadas en este entorno**
(requieren sesión Supabase con consulta activa y datos de paciente). Checklist
para QA manual:

- [ ] Cronómetro: iniciar consulta → click izquierdo en el badge abre popover con
      3 opciones; «Pausar», «Finalizar» e «Ir a consulta» funcionan; ESC y click
      fuera cierran.
- [ ] Wizard paso 3: el botón de armar plan abre el dropdown con 6 modalidades;
      «Por intercambios» y «Generar con IA» navegan a sus URLs.
- [ ] Deportivo: con paciente NO deportista «Plan deportivo» se ve disabled con
      tooltip; tras marcarlo como deportista queda habilitado y navega a
      `/plans/new?mode=athlete` mostrando banner + sub-protocolos pre-cargados.

## Notas de paralelismo

No se modificó ningún archivo del Importer Almendra v2. El commit usa rutas
específicas (sin `git add .` / `-A`).
