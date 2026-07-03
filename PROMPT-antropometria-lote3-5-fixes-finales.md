# PROMPT — Antropometría Lote 3.5 · fixes finales (TURBO)

> **Cómo usar (modo turbo):**
> 1. Lotes anteriores (Lote 3 + v4-fixes) ya pusheados a main. Árbol limpio.
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. Relanza: `claude --dangerously-skip-permissions`
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Estimado: 1.5-2h. Sin migraciones nuevas.
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits frecuentes.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en castellano neutro peruano, sin voseo, sin argentinismos.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

**Contexto:** el Lote 3 (tabla unificada + inline-edit + selector cards) ya
está en producción. Quedaron 3 limitaciones documentadas en el handoff que
este lote cierra. NO toca fórmulas validadas, NO cambia schema, NO toca
otros flujos.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd && git branch --show-current && git log --oneline -10 && git status -s && pnpm typecheck
```

Tienes que estar en `main` con árbol limpio y typecheck verde.

Si ves commits que ya hicieron parte de este backlog
(`feat(antropometria-3.5):`, `fix(re-derivar-grasa):`,
`feat(recalculo-retroactivo):`, `feat(toggle-pasadas):`), continúa desde
donde quedaste, no reinicies.

## MODO TURBO — guardarraíles

### ✅ HAZ sin preguntar:
- Ediciones, refactors, dividir archivos en sub-componentes.
- `git add <files>`, `git commit`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `grep`, `find`, `cat`, `head`, `tail`.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- DROP TABLE/COLUMN, TRUNCATE, DELETE FROM sin WHERE.
- **Cambiar fórmulas en `lib/anthropometry/body-fat.ts`,
  `calculations.ts`, `muscle-mass.ts`, `somatotype.ts`** (están validadas
  con referencias académicas — usar las funciones tal cual).
- Cambiar queries de Supabase o el shape de las server actions
  existentes.
- Tocar `apps/web/components/dashboard/consultations/*`,
  `apps/web/components/landing/*`, plan builder.

### Reglas de avance:
- Commit por bloque (`feat(antropometria-3.5): bloque N - ...`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro siempre.

---

## 1 · Re-derivar `body_fat_percent` al editar pliegues

**Archivo:** `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/inline-edit-actions.ts`
(función `updateMeasurementField`).

**Problema actual:** cuando se edita un pliegue (ej. `tricep_mm`), se
guarda el nuevo valor y se recalculan derivados de migración 0079
(`fat_mass_kg`, `fat_free_mass_kg`, etc.). PERO `body_fat_percent` NO se
recalcula desde los pliegues — queda con el valor viejo. Eso desincroniza
el loop: el % grasa visible no refleja los pliegues editados.

**Fix:**
1. En `updateMeasurementField`, detectar si el campo editado es uno de los
   9 pliegues ISAK: `tricep_mm`, `bicep_mm`, `subscapular_mm`,
   `suprailiac_mm`, `abdominal_mm`, `thigh_mm`,
   `axilar_medial_skinfold_mm`, `muslo_medial_skinfold_mm`,
   `torax_skinfold_mm`.
2. Si lo es:
   a. Leer del paciente `patients.body_fat_formula` (default `yuhasz`).
   b. Leer del row actualizado todos los pliegues + sexo + edad
      del paciente.
   c. Invocar la función correspondiente de
      `apps/web/lib/anthropometry/body-fat.ts` según la fórmula:
      - `yuhasz` → `calculateYuhasz`
      - `jackson_pollock_3` → `calculateJacksonPollock3`
      - `jackson_pollock_7` → `calculateJacksonPollock7`
      - `durnin_womersley` → la que exista (verificar nombre exacto)
      - `faulkner` → idem
      - `carter` → idem
   d. Si la función devuelve un valor numérico → UPDATE
      `measurements.body_fat_percent` con ese valor.
   e. Si devuelve null (faltan pliegues) → dejar `body_fat_percent`
      sin cambio, no fallar, loggear silenciosamente.
3. Después del UPDATE de `body_fat_percent`, re-correr el helper que
   recalcula los derivados 0079 (`fat_mass_kg`, `fat_free_mass_kg`,
   `lean_body_mass_kg`) para que reflejen el nuevo % grasa.

**Notas técnicas:**
- Reusar `requiredSkinfolds(method)` para validar qué pliegues necesita
  cada fórmula antes de invocarla.
- NO modificar las funciones de `body-fat.ts`. Solo invocarlas.
- Si la fórmula no está implementada en `body-fat.ts` (ej. carter), saltar
  el recálculo de body_fat_percent y loggear como TODO.
- `revalidatePath` al final como ya lo hace `updateMeasurementField`.

**Verificación bloque 1:**
- Editar un pliegue tricipital de Catalina → verificar que `body_fat_percent`,
  `fat_mass_kg` y `fat_free_mass_kg` cambian en la fila al refrescar.
- Si la fórmula es `yuhasz` con 6 pliegues completos, el cálculo coincide
  con lo que devuelve `calculateYuhasz` para esos inputs.

---

## 2 · Recálculo retroactivo al cambiar fórmula del paciente

**Archivo:** crear `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/formula-actions.ts`
(o anexar al `inline-edit-actions.ts` si conviene).

**Problema actual:** cambiar `patients.body_fat_formula` o
`patients.lean_mass_formula` desde el `<FormulaSelector />` actualiza el
campo de paciente pero NO recalcula las mediciones existentes. Las
mediciones viejas siguen con el valor de la fórmula vieja → inconsistencia
visual: el profe ve "Yuhasz activa" pero los valores de las mediciones
anteriores son de Jackson-Pollock 7.

**Fix:**

Crear dos server actions:

```ts
// Cambia patients.body_fat_formula y recalcula body_fat_percent +
// derivados 0079 (fat_mass_kg, fat_free_mass_kg, lean_body_mass_kg)
// para TODAS las mediciones del paciente.
export async function changePatientBodyFatFormula(
  patientId: string,
  newFormula: PatientBodyFatFormula,
): Promise<{ recalculated: number }> { ... }

// Cambia patients.lean_mass_formula. Por ahora la masa magra solo afecta
// el display (los derivados 0079 ya están persistidos con Boer al guardar
// medición). Pero si en el futuro se usa otra fórmula para persistir,
// extender este action para que recalcule lean_body_mass_kg también.
export async function changePatientLeanMassFormula(
  patientId: string,
  newFormula: PatientLeanMassFormula,
): Promise<{ recalculated: number }> { ... }
```

Flujo de `changePatientBodyFatFormula`:
1. UPDATE `patients` SET `body_fat_formula` = newFormula.
2. SELECT all `measurements` del paciente (id, pliegues, sexo, edad).
3. Para cada uno, invocar la fórmula nueva con los pliegues disponibles.
4. Si devuelve un valor → UPDATE measurement.body_fat_percent + derivados
   0079.
5. Si devuelve null (faltan pliegues) → dejar la fila tal cual, contar
   como "skipped".
6. revalidatePath para refrescar todas las vistas del paciente.
7. Devolver `{ recalculated: N }` (count).

**Integración con `<FormulaSelector />`:**

Archivo: `apps/web/components/dashboard/antropometria/formula-selector.tsx`.

- El handler de cambio de fórmula del paciente (cuando hace click en una
  card y confirma) debe llamar a `changePatientBodyFatFormula` o
  `changePatientLeanMassFormula`.
- Durante la llamada, mostrar loader: "Recalculando N mediciones…" donde
  N puede estimarse contando las mediciones del paciente (server-side
  prop o RPC chico).
- Al terminar, toast: "Fórmula actualizada · N mediciones recalculadas".
- Si el confirm dialog ya existe, agregar texto:
  > Esta acción recalculará todas las mediciones previas de este paciente
  > con la nueva fórmula. ¿Continuar?

**Verificación bloque 2:**
- Catalina tiene N mediciones. Cambiar fórmula de `yuhasz` a
  `jackson_pollock_3` desde la card → loader "Recalculando N…" → toast
  final → todos los valores `body_fat_percent` de Catalina cambian
  consistentemente.
- Si una medición no tiene los pliegues que pide la fórmula nueva,
  queda sin cambio (verificar que NO falla todo el batch por una sola
  fila).

---

## 3 · Toggle "Editar medidas pasadas" + safeguard >7 días

**Archivo:** la tabla unificada de la tab Antropometría
(`apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
o el componente cliente equivalente — verificar).

**Problema actual:** el inline-edit funciona DIRECTO para cualquier
medición, sin importar antigüedad. No hay safeguard para evitar editar
accidentalmente datos viejos que ya están en gráficos de evolución.

**Fix — patrón del mockup v4:**

1. Agregar en la **toolbar** de la tabla (al lado del toggle
   "Resumida/Completa") un botón global:
   - Default (off): `🔒 Editar medidas pasadas` (color neutro,
     `border: var(--border)`, `bg: #fff`).
   - Activo (on): `🔓 Bloquear medidas pasadas` (`bg: var(--warn)`,
     `color: #fff`, `border-color: var(--warn)`).

2. Estado client-side: `unlockOld: boolean` (default `false`). Se puede
   manejar con `useState` local o `useReducer`. NO persistir entre
   sesiones (se reinicia cada vez que se carga la página).

3. Lógica de bloqueo por celda:
   - Determinar si la medición es "vieja": `measured_at < hace 7 días`.
   - Si la medición NO es vieja → edit directo como hoy.
   - Si la medición ES vieja y `unlockOld === false`:
     - El `<InlineEditField>` o equivalente NO entra en modo edit al
       click.
     - Muestra toast: `"Activa 'Editar medidas pasadas' para modificar
       mediciones de más de 7 días"`.
     - Visualmente la celda tiene `opacity: 0.7` y cursor `not-allowed`
       al hover.
   - Si la medición ES vieja y `unlockOld === true`:
     - Edit directo, con la celda marcada:
       `border: 1px solid var(--warn)`, `background: var(--warn-tint)`.
     - El click hace lo mismo que para mediciones nuevas.

4. **No mostrar modal confirm por celda** — el gesto consciente de
   activar el toggle ES la salvaguarda (decisión del v4-fixes).

**Marcador visual de "vieja":**
- En el `thead`: las columnas de fechas viejas tienen un ícono 🔒
  pequeño al lado de la fecha cuando `unlockOld === false`. Cuando se
  activa el toggle, el ícono cambia a 🔓 o desaparece.

**Verificación bloque 3:**
- Cargar la tab con Catalina (tiene mediciones de junio).
- Click en un valor de una medición de hace 9 días con toggle OFF →
  toast aparece, no entra en edit.
- Activar toggle → header de fecha vieja muestra 🔓, celdas tienen
  borde ámbar → click en valor entra en edit normal.
- Desactivar toggle → vuelve al estado bloqueado.

---

## Verificación final — criterio de "hecho"

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. Editar un pliegue en una medición → `body_fat_percent` cambia + flecha
   refleja semántica clínica correcta + derivados 0079 también cambian.
5. Cambiar fórmula desde `<FormulaSelector />` → loader visible + toast
   final + todas las mediciones se recalculan.
6. Toggle "Editar medidas pasadas" funciona: bloqueo + toast si está off,
   edit con borde ámbar si está on. Sin modal por celda.
7. Sin regresiones de los Lotes 3 / v4-fixes (tabla unificada, secciones
   colapsables, tooltips, flechas semánticas, sticky thead siguen
   funcionando).
8. Manual: visitar perfil de Catalina o Lucio:
   - Editar tricipital → ver % grasa cambiar.
   - Cambiar fórmula → ver loader + cambio en todas las filas.
   - Activar toggle → editar medición vieja con borde ámbar.

## REPORTE FINAL

Al terminar, imprime:

```markdown
# Resumen del lote — Antropometría 3.5 fixes finales

## Tareas completadas (con commits)
- ✅ Bloque 1 — <hash> re-derivar body_fat_percent al editar pliegues
- ✅ Bloque 2 — <hash> recálculo retroactivo al cambiar fórmula
- ✅ Bloque 3 — <hash> toggle "Editar medidas pasadas"

## Tareas bloqueadas
- 🟡 <si hubo>

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente
- <items para próximo lote, ej. mobile pattern, talla/IMC con detalle>

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
