# Lote Pulido UX final — tooltips + skeletons + toasts + confirmaciones + atajos

> **Cómo usar:**
> 1. NO otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 3h CC.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Usa "tú": haz, tienes, anda, dime, fíjate, configura, agrega.

## Misión

Pulir UX de la app con detalles que no son features nuevas pero suben muchísimo la percepción de calidad. NO toca lógica de negocio, solo capa visual e interacción.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio.

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto.
3. NO romper lógica existente, solo capa visual.
4. NO usar emojis en UI excepto donde ya estén (alertas, confetti).
5. Reuso de componentes existentes.

## Bloque 1 — Tooltips en iconos sin texto

### 1.1 Componente `<Tooltip />`

Si no existe, crear `apps/web/components/ui/tooltip.tsx` basado en Radix UI Tooltip (o headless custom):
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

Casos típicos:
- Botones de icono en headers (editar, archivar, eliminar, copiar, compartir).
- Iconos de estado (badge "no contactado", check de adherencia).
- Iconos de acción en tablas (✉️, 🟢, 📋).

Commit: `feat(ui): tooltips en todos los iconos sin texto label`.

## Bloque 2 — Loading skeletons consistentes

### 2.1 Componente `<Skeleton />`

`apps/web/components/ui/skeleton.tsx`:
- Div con bg `--border-strong` (color sutil del sistema v8).
- Animation: shimmer suave (pulse + gradient mask).
- Props: `width`, `height`, `className`.

### 2.2 Eliminar spinners genéricos

Buscar:
```bash
grep -rn "Spinner\|<Loader\|animate-spin" apps/web/components apps/web/app --include="*.tsx"
```

Reemplazar por skeletons contextuales:
- Lista de pacientes loading → 5-8 rows de skeleton con altura de fila normal.
- Card de paciente loading → skeleton con la forma del card.
- Tabla de finanzas loading → header + 6 rows de skeleton.
- Plan builder loading → skeleton de las secciones.

### 2.3 Suspense boundaries

Donde haya `loading.tsx` en Next 15, usar skeletons en vez de spinners.

Commit: `feat(ui): skeletons consistentes en todas las listas (reemplazar spinners genéricos)`.

## Bloque 3 — Toast notifications sistema v8

### 3.1 Verificar componente existente

CC ya creó un sistema de toasts (commit `094a8a9 feat(states): sistema de toasts`). Verificar que use los tokens v8:
- Variantes: success (verde accent), error (rojo suave), info (gris), warning (amarillo cream).
- Posición: top-right.
- Auto-dismiss en 4s (configurable).
- Click para cerrar manualmente.
- Stacking si hay múltiples.

### 3.2 Reemplazar TODOS los alerts/console.log de éxito por toasts

Buscar:
```bash
grep -rn "alert(\|console.log.*éxito\|console.log.*success" apps/web --include="*.tsx" --include="*.ts"
```

Reemplazar por `toast.success("Mensaje")` / `toast.error(...)` / etc.

### 3.3 Toasts contextuales en acciones críticas

- Guardar plan → "Plan guardado · 1850 kcal" con CTA "Ver plan".
- Enviar mensaje WhatsApp → "Mensaje copiado · abrir WhatsApp".
- Pago registrado → "Pago de S/120 registrado correctamente".
- Migración aplicada → "Listo · banner actualizado".
- Error de red → "No pudimos conectar · reintentar" con CTA.

Commit: `feat(ui): toast notifications contextuales en todas las acciones críticas`.

## Bloque 4 — Empty states amigables en TODAS las listas

### 4.1 Componente `<EmptyState />`

`apps/web/components/ui/empty-state.tsx`:
- Props: `icon`, `title`, `description`, `cta` (opcional).
- Layout vertical centrado con icono grande arriba.
- Estilo card cream con border sutil + padding generoso.

### 4.2 Aplicar en todas las listas

Por cada lista, si está vacía, mostrar `<EmptyState>`:

| Lista | Empty state |
|---|---|
| Pacientes | "Aún no tienes pacientes. Crea el primero o importa desde otro sistema." [+ Nuevo paciente] [Importar] |
| Planes | "Aún no hay planes. Crea uno o usa una plantilla." [+ Nuevo plan] [Ver plantillas] |
| Plantillas | "Aún no tienes plantillas. Guarda cualquier plan como plantilla para reutilizar." |
| Alimentos | "Aún no agregaste alimentos propios. Usa el catálogo o agrega los tuyos." [+ Nuevo alimento] |
| Recetas | "Crea tu primera receta para reutilizar en planes." [+ Nueva receta] |
| Packs | "Los packs te ayudan a empaquetar consultas + plan." [+ Nuevo pack] |
| Citas | "No tienes citas próximas. Agenda una o espera reservas." [+ Agendar] |
| Finanzas | "Aún no registraste cobros. Los cobros de consultas aparecerán aquí." |
| Alertas | "No hay alertas pendientes. Todo bajo control." (sin CTA, estado positivo) |
| Adherencia | "Necesitas pacientes con plan activo para ver adherencia." [Ir a pacientes] |
| Notas (en ficha) | "Sin notas todavía. La primera nota la creas al iniciar la consulta." |

Microcopy en castellano peruano neutro. Sin voseo.

Commit: `feat(ui): empty states amigables en todas las listas con CTAs claros`.

## Bloque 5 — Confirmaciones para acciones destructivas

### 5.1 Componente `<ConfirmDialog />`

`apps/web/components/ui/confirm-dialog.tsx` basado en Radix UI Dialog:
- Modal centrado con backdrop.
- Título grande + descripción + 2 botones (Cancelar / Confirmar).
- Variante `danger` para acciones destructivas (botón rojo).
- Variante `warning` para confirmaciones suaves.

### 5.2 Reemplazar TODOS los `confirm()` nativos

Buscar:
```bash
grep -rn "window.confirm\|confirm(" apps/web --include="*.tsx" --include="*.ts"
```

Casos típicos:
- Archivar paciente → "¿Archivar a [paciente]? Lo puedes restaurar después."
- Eliminar paciente permanentemente → DANGER "¿Eliminar permanentemente? Esta acción NO se puede deshacer."
- Eliminar plan → "¿Eliminar el plan vigente? El paciente perderá acceso."
- Eliminar cita → "¿Cancelar la cita con [paciente]? Le mandaremos un mensaje."
- Desconectar Google → "¿Desconectar Google Calendar? La sincronización se detendrá."
- Eliminar mi cuenta → DANGER + escribir email para confirmar.

Commit: `feat(ui): ConfirmDialog para acciones destructivas (reemplazar confirm() nativo)`.

## Bloque 6 — Atajos de teclado documentados

### 6.1 Modal "Atajos de teclado" (?)

`apps/web/components/dashboard/keyboard-shortcuts-modal.tsx`:
- Trigger: tecla `?` (o `Shift + /`).
- Modal con tabla de atajos disponibles agrupados:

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
  N N              Nueva nota (en consulta)

CONSULTA
  ⌘ /              Enfocar notas
  ⌘ ⇧ T            Insertar timestamp en nota
  ⌘ S              Guardar y pausar consulta
  ⌘ ⏎              Finalizar consulta

NAVEGACIÓN INTERNA
  ↑↓               Mover entre items
  ⏎                Seleccionar
  Esc              Cerrar modal
```

### 6.2 Implementar los atajos faltantes

Usar `react-hotkeys-hook` o custom hook `useHotkey`.

Atajos GO TO (`G + letra`): secuencia tipo Gmail. Pulsar `G`, después la letra.

### 6.3 Indicador en el sidebar / topbar

Pequeño "?" en footer del sidebar que abre el modal.

Commit: `feat(ui): atajos de teclado documentados + modal "?"`.

## Bloque 7 — Hover states pulidos en cards y rows

### 7.1 Revisar TODAS las cards/rows interactivas

Aplicar consistentemente:
- Cards: `hover:shadow-md hover:-translate-y-0.5 transition-all` (ya hay `kc-card-lift` — usar esa clase).
- Rows de tabla: `hover:bg-bg-soft transition-colors`.
- Items de sidebar: `hover:bg-accent-glow transition-colors`.
- Botones secondary: `hover:border-fg transition-colors`.
- Links: `hover:underline transition-all`.

### 7.2 Focus states accesibles

- `focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2` en todos los interactivos.
- Mantener el ring del sistema v8 (verde botánico sutil).

Commit: `feat(ui): hover states + focus visible accesibles consistentes`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

## Reporte

`docs/reports/pulido-ux-final.md` con tabla de bloques + commits + métricas (cuántos tooltips agregados, cuántos toasts reemplazaron alerts, etc.).

Commit final: `docs: reporte pulido ux final`.

=== FIN ===

---

⏱️ **Estimado: 3h CC**. Sin migraciones nuevas.
