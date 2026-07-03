# Lote 6 — Pulido UX final (modo paralelo a Lote 1 e Importer)

> Worktree: `worktree-lote6-pulido-ux` (base `e63ef4b`).
> `pnpm typecheck` ✓ · `pnpm lint` ✓ (0 errores, solo 6 warnings preexistentes
> en archivos no tocados) · `pnpm --filter web build` ✓.
> Verificado: **ningún archivo prohibido** del Lote 1 / Importer fue tocado en
> los 7 commits de este lote.

## Bloques completados

| Bloque | Descripción | Commit |
|---|---|---|
| 1 | Tooltips en iconos sin label | `fbe8397` |
| 2 | Skeletons con shimmer consistente | `fc5af35` |
| 3 | Toasts contextuales (helpers + wiring) | `7ef4ebb` |
| 4 | Empty states amigables en listas con CTAs | `834ccc9` |
| 5 | ConfirmDialog para acciones destructivas | `f10745d` |
| 6 | Atajos de teclado + modal "?" | `5bd4989` |
| 7 | Hover states + focus visible consistentes | `ccea305` |

## Componentes nuevos (reutilizables)

- `components/ui/tooltip.tsx` — Tooltip headless (sin dependencias nuevas),
  delay 500 ms, portal, posición arriba con fallback abajo, estilo ink/cream
  mono 11px.
- `components/ui/empty-state.tsx` — Estado vacío con icono en círculo, título,
  descripción y zona de CTAs. Server-compatible.
- `components/ui/confirm-dialog.tsx` — `ConfirmProvider` + `useConfirm()` con
  API imperativa `await confirm({...}) → Promise<boolean>`. Variante `danger`
  (botón rojo) / `warning`. Reemplaza `window.confirm` sin acoplar markup.
- `components/dashboard/keyboard-shortcuts.tsx` — listener global + modal de
  ayuda (tecla `?`), secuencias estilo Gmail (G+letra, N+letra).
- `lib/hooks/use-hotkey.ts` — hook `useHotkey(key, cb)` que ignora campos
  editables y repeticiones.

Montaje en `app/(dashboard)/layout.tsx`: `<ConfirmProvider>` envuelve el
contenido y `<KeyboardShortcuts />` se monta junto al FAB y la command palette.

## Métricas

- **Tooltips agregados:** 9 iconos envueltos con `<Tooltip>` en 5 archivos
  permitidos:
  - `patient-row-actions.tsx` (correo, WhatsApp, copiar contacto)
  - `settings/custom-fields-manager.tsx` (subir, bajar, eliminar campo)
  - `settings/api-keys-manager.tsx` (revocar clave)
  - `equivalencias/equivalence-groups-manager.tsx` (eliminar grupo)
  - `patients/gallery-view.tsx` (eliminar imagen)
  - *Nota:* la mayoría de iconos del dashboard ya traían `title`/`aria-label`
    nativos, y el `sidebar-nav` ya tiene sus propios tooltips de modo colapsado
    (`CollapsedTooltip`), por lo que no se duplicaron.
- **Spinners reemplazados por skeletons:** 0 nuevos. **Todas las listas del
  dashboard ya usaban `Skeleton`** vía `loading.tsx` + `list-skeleton.tsx`
  (Bloque 2 ya estaba hecho en lotes previos). Lo que se hizo fue **mejorar el
  componente `Skeleton`** con un shimmer (gradiente que barre) además del pulse,
  más el keyframe `kc-shimmer` en `globals.css`. Los `animate-spin` restantes
  son spinners de botón en submit (legítimos, no de carga de listas).
- **`alert()` / `confirm()` reemplazados:** 0 `alert()` (no había ninguno).
  **3 `window.confirm()` → `ConfirmDialog`**: gallery-view (eliminar imagen),
  equivalence-groups (eliminar grupo), custom-fields (eliminar campo). Además
  se **agregó confirmación** a un caso que no la tenía: revocar API key
  (`api-keys-manager`).
- **Listas con EmptyState:** 8 → pacientes (con variante "sin resultados" vs
  "sin pacientes" + CTAs Nuevo/Importar), planes, packs, plantillas, recetas,
  bandeja (estado positivo, sin CTA), finanzas, adherencia.
- **Toasts wireados:** helpers `success/error/info/warning` añadidos al
  `ToastProvider`; wiring en copiar contacto (`patient-row-actions`) y eliminar
  imagen de galería (`gallery-view`).
- **Atajos implementados:** `?` (abrir/cerrar modal), `Esc` (cerrar),
  `G P/F/A/N/S` (5 GO TO), `N P` / `N C` (2 acciones). `⌘K` ya existía
  (`command-palette`). Indicador "Atajos de teclado · `?`" agregado al footer
  del `sidebar-nav`.

## Casos diferidos al merge del Lote 1 / Importer

Por cada archivo prohibido donde habría trabajo de pulido pendiente, **se saltó
intencionalmente** y queda para que el Lote 1 (o el merge) lo aplique con los
mismos componentes nuevos ya disponibles:

- **Tooltips** en iconos de: `plan-editor.tsx`, `plan-builder.tsx`,
  `plan-create-modal.tsx`, `plan-indications.tsx`, `consultations/**`,
  `athlete/**`, `patient-profile-card.tsx`, `patient-tabs.tsx`,
  `reportes-panel.tsx`, `armar-plan-menu.tsx`, `manage-tags-modal.tsx`,
  `onboarding-responses-modal.tsx` → **pendientes**.
- **Skeletons / loading** específicos del workspace de consulta, plan-builder y
  ficha del paciente (`measurements/page.tsx`, `[id]/plans/**`) → **no tocados**
  (siguen como estén en el Lote 1).
- **ConfirmDialog** para: eliminar plan vigente, eliminar nota dentro de la
  consulta, y cualquier acción destructiva del workspace de consulta →
  **pendientes** (el Lote 1 puede usar `useConfirm()` ya disponible).
- **Empty states** de: notas en la ficha del paciente y dentro del workspace de
  consulta → **pendientes** (el Lote 1 puede usar `<EmptyState />`).
- **Atajos del flujo de consulta** (`⌘/`, `⌘⇧T`, `⌘S`, `⌘⏎`) → **documentados**
  en el modal "?" como "disponibles dentro de la consulta" pero **NO
  implementados** aquí (los implementa el Lote 1 al refactorizar el workspace).
- **Toasts** del flujo de consulta, plan builder y ficha del paciente →
  **pendientes** (helpers ya disponibles en `useToast()`).

## Decisiones técnicas

- **Sin dependencias nuevas.** El repo no tenía Radix instalado; Tooltip,
  ConfirmDialog y el modal de atajos se construyeron headless con portales. Se
  evitó `react-hotkeys-hook`: el hook `useHotkey` propio cubre el caso.
- **`useConfirm()` imperativo** en vez de un `<ConfirmDialog>` por call site:
  mapea 1:1 sobre los `if (!window.confirm(...))` existentes. Para los `confirm`
  dentro de `<form action={serverAction}>` se usó un *guard* con `ref`:
  el primer submit se intercepta, se confirma y se re-dispara `requestSubmit()`.
- **Toasts y server actions:** los toasts se wirearon solo en éxitos puramente
  client-side (clipboard, borrado con `await`). Las acciones que hacen
  `redirect()` + `revalidatePath()` siguen comunicando estado por navegación;
  un puente `?toast=` server→client queda como follow-up recomendado (no
  implementado para no tocar la firma de las server actions).
- **Posición de toasts:** se respetó la implementación existente (abajo-derecha)
  en vez de moverla a arriba-derecha, para no romper el sistema ya integrado.
- **`/dashboard/plans/page.tsx`** (índice global) SÍ se tocó: es el explícito
  "OK tocar" del prompt; **no** es la ruta prohibida `patients/[id]/plans/**`.
- **Skeleton ya migrado:** el Bloque 2 estaba en gran parte resuelto por lotes
  previos (`loading.tsx` + `list-skeleton.tsx`); el aporte fue el shimmer.

## Limitaciones conocidas

- `foods` usa una UI de búsqueda (`foods-search`), no una lista clásica, por lo
  que no recibió un `<EmptyState />` de "sin alimentos propios"; en su lugar se
  pulieron hover/focus de sus chips de filtro (Bloque 7).
- `appointments` ya tenía un empty state propio y amigable; se dejó como estaba
  para no duplicar.
- Hover/focus: el sistema de diseño v8 ya trae `hover:bg-surface-soft` en filas
  de tabla, `kc-card-lift` en cards y `focus-visible:ring` en `Button`. El
  Bloque 7 se centró en añadir rings de foco a botones-icono "crudos"
  (`patient-row-actions`, `gallery-view`, chips de `foods-search`).
