# Prompt para Claude Code — Lote 6 Pulido UX final (modo paralelo a Lote 1 e Importer)

> **Cómo usar:** abre Claude Code en un **worktree nuevo** (NO en el repo
> principal, donde hay otra instancia trabajando el Lote 1, y otra el Importer):
>
> ```bash
> cd /c/Users/bruno/plataforma-nutri
> git fetch origin
> git worktree add ../plataforma-nutri-lote6 main
> cd ../plataforma-nutri-lote6
> claude --dangerously-skip-permissions
> ```
>
> Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
>
> Estimado: ~3h CC.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Usa "tú": haz, tienes, anda, dime, fíjate, configura, agrega.

Sigue siempre `CLAUDE.md` y `/docs/`. Lee primero `docs/design-system.md` para los tokens v8.

## ⚠️ Restricción de paralelismo (CRÍTICO — LEE PRIMERO)

Otras 2 instancias de Claude Code están trabajando en worktrees distintos sobre este mismo repo. **Bajo ninguna circunstancia toques los siguientes archivos** (causaría conflictos imposibles al mergear):

**Archivos del Lote 1 (consulta + plan + deportistas, NO TOCAR):**
- `apps/web/components/dashboard/consultations/**` (todo el directorio)
- `apps/web/components/dashboard/athlete/**` (todo el directorio)
- `apps/web/components/dashboard/plan-editor.tsx`
- `apps/web/components/dashboard/plan-builder.tsx`
- `apps/web/components/dashboard/plan-clinical-alerts.tsx`
- `apps/web/components/dashboard/plan-create-modal.tsx`
- `apps/web/components/dashboard/plan-indications.tsx`
- `apps/web/components/dashboard/patients/antropometria-snapshot.tsx`
- `apps/web/components/dashboard/patients/notes-timeline.tsx`
- `apps/web/components/dashboard/patients/patient-snapshot.tsx`
- `apps/web/components/dashboard/patients/patient-profile-card.tsx`
- `apps/web/components/dashboard/patients/patient-tabs.tsx`
- `apps/web/components/dashboard/patients/ficha-clinica-summary.tsx`
- `apps/web/components/dashboard/patients/objetivo-card.tsx`
- `apps/web/components/dashboard/patients/reportes-panel.tsx`
- `apps/web/components/dashboard/patients/armar-plan-menu.tsx`
- `apps/web/components/dashboard/patients/manage-tags-modal.tsx`
- `apps/web/components/dashboard/patients/onboarding-responses-modal.tsx`
- `apps/web/app/(dashboard)/dashboard/consultations/**`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/**`
- `apps/web/lib/anthropometry/**`
- `apps/web/lib/plans/**`
- `apps/web/lib/consultations/**`

**Archivos del Importer (NO TOCAR):**
- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/**`
- `apps/web/components/dashboard/patients/import-from-almendra-button.tsx`
- `apps/web/lib/import/almendra-measurements.ts`

**Si un bloque de este lote te lleva a tocar uno de esos archivos**: SALTA ese caso específico, anótalo en el reporte como "diferido al merge del Lote 1/Importer" y continúa con el resto. NO bloquees el lote completo por eso.

Al commitear, agrega solo archivos de esta tarea con rutas específicas. NO uses `git add .` ni `git add -A` bajo ninguna circunstancia.

## Misión

Pulir UX de la app con detalles que no son features nuevas pero suben muchísimo la percepción de calidad. NO toca lógica de negocio, solo capa visual e interacción. NO toca archivos del Lote 1 ni del Importer (lista arriba).

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio (estás en worktree fresco desde main, así debería estar).

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto.
3. NO romper lógica existente, solo capa visual.
4. NO usar emojis en UI excepto donde ya estén (alertas, confetti).
5. Reuso de componentes existentes.
6. NO `git add .` ni `git add -A`. Solo `git add <archivos específicos>`.
7. Respeta la lista de archivos prohibidos arriba.

## Bloque 1 — Tooltips en iconos sin texto

### 1.1 Componente `<Tooltip />`

Si no existe en `apps/web/components/ui/tooltip.tsx`, créalo basado en Radix UI Tooltip (o headless custom):
- Aparece al hover (delay 500ms).
- Position: arriba del trigger por default, fallback abajo.
- Estilo: bg ink, color cream, font-mono 11px, padding 6px 10px, rounded 6px.

### 1.2 Aplicar en TODOS los iconos sin label

Buscar con grep:
```bash
grep -rn "<Icon\|<.*lucide-react" apps/web/components --include="*.tsx" | grep -v "Tooltip"
```

Para cada uno sin texto adyacente, envolver:
```tsx
<Tooltip content="Editar paciente">
  <button><Pencil /></button>
</Tooltip>
```

Casos típicos (que NO estén en la lista prohibida):
- Iconos en sidebar nav (settings, notifications).
- Iconos en lista de pacientes (whatsapp inline, mail inline, copiar contacto).
- Iconos en finanzas (export, registrar pago).
- Iconos en settings (desconectar, regenerar, etc.).
- Iconos en alimentos, recetas, packs, plantillas (editar, duplicar, archivar).
- Iconos en agenda/citas.

**Saltar** iconos que estén en archivos prohibidos (consultations, athlete, plan-editor, patient-profile, etc.). Anota cuáles se saltaron.

Commit: `feat(ui): tooltips en iconos sin label (excluye archivos del Lote 1)`.

## Bloque 2 — Loading skeletons consistentes

### 2.1 Componente `<Skeleton />`

`apps/web/components/ui/skeleton.tsx`:
- Div con bg `--border-strong` (color sutil del sistema v8).
- Animation: shimmer suave (pulse + gradient mask).
- Props: `width`, `height`, `className`.

### 2.2 Eliminar spinners genéricos (donde NO esté prohibido)

Buscar:
```bash
grep -rn "Spinner\|<Loader\|animate-spin" apps/web/components apps/web/app --include="*.tsx"
```

Reemplazar por skeletons contextuales **excepto** en los archivos prohibidos:
- Lista de pacientes loading → 5-8 rows de skeleton con altura de fila normal.
- Tabla de finanzas loading → header + 6 rows de skeleton.
- Lista de planes (`/dashboard/plans/page.tsx`, OK tocar) → skeleton.
- Lista de plantillas, alimentos, recetas, packs, citas → skeleton.
- Dashboard home widgets → skeletons.
- Inbox, adherencia → skeletons.

**Saltar**: plan-builder, plan-editor, consultation workspace, patient profile.

### 2.3 Suspense boundaries

Donde haya `loading.tsx` en Next 15 que NO esté en path prohibido, usar skeletons en vez de spinners.

Commit: `feat(ui): skeletons consistentes en listas y dashboard (excluye paths del Lote 1)`.

## Bloque 3 — Toast notifications sistema v8

### 3.1 Verificar componente existente

CC ya creó un sistema de toasts (commit `094a8a9 feat(states): sistema de toasts`). Verifica en `apps/web/components/ui/toast.tsx` que use los tokens v8:
- Variantes: success (verde accent), error (rojo suave), info (gris), warning (amarillo cream).
- Posición: top-right.
- Auto-dismiss en 4s (configurable).
- Click para cerrar manualmente.
- Stacking si hay múltiples.

Si falta alguna variante o estilo, agrégalo.

### 3.2 Reemplazar `alert()` y `console.log` de éxito por toasts

Buscar:
```bash
grep -rn "alert(\|console.log.*éxito\|console.log.*success" apps/web --include="*.tsx" --include="*.ts"
```

Reemplazar por `toast.success("Mensaje")` / `toast.error(...)` / etc. **Saltar** ocurrencias en archivos prohibidos.

### 3.3 Toasts contextuales en acciones críticas (donde NO esté prohibido)

- Settings → guardar perfil/branding → "Configuración guardada".
- Settings → conectar OAuth → "Cuenta vinculada con éxito".
- Settings → desconectar → "Cuenta desconectada".
- Crear paciente (form mínimo) → "Paciente creado · enviar cuestionario / agendar consulta".
- Importar pacientes → "X pacientes importados, Y duplicados saltados".
- Crear/editar alimento, receta, pack, plantilla → toasts contextuales.
- Registrar pago → "Pago de S/X registrado correctamente".
- Migración aplicada → "Listo · banner actualizado".
- Error de red genérico → "No pudimos conectar · reintentar" con CTA.

**Saltar**: toasts del flujo de consulta, plan builder, ficha del paciente (los hará el Lote 1 si los necesita).

Commit: `feat(ui): toasts contextuales en acciones críticas (excluye flujo del Lote 1)`.

## Bloque 4 — Empty states amigables en TODAS las listas (NO prohibidas)

### 4.1 Componente `<EmptyState />`

`apps/web/components/ui/empty-state.tsx`:
- Props: `icon`, `title`, `description`, `cta` (opcional).
- Layout vertical centrado con icono grande arriba.
- Estilo card cream con border sutil + padding generoso.

### 4.2 Aplicar en listas (donde NO esté prohibido)

| Lista | Empty state |
|---|---|
| Pacientes (`/dashboard/patients`) | "Aún no tienes pacientes. Crea el primero o importa desde otro sistema." [+ Nuevo paciente] [Importar] |
| Planes (`/dashboard/plans`) | "Aún no hay planes. Crea uno o usa una plantilla." [+ Nuevo plan] [Ver plantillas] |
| Plantillas (`/dashboard/templates`) | "Aún no tienes plantillas. Guarda cualquier plan como plantilla para reutilizar." |
| Alimentos (`/dashboard/foods`) | "Aún no agregaste alimentos propios. Usa el catálogo o agrega los tuyos." [+ Nuevo alimento] |
| Recetas (`/dashboard/recipes`) | "Crea tu primera receta para reutilizar en planes." [+ Nueva receta] |
| Packs (`/dashboard/packages`) | "Los packs te ayudan a empaquetar consultas + plan." [+ Nuevo pack] |
| Citas (`/dashboard/appointments`) | "No tienes citas próximas. Agenda una o espera reservas." [+ Agendar] |
| Finanzas (`/dashboard/finances`) | "Aún no registraste cobros. Los cobros de consultas aparecerán aquí." |
| Inbox (`/dashboard/inbox`) | "No hay alertas pendientes. Todo bajo control." (sin CTA, estado positivo) |
| Adherencia (`/dashboard/adherence`) | "Necesitas pacientes con plan activo para ver adherencia." [Ir a pacientes] |

**Saltar**: empty state de notas en ficha del paciente, empty state dentro del workspace de consulta (los hará el Lote 1).

Microcopy en castellano peruano neutro. Sin voseo.

Commit: `feat(ui): empty states amigables en listas con CTAs (excluye paths del Lote 1)`.

## Bloque 5 — Confirmaciones para acciones destructivas (no prohibidas)

### 5.1 Componente `<ConfirmDialog />`

`apps/web/components/ui/confirm-dialog.tsx` basado en Radix UI Dialog:
- Modal centrado con backdrop.
- Título grande + descripción + 2 botones (Cancelar / Confirmar).
- Variante `danger` para acciones destructivas (botón rojo).
- Variante `warning` para confirmaciones suaves.

### 5.2 Reemplazar `window.confirm` y `confirm()` nativos

Buscar:
```bash
grep -rn "window.confirm\|confirm(" apps/web --include="*.tsx" --include="*.ts"
```

Casos a reemplazar (donde NO esté prohibido):
- Archivar paciente desde la lista → "¿Archivar a [paciente]? Lo puedes restaurar después."
- Eliminar paciente permanentemente (desde lista) → DANGER "¿Eliminar permanentemente? Esta acción NO se puede deshacer."
- Eliminar cita → "¿Cancelar la cita con [paciente]? Le mandaremos un mensaje."
- Desconectar OAuth (Google/Zoom/PayPal) → "¿Desconectar [Provider]? La sincronización se detendrá."
- Eliminar mi cuenta (settings/security) → DANGER + escribir email para confirmar.
- Revocar API key → "¿Revocar esta clave? Las integraciones que la usen dejarán de funcionar."
- Eliminar plantilla / receta / alimento / pack → confirmaciones contextuales.

**Saltar**: confirmaciones del workspace de consulta, eliminar plan vigente, eliminar nota dentro de consulta.

Commit: `feat(ui): ConfirmDialog para acciones destructivas (excluye flujo del Lote 1)`.

## Bloque 6 — Atajos de teclado documentados (parciales)

### 6.1 Modal "Atajos de teclado" (?)

`apps/web/components/dashboard/keyboard-shortcuts-modal.tsx`:
- Trigger: tecla `?` (o `Shift + /`).
- Modal con tabla de atajos disponibles agrupados.

Atajos a implementar AHORA (los del flujo de consulta los hará el Lote 1):

```
NAVEGACIÓN
  ⌘K / Ctrl+K     Buscar globalmente
  G P              Ir a Pacientes
  G F              Ir a Finanzas
  G A              Ir a Agenda
  G N              Ir a Inicio
  G S              Ir a Settings

ACCIONES
  N P              Nuevo paciente
  N C              Nueva cita

NAVEGACIÓN INTERNA
  ↑↓               Mover entre items
  ⏎                Seleccionar
  Esc              Cerrar modal
```

Los atajos del flujo de consulta (`⌘/`, `⌘⇧T`, `⌘S`, `⌘⏎`) los menciona en el modal como "disponibles dentro de la consulta", pero NO los implementes ahora (los hace el Lote 1 cuando refactorice el workspace).

### 6.2 Implementar los atajos

Usar `react-hotkeys-hook` (instálalo si no está) o custom hook `useHotkey` en `apps/web/lib/hooks/use-hotkey.ts`.

Atajos GO TO (`G + letra`): secuencia tipo Gmail. Pulsar `G`, después la letra. Usar `useEffect` con listener global + buffer corto (timeout 800ms).

### 6.3 Indicador en sidebar / topbar

Pequeño icono "?" en el footer del sidebar (`apps/web/components/dashboard/sidebar-nav.tsx` — verificar si está en la lista de archivos prohibidos; si está, agrégalo en otro lado como un FAB pequeño abajo derecha o como item en el menu del avatar).

Commit: `feat(ui): atajos de teclado documentados + modal "?" (sin atajos de consulta — los hará Lote 1)`.

## Bloque 7 — Hover states y focus visibles pulidos

### 7.1 Revisar cards y rows interactivas (donde NO esté prohibido)

Aplicar consistentemente:
- Cards: `hover:shadow-md hover:-translate-y-0.5 transition-all` (ya hay `kc-card-lift` — usa esa clase).
- Rows de tabla: `hover:bg-bg-soft transition-colors`.
- Items de sidebar: `hover:bg-accent-glow transition-colors`.
- Botones secondary: `hover:border-fg transition-colors`.
- Links: `hover:underline transition-all`.

Saltar archivos de la lista prohibida.

### 7.2 Focus states accesibles

- `focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2` en todos los interactivos NO prohibidos.
- Mantener el ring del sistema v8 (verde botánico sutil).

Commit: `feat(ui): hover states + focus visible consistentes (excluye archivos del Lote 1)`.

## Cosas que NO debes hacer

- NO toques los archivos de la lista de paralelismo arriba (consultations, athlete, plan-editor, ficha del paciente, measurements/page, lib/anthropometry, lib/plans, lib/consultations, etc.).
- NO toques los archivos del Importer.
- NO uses `git add .` ni `git add -A`. Solo `git add <archivos específicos>`.
- NO envuelvas `redirect()` de `next/navigation` en try/catch.
- NO uses `<img>`, usa `next/image`.
- NO escribas migraciones (no son necesarias en este lote).
- NO instales librerías pesadas. Para tooltips/dialogs: prefiere Radix (ya hay piezas en `components/ui/`). Para hotkeys: `react-hotkeys-hook` (chico, OK).
- NO modifiques lógica de negocio. Solo capa visual e interacción.

## Verificación (antes de decir que terminaste)

1. `pnpm typecheck` pasa sin errores en todo el monorepo.
2. `pnpm lint` sin errores nuevos.
3. `pnpm --filter web build` compila.
4. Levanta `pnpm dev` y prueba manualmente:
   - Hover sobre iconos sin label en sidebar/lista de pacientes/finanzas → aparece tooltip a los 500ms.
   - Recarga lista de pacientes → ves skeletons, no spinner genérico.
   - Click "Archivar paciente" desde la lista → aparece ConfirmDialog v8, no `confirm()` nativo.
   - Lista de pacientes vacía (filtra por algo que no existe) → ves EmptyState.
   - Presiona `?` → abre el modal de atajos de teclado.
   - Presiona `G + P` desde dashboard → navega a `/dashboard/patients`.
   - Hover sobre cards → shadow + lift sutil.
   - Tab navigation visible con ring verde botánico.
5. Confirma que NINGÚN archivo prohibido fue tocado:
   ```bash
   git diff --name-only main..HEAD | grep -E "consultations/|athlete/|plan-(editor|builder|clinical|create-modal|indications)|antropometria-snapshot|notes-timeline|patient-snapshot|patient-profile-card|patient-tabs|ficha-clinica-summary|objetivo-card|reportes-panel|armar-plan-menu|manage-tags-modal|onboarding-responses-modal|measurements/page|plans/|lib/anthropometry|lib/plans|lib/consultations|import-from-almendra"
   ```
   Debe devolver vacío. Si devuelve algo, revierte esos cambios.
6. Muéstrame el diff de los archivos tocados.

## Reporte

Crea `docs/reports/lote6-pulido-ux-paralelo.md` con:
- Lista de bloques completados (1-7) con número de commit.
- Métricas:
  - Cuántos tooltips agregados.
  - Cuántos spinners reemplazados por skeletons.
  - Cuántos `alert()` / `confirm()` reemplazados.
  - Cuántas listas con EmptyState.
  - Cuántos atajos implementados.
- **Lista explícita de casos diferidos al merge del Lote 1**: por cada archivo prohibido donde había trabajo de pulido pendiente, anota qué quedó pendiente (ej. "tooltips en `plan-editor.tsx`: pendientes", "ConfirmDialog para eliminar plan: pendiente", "atajos `⌘S` / `⌘⏎` consulta: pendientes").
- Cualquier limitación o decisión técnica relevante.

Commit final: `docs: reporte lote 6 pulido ux paralelo (con casos diferidos al merge del Lote 1)`.

=== FIN ===
