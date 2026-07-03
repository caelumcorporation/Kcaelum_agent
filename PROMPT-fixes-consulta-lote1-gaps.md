# Prompt para Claude Code — Fixes de los 3 gaps del Lote 1 (cronómetro + wizard plan + modo deportista)

> **Cómo usar:** abre Claude Code en un **worktree nuevo** (NO en el repo
> principal, donde el Importer v2 está corriendo):
>
> ```bash
> cd /c/Users/bruno/plataforma-nutri
> git fetch origin
> git worktree add ../plataforma-nutri-fixes-consulta main
> cd ../plataforma-nutri-fixes-consulta
> claude --dangerously-skip-permissions
> ```
>
> Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
>
> Estimado: ~1.5h CC. SIN migraciones nuevas.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano peruano neutro, sin voseo**. Sigue siempre `CLAUDE.md`.

## ⚠️ Restricción de paralelismo

Otra instancia de Claude Code está trabajando el **Importer Almendra v2** en otro worktree. **No toques** estos archivos (todos del Importer v2):
- `apps/web/app/(dashboard)/dashboard/patients/[id]/import-from-almendra/**`
- `apps/web/components/dashboard/patients/import-from-almendra-full-button.tsx`
- `apps/web/lib/import/almendra/**`

Al commitear, agrega solo archivos de esta tarea con rutas específicas. NO uses `git add .` ni `git add -A`.

## Contexto

Durante un audit visual del Lote 1 que ya está en producción, se identificaron **3 gaps** que afectan el uso diario del nutri. Son fixes acotados (no rediseños):

1. **Cronómetro flotante con controles ocultos**: el badge `ActiveConsultationBadge` tiene las acciones Pausar / Finalizar / Ir a consulta, pero **solo accesibles por click derecho** (`onContextMenu`). UX terrible, nadie lo descubre. Hay que hacer que el click normal abra el menú con opciones visibles.

2. **Wizard de consulta · paso 3 Plan**: al hacer click en "Crear plan" salta **directo a `/plans/new` (generador con IA)**, sin ofrecer las 5 modalidades disponibles. El componente `<ArmarPlanMenu />` que sí ofrece las modalidades ya existe y se usa en la ficha del paciente — hay que reusarlo en el wizard.

3. **Modo "Plan deportivo" ausente**: el dropdown `<ArmarPlanMenu />` tiene 5 opciones (Intercambios / Equivalencias / Estricto / Menú semanal / IA), pero **falta la 6ta opción "Plan deportivo"** que pre-cargue los 10 sub-protocolos del Bloque 24. La infra existe en `apps/web/lib/plans/athlete-defaults.ts` (función `getAthleteDefaults`) y `apps/web/components/dashboard/athlete/athlete-modules-panel.tsx`.

## Qué construir

### Fix 1 — Cronómetro flotante con controles visibles

**Archivo a modificar:** `apps/web/components/dashboard/active-consultation-badge.tsx`

Comportamiento actual:
- Click izquierdo en el badge → navega a la consulta
- Click derecho → abre menú con Ir a consulta / Pausar / Finalizar

Comportamiento deseado:
- **Click izquierdo** en el badge → abre **popover** debajo (o al lado, según `collapsed`) con las 3 opciones:
  1. **Ir a la consulta** (primary, primera, con icono ChevronRight)
  2. **Pausar consulta** (con icono Pause)
  3. **Finalizar** (con icono Square, color destructive)
- Click fuera del popover o ESC → cierra
- **Quitar el `onContextMenu`** (o dejarlo como atajo redundante, igual abre lo mismo). Simplificá el código.
- Mantener: el tooltip al hover con "Consulta con [paciente] — N min", los 3 niveles de color por duración (verde/ámbar/rojo), la animación `ring`, el tick por `requestAnimationFrame`.

Notas:
- El cronómetro mismo (el círculo con el tiempo) sigue siendo visible siempre, no se oculta al abrir el popover.
- Si el usuario hace click en "Ir a la consulta" desde el popover, navega como antes.
- El header del popover sigue mostrando el nombre del paciente + "en curso · MM:SS" como ahora.

### Fix 2 — Wizard de consulta paso 3 usa `<ArmarPlanMenu />`

**Archivos a investigar y modificar:**
- `apps/web/components/dashboard/consultations/consultation-workspace.tsx` (probablemente acá está el paso 3)
- O el componente que renderiza el step Plan dentro del workspace

Comportamiento actual:
- Paso 3 muestra card "Plan vigente del paciente" con botón "Crear plan" que va a `/dashboard/patients/[id]/plans/new` (generador IA directo).

Comportamiento deseado:
- Reemplazar el botón "Crear plan" por el componente `<ArmarPlanMenu patientId={patientId} patientIsAthlete={patient.is_athlete} />` (importalo desde `apps/web/components/dashboard/patients/armar-plan-menu.tsx`).
- El menú abre las 5 (después de Fix 3, las 6) modalidades en dropdown, igual que en la ficha del paciente.
- Si ya hay un plan vigente, mostralo como hoy ("El paciente tiene plan activo: [link al plan]"), y poné el `<ArmarPlanMenu />` debajo con el label "Crear nuevo plan" para reemplazo.

Si la página del wizard recibe el paciente con `is_athlete` cargado, pásalo al componente. Si no, agrega `select("..., is_athlete")` al query existente.

### Fix 3 — Agregar 6ta opción "Plan deportivo" al `<ArmarPlanMenu />`

**Archivo a modificar:** `apps/web/components/dashboard/patients/armar-plan-menu.tsx`

Agregá una 6ta opción al final del menú (después de "Generar con IA"):

```tsx
{
  key: "athlete",
  title: "Plan deportivo",
  desc: "Sub-protocolos por deporte (carbs, hidratación, suplementos)",
  icon: Dumbbell, // de lucide-react
  href: `/dashboard/patients/${patientId}/plans/new?mode=athlete`,
}
```

Comportamiento:
- Si `patient.is_athlete === true` → opción habilitada normal, navega a `/plans/new?mode=athlete`.
- Si `patient.is_athlete === false` → opción visible pero **disabled / atenuada** con tooltip "Marca a este paciente como deportista en su ficha clínica para desbloquear el plan deportivo".
- Estilo visual: igual que las otras opciones, con icono Dumbbell.

**Soporte del query param `?mode=athlete` en la página de crear plan:**

Archivo: `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx`

- Leé `searchParams.mode`. Si vale `"athlete"` Y `patient.is_athlete === true`:
  - Carga `getAthleteDefaults(patient.athlete_profile)` (función ya existente).
  - Pre-rellena el plan con: `mode: "athlete"` + sub-protocolos por defecto del deporte del paciente.
  - Muestra el banner: "Plan deportivo pre-cargado para [deporte]. Ajusta los sub-protocolos abajo."
- Si `mode=athlete` pero `is_athlete=false` → muestra mensaje "Este paciente no está marcado como deportista" + CTA "Marcar como deportista" que lo lleva a la ficha clínica.

No hace falta modificar el editor del plan ni los sub-protocolos — solo pre-cargar valores iniciales.

## Cosas que NO debes hacer

- NO toques los archivos del Importer v2 (lista arriba).
- NO uses `git add .` ni `git add -A`.
- NO envuelvas `redirect()` de `next/navigation` en try/catch.
- NO escribas migraciones nuevas (no son necesarias).
- NO cambies la lógica de cálculo del cronómetro (los 3 niveles, animation, ring) — solo el menú.
- NO modifiques los sub-protocolos deportistas existentes (`athlete-modules-panel.tsx`, etc.) — solo pre-cargar valores.
- NO toques `consultation-workspace.tsx` más allá del paso 3 (estado del wizard, lógica de pasos, etc.).
- NO uses `<img>`, usa `next/image`.

## Verificación (antes de decir que terminaste)

1. `pnpm typecheck` pasa sin errores en todo el monorepo.
2. `pnpm lint` sin errores nuevos.
3. `pnpm --filter web build` compila.
4. **Pruebas manuales** levantando `pnpm dev`:
   - **Cronómetro**: iniciá una consulta. Click izquierdo en el badge → debe abrirse popover con 3 opciones. Click "Pausar" → funciona. Iniciá otra consulta, click izquierdo, click "Finalizar" → funciona. Iniciá otra, click izquierdo, click "Ir a consulta" → navega. ESC y click fuera cierran el popover.
   - **Wizard de consulta paso 3**: andá al paso 3 de un wizard activo. Click en el botón de armar plan → debe abrir el dropdown con 6 modalidades. Elegí "Por intercambios" → navega a la URL correspondiente. Volvé al wizard, elegí "Generar con IA" → navega a `/plans/new`.
   - **Modo deportivo**:
     - Con paciente NO deportista: opción "Plan deportivo" se ve disabled con tooltip.
     - Marcá al paciente como deportista (ficha clínica → Marcar como deportista → completá deporte).
     - Volvé al menú "Armar plan" → "Plan deportivo" ahora habilitado.
     - Click → navega a `/plans/new?mode=athlete` y se ve el banner + sub-protocolos pre-cargados según el deporte.
5. Muéstrame el diff de los archivos tocados.

## Reporte

Crea `docs/reports/fixes-consulta-lote1-gaps.md` con:
- Lista de archivos tocados.
- Para cada Fix: descripción del cambio, comportamiento antes vs después, archivos modificados, snippet del cambio clave.
- Cualquier decisión técnica relevante (ej. si el popover usa Radix Popover, custom div, etc.).
- Pruebas manuales realizadas.

Commit final: `fix(consulta): 3 gaps del Lote 1 (cronometro con controles visibles + wizard plan usa ArmarPlanMenu + modo deportivo en selector)`.

=== FIN ===
