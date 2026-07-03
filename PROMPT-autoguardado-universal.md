# PROMPT — Autoguardado Universal en todos los forms de edición (CC TURBO)

> **Cómo usar (modo turbo):**
> 1. Árbol git limpio. Lotes anteriores pusheados a main.
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. Relanza: `claude --dangerously-skip-permissions`
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Estimado: 3-5h. Sin migraciones nuevas.
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits granulares por bloque.
>
> **Contexto del bug que dispara este lote:**
> Bruno perdió las mediciones de la paciente Madeleine porque el form de
> mediciones requiere submit explícito ("Guardar y continuar"). Al ir
> directo a "Finalizar consulta" sin dar Guardar primero, los inputs
> quedaron en memoria y se perdieron. La regla: **nunca dependas del
> usuario para no perder data**. Patrón Notion / Linear / Google Docs:
> persistencia silenciosa con indicador visual ("Guardado · hace 2s").

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en castellano neutro peruano, sin voseo, sin argentinismos.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

## Objetivo

Migrar TODOS los forms de **edición** del producto a **autoguardado
universal** con debounce + indicador visual. Eliminar botones "Guardar"
en forms de edición. Mantener "Continuar →" o "Siguiente" donde haya
flow wizard.

**Importante:** los forms de CREACIÓN PURA (nuevo paciente, nuevo pack,
nuevo plan, signup) NO se migran porque el row no existe hasta el
submit. Esos quedan como están.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd && git branch --show-current && git log --oneline -10 && git status -s && pnpm typecheck
```

Si ves commits que ya hicieron parte de este backlog
(`feat(autosave):`, `refactor(autosave):`, `feat(autosave-indicator):`),
continúa desde donde quedaste.

## MODO TURBO — guardarraíles

### ✅ HAZ sin preguntar:
- Crear hooks y componentes UI reusables.
- Refactor de forms uno por uno, commit por bloque.
- `git add <files>`, `git commit`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- Reusar server actions existentes (`saveConsultationMeasurement`,
  `saveAnamnesis`, etc.) llamándolas desde el debounce client-side.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- DROP TABLE/COLUMN, TRUNCATE, DELETE FROM sin WHERE.
- Tocar forms de **creación pura** (mover lista a continuación —
  EXCLUIDOS de este lote):
  - `apps/web/app/(dashboard)/dashboard/patients/new/` (nuevo paciente)
  - `apps/web/app/(dashboard)/dashboard/packages/new/` (nuevo pack)
  - `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/`
    (nuevo plan)
  - `apps/web/app/(auth)/signup/` (signup) y `/login/` (login)
  - `apps/web/app/(dashboard)/dashboard/foods/new/` (nuevo alimento)
- Tocar plan builder (`apps/web/components/dashboard/plan-builder/*`) —
  ese tiene su propio lote dedicado pendiente.
- Cambiar el contrato de las server actions existentes que ya funcionan
  (solo llamarlas desde nuevos hooks autosave; no modificar su firma).
- Tocar el componente `landing/*`.

### Reglas de avance:
- Commit por bloque (`feat(autosave): bloque N - ...`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro siempre.

## VELOCIDAD MÁXIMA

- Batch bash con `&&`.
- Reads paralelos cuando exploras.
- Una pasada por feature: hook + indicador + 1 form de prueba juntos.
- Si build falla 2 veces en un bloque, marca 🟡 y sigue con el siguiente.

---

## BACKLOG

### Bloque 1 · Hook `useAutosave` reusable

**Archivo nuevo:** `apps/web/lib/hooks/use-autosave.ts`.

API:

```ts
type AutosaveState = "idle" | "dirty" | "saving" | "saved" | "error";

export type UseAutosaveOptions<TValue> = {
  /** Valor actual del form (objeto, string, número, lo que sea). */
  value: TValue;
  /** Función que persiste. Recibe el value, devuelve promise. */
  onSave: (value: TValue) => Promise<void>;
  /** ms de debounce entre cambio y guardado. Default 800. */
  debounceMs?: number;
  /** Si true, además guarda inmediatamente al blur de cualquier input
   *  dentro del scope (el caller maneja el listener). Default true. */
  flushOnBlur?: boolean;
  /** Comparador para decidir si value cambió. Default JSON.stringify. */
  isEqual?: (a: TValue, b: TValue) => boolean;
};

export function useAutosave<TValue>(
  opts: UseAutosaveOptions<TValue>
): {
  state: AutosaveState;
  lastSavedAt: Date | null;
  /** Fuerza save inmediato. Útil para "antes de cerrar". */
  flush: () => Promise<void>;
  /** Error de último save, si lo hubo. */
  error: Error | null;
};
```

Comportamiento:
- Cuando `value` cambia (vs último valor guardado) → `state = "dirty"`,
  arranca timer de `debounceMs`.
- Si llega otro cambio durante el debounce, reinicia el timer.
- Al disparar el debounce: `state = "saving"`, llama `onSave(value)`.
  - Éxito → `state = "saved"`, `lastSavedAt = new Date()`.
  - Error → `state = "error"`, retiene `error`.
- Si llaman `flush()` manualmente, salta el debounce y guarda al toque.
- Race conditions: si llega un cambio mientras está saving, esperar y
  re-disparar el debounce después.

Unit tests básicos en `use-autosave.test.ts`:
- Cambio → debounce → save.
- Múltiples cambios consecutivos → 1 sólo save al final.
- `flush()` salta el debounce.
- Error en onSave deja state en "error".

---

### Bloque 2 · Componente `<AutosaveIndicator>` reusable

**Archivo nuevo:** `apps/web/components/ui/autosave-indicator.tsx`.

```tsx
type Props = {
  state: "idle" | "dirty" | "saving" | "saved" | "error";
  lastSavedAt?: Date | null;
};

export function AutosaveIndicator({ state, lastSavedAt }: Props) {
  // Renderea un pill chico, mono font, esquina del card:
  //   idle    → nada (vacío)
  //   dirty   → "● Sin guardar" (text-warn)
  //   saving  → "⋯ Guardando…" (text-ink-faint, animación)
  //   saved   → "✓ Guardado · hace 2s" (text-ok, time-ago vivo)
  //   error   → "⚠ Error al guardar · reintentar" (text-err, clickable)
}
```

Estilo: `font-mono text-[10px] text-ink-faint`, padding chico, sin border.
Posición: usar como prop o slot en cada form (típicamente arriba a la
derecha del card).

Time-ago: actualizar cada 15s para mostrar "hace 2s", "hace 30s",
"hace 1m". Usar un hook `useTimeAgo(date)` simple.

---

### Bloque 3 · 🔥 BUG URGENTE — Form de Mediciones de consulta

**Archivo:** `apps/web/components/dashboard/consultations/consultation-workspace.tsx`
(paso Mediciones, busca `name="weight_kg"` y `saveConsultationMeasurement`).

**Cambios:**
1. Eliminar el botón **"Guardar y continuar"** del paso Mediciones.
2. Dejar **"Continuar →"** que solo avanza el step sin requerir save
   manual.
3. Conectar cada input numérico (peso, talla, cintura, pliegues, etc.)
   con `useAutosave` que dispara `saveConsultationMeasurement` cada
   800ms de inactividad.
4. Mostrar `<AutosaveIndicator>` arriba del card de Mediciones con el
   estado actual.
5. Al desmontar el step (cambio de paso) → `flush()` para asegurar
   guardado pendiente.
6. **Importante:** el server action `saveConsultationMeasurement` hoy
   espera `formData: FormData`. Adaptar el hook para serializar el
   objeto value a FormData antes de pasarlo. O crear un wrapper
   `saveConsultationMeasurementFromObject(consultationId, patientId,
   data)` que reciba objeto plano y construya el FormData adentro.

**Verificación bloque 3:**
- Abrir consulta, ir a paso Mediciones.
- Escribir un peso, esperar 1s → indicador muestra "Guardado · hace 1s".
- Cambiar otra vez → "Sin guardar" → "Guardando…" → "Guardado".
- **Sin tocar el botón Continuar, ir directo a Finalizar** → la medición
  ya está persistida en BD.
- Reload de página → los valores ingresados siguen ahí.

---

### Bloque 4 · Resto de pasos del workspace de consulta

Mismo patrón para los otros pasos del wizard:

#### 4.1 · Anamnesis (primera consulta y seguimiento)
- Archivos: `first-consult-anamnesis.tsx`, `followup-anamnesis.tsx`.
- Cada Textarea, Input, Chips, ChipsWithOther → autoguardado debounced
  contra `saveFirstConsultAnamnesis` o `saveAnamnesis`.
- Eliminar el botón "Guardar y continuar" del bloque anamnesis.
- Indicador visual arriba del card.

#### 4.2 · Notas de consulta (panel flotante)
- Verificar `notes-panel.tsx`: las notas internas probablemente YA
  tienen autoguardado debounced contra `saveConsultationNotes`. Si así
  es, agregar el `<AutosaveIndicator>` para feedback visual. Si NO,
  migrarlas al hook nuevo.
- Tareas paciente / nutricionista (también dentro del panel): mismo
  tratamiento.

#### 4.3 · Pago de consulta
- Archivo: paso pago (`recordConsultationPayment`).
- Inputs: monto, método. Autoguardado al cambiar cada uno.
- Eliminar botón "Registrar pago" si lo hay como wizard. Si es un modal
  explícito (no wizard), dejarlo — los modales de creación son la
  excepción.

#### 4.4 · Próxima cita
- `scheduleNextConsultation`.
- Inputs: fecha, hora, tipo. Autoguardado al cambiar.

**Verificación bloque 4:**
- Pasar por los 5-6 pasos del wizard de consulta.
- En cada uno, cambiar un campo y NO dar ningún botón → reload de la
  página → el dato sigue ahí.
- Indicador visual aparece consistente en cada paso.

---

### Bloque 5 · Forms de edición del dashboard

Migrar los siguientes forms (todos son de EDICIÓN, el row existe):

#### 5.1 · Editar paciente (`patient-form.tsx` en modo edit)
- Inputs: nombre, fecha nac, género, teléfono, email, ocupación,
  origen, tipo seguro, objetivos (chips).
- Server action existente: `updatePatient` o `editPatient`.
- Autoguardado por field.
- Eliminar botón "Guardar cambios". Dejar "Volver" / breadcrumb.

#### 5.2 · Editar pack (`pack-form.tsx`)
- Modal o página de edición de pack.
- Server action: `updatePack`.
- Inputs: nombre, descripción, precio, duración, consultas, activo.
- Autoguardado por field.

#### 5.3 · Editar plan (metadata del plan, no el builder)
- Inputs: título, descripción, vigencia desde/hasta, indicaciones.
- Server action: `updatePlan` / `savePlanMetadata`.
- **NO tocar el plan builder** (matriz de intercambios, etc.) — ese
  tiene su propio lote.

#### 5.4 · Perfil del profesional
- Archivo: `professional-profile-form.tsx` en
  `apps/web/app/(dashboard)/dashboard/settings/`.
- Inputs: nombre, especialidad, teléfono/WhatsApp, país, ciudad,
  colegiatura, slug público, bio.
- Server action: `updateProfessionalProfile` o equivalente.
- Autoguardado por field.

#### 5.5 · Ficha clínica del paciente (en tab Ficha clínica del perfil)
- Si tiene inline-edit (del Lote 2 perfil) → ya está cubierto.
- Si tiene textareas/chips visibles directamente → conectarlos a
  autoguardado.

**Verificación bloque 5:**
- Editar paciente: cambiar email → sin botón Guardar, después de 1s
  indicador "Guardado".
- Editar pack: idem con precio.
- Editar perfil profesional: cambiar bio, no dar nada, recargar → bio
  persiste.

---

### Bloque 6 · Limpieza y migración final

#### 6.1 · Eliminar todos los botones "Guardar y continuar" en wizards
- Grep `Guardar y continuar` en todo el repo.
- Reemplazar por "Continuar →" o eliminar si el step no tiene next.
- Si hay confirms o validación antes de avanzar, mantener la lógica de
  validación pero sin el `submit`.

#### 6.2 · Quitar el flush manual del finalize de consulta
- El fix anterior `document.activeElement.blur() + sleep 700ms` antes
  de `actions.finalize()` queda como respaldo, pero ahora con
  autoguardado universal NO debería ser necesario.
- Mantenerlo por defensa — el costo es 700ms y el beneficio es certeza
  total.

#### 6.3 · Documentar en `docs/handoff-context.md`
- "Patrón autoguardado universal" como sección nueva.
- Listar qué forms son autoguardado y qué forms son creación pura
  (submit explícito).
- Cómo agregar autoguardado a un form nuevo (reusar hook + indicador).

---

## Anti-patrones técnicos

- No autoguardar en forms de creación pura (no hay row).
- No usar `localStorage` como buffer — todo va contra Supabase.
- No omitir indicador visual: el usuario tiene que VER que se guardó.
- No bloquear el UI mientras se guarda (debe ser silencioso).
- No agresivo con el debounce: 600-800ms es lo correcto. Menos satura
  Supabase. Más se siente "no se guardó".
- Castellano peruano neutro siempre.

## Verificación final

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual en producción tras push:
   - Crear consulta nueva con un paciente.
   - Paso Mediciones: escribir peso, NO dar Continuar, ir a otro tab
     del navegador, volver → peso sigue ahí.
   - Paso Anamnesis: escribir motivo, NO dar nada, reload → motivo sigue.
   - Editar paciente: cambiar email, NO dar Guardar, reload → email
     nuevo persiste.
   - Editar perfil profesional: cambiar bio, NO dar Guardar, reload →
     bio nueva persiste.
   - Crear paciente nuevo: el form sigue requiriendo submit (no es
     autoguardado, no debe romperse).
6. `grep -rE "Guardar y continuar" apps/web --include="*.tsx"` devuelve
   0 ó solo casos justificados.

## REPORTE FINAL

```markdown
# Resumen del lote — Autoguardado universal

## Tareas completadas (con commits)
- ✅ Bloque 1 — <hash> useAutosave hook + tests
- ✅ Bloque 2 — <hash> AutosaveIndicator componente
- ✅ Bloque 3 — <hash> Mediciones de consulta autoguardado (fix bug Madeleine)
- ✅ Bloque 4 — <hash> Resto del wizard de consulta autoguardado
- ✅ Bloque 5 — <hash> Forms de edición del dashboard autoguardado
- ✅ Bloque 6 — <hash> Limpieza botones "Guardar y continuar" + docs

## Tareas bloqueadas
- 🟡 <si hubo>

## Decisiones documentadas
- `docs/handoff-context.md`: patrón autoguardado universal + lista
  de forms NO migrados (creación pura)

## Lo que quedó pendiente
- Plan builder (lote dedicado pendiente).
- Forms de signup/login (no aplican).
- <otros>

## Sugerencia de próximo paso
Validar visualmente con Bruno y un paciente real. Si algún form quedó
sin migrar y debería estar, agregar al backlog del próximo lote.
```

=== FIN ===
