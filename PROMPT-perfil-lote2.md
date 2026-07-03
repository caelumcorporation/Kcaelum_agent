# Prompt para Claude Code — Perfil paciente Lote 2 (TURBO)

> **Cómo usar (modo turbo):**
> 1. **Antes**: árbol git limpio. El lote anterior
>    (`PROMPT-form-paciente-pulido.md`) debe haber terminado y estar
>    pusheado a main. Verifica `git log --oneline -5`.
> 2. Cierra Claude Code (Ctrl+C dos veces) en cualquier ventana activa.
> 3. **Re-lanza con bypass**:
>    ```
>    claude --dangerously-skip-permissions
>    ```
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. **Déjalo correr**. Estimado: 2-3 horas.
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits frecuentes.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro peruano, sin voseo, sin argentinismos**.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd
git branch --show-current
git log --oneline -10
git status -s
pnpm typecheck
```

Tienes que estar en `main` con árbol limpio y typecheck verde.

Si ves commits que ya hicieron parte de este backlog
(`feat(perfil-l2):`, `refactor(datos-personales):`, `feat(estilo-vida):`,
`feat(habitos-alimenticios):`), continúa desde donde quedaste, no
reinicies.

## Contexto

Bruno auditó el perfil del paciente y la tab Ficha clínica y detectó 6
issues que arreglar en este lote (numerados 1-6):

1. **Datos personales debería ser una franja ancha** estilo Almendra con
   inline-edit. Hoy es un card chico con 5 filas y todo en read-only.
2. **Falta botón "Editar" en cada card** de la Ficha clínica. Hoy solo
   existe en "Perfil deportivo" (modal con flow propio). Hay que replicar
   ese patrón en Salud, Preferencias alimentarias, etc.
3. **Preferencias alimentarias no debería estar en Ficha clínica**
   — pertenece a una sección propia.
4. **Falta tab "Estilo de vida"** que muestre: nivel estrés, nivel
   actividad física, deporte, horas sueño, alcohol, tabaco, suplementos.
5. **FFQ no merece tab top-level**. Mejor crear tab nueva **"Hábitos
   alimenticios"** entre Ficha clínica y Mediciones que herede TODO lo
   de FFQ (preguntas estructuradas con frecuencias) + Preferencias
   alimentarias (le gustan, no le gustan). Eliminar tab FFQ standalone.
6. **Tab "Indicaciones" del perfil no aporta** — las indicaciones son
   de plan, no de paciente, y ya están dentro de cada plan PDF/HTML.
   Eliminar la tab (NO borrar la tabla `plan_indications` ni el código
   de uso dentro de cada plan).

Decisiones cerradas con Bruno:
- "Fuente" se **renombra a "Origen"** en UI, queda en Datos personales.
- La nueva tab "Hábitos alimenticios" hereda **TODO el FFQ** (preguntas
  estructuradas con frecuencias).
- **Edición inline universal** en todas las cards del perfil, EXCEPTO:
  - **Perfil deportivo** mantiene su botón "Editar" + modal (los 6
    campos son interdependientes: cuando un atleta pasa de fuera de
    temporada a competencia cambia fase + sport + supervisión médica
    juntos, no aislados).
  - **FFQ** mantiene su sub-tab propio (50+ preguntas con frecuencias,
    no encaja inline).
- **Campos clínicos sensibles** (Alergias, Condiciones médicas,
  Medicamentos, Fecha de nacimiento) usan inline + `<ConfirmDialog />`
  ("¿Modificar este campo?") antes de persistir.
- **Campos simples** (Email, Teléfono, Ocupación, Origen, Estilo de
  vida, Preferencias alimentarias) usan inline directo + toast
  "Guardado" sin confirm dialog.

## MODO TURBO — sin pedir permiso salvo lo destructivo

Tienes `--dangerously-skip-permissions` activo. PERO el contenido de
este prompt es la autoridad sobre qué SÍ y qué NO hacer.

### ✅ HAZ sin preguntar:
- Ediciones, refactors, división de archivos largos en sub-componentes.
- `git add <files>`, `git commit`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `mkdir`, `ls`, `cat`, `grep`, `find`.
- Crear server actions nuevas si son necesarias para inline-edit.
- Crear componentes nuevos.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- `rm -rf` de directorios grandes.
- Editar `.env*` o aflojar RLS.
- DROP TABLE, DROP COLUMN, TRUNCATE, DELETE FROM sin WHERE acotado.
- Borrar la tabla `plan_indications` o cualquier código relacionado a
  ella DENTRO de cada plan (PDF, HTML compartible). Solo se elimina la
  TAB del perfil del paciente, no el feature de indicaciones por plan.
- Tocar `apps/web/components/dashboard/consultations/*` (otro flujo,
  intacto).
- Tocar `apps/web/components/landing/*`.
- Tocar el plan builder (`apps/web/components/dashboard/plan-builder/*`).

### Reglas de avance:
- Avanza por el backlog **en orden**, commit por tarea
  (`refactor(perfil-l2):`, `feat(estilo-vida):`, `feat(habitos-alim):`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro. Sin voseo.

## VELOCIDAD MÁXIMA

- Batch bash con `&&`.
- Reads paralelos cuando exploras archivos.
- Una pasada por feature (server action + componente + UI juntos).
- No re-leer archivos ya leídos en sesión.
- Si build falla 2 veces, marca 🟡 y sigue.

## SELF-HEALING

- `pnpm typecheck` falla: 2 intentos máximo, después 🟡 Bloqueada.
- Si necesitas una migración nueva, usa el siguiente correlativo libre
  (verificar `ls supabase/migrations/`).
- Nunca esperes >2 min sin progreso.

---

## BACKLOG (en orden)

### Lote A — Datos personales como franja ancha con inline-edit (puntos 1+2) (2 commits)

1. **Refactor del card "Datos personales" a franja ancha con
   inline-edit**.
   - Archivo: `apps/web/components/dashboard/patients/ficha-clinica-summary.tsx`
     (o donde sea que esté la tab Ficha clínica con el card "Datos
     personales"; verificar primero).
   - El card debe ocupar el **ancho completo** del contenido principal
     (no medio ancho como ahora). Layout sugerido: grid de 3 o 4
     columnas con los campos.
   - **Campos visibles** (solo estos, en este orden):
     - Edad (derivado de birth_date, format "42 años")
     - Género (M/F/Otro)
     - Fecha de nacimiento (formato dd/mm/aaaa)
     - Teléfono
     - Email
     - Ocupación
     - **Origen** (era "Fuente", renombrar la label en UI)
   - **Eliminar del card**: Objetivo, Peso objetivo. (El objetivo se
     ve y se edita desde el card "Objetivo" del Resumen, que ya
     existe.)
   - **Inline-edit por campo** (sin botón Editar). Cada valor es
     clickeable. Click → entra en modo edit (input/select inline) con
     Save / Cancel.
     - Edad → al clickear, abre el editor de fecha de nacimiento (porque
       edad es derivada). Como fecha de nacimiento es **clínicamente
       sensible**, Save dispara `<ConfirmDialog />` "¿Modificar este
       campo?".
     - Fecha de nacimiento → usar el `<DateInput />` del Lote anterior
       (auto-mask + selector de año) + `<ConfirmDialog />` al guardar.
     - Género → select M/F/Otro. Save directo + toast.
     - Teléfono → input con validación PE (+51). Save directo + toast.
     - Email → input type email. Save directo + toast.
     - Ocupación → input text. Save directo + toast.
     - Origen → input text (free form). Save directo + toast.
   - El card "Salud" actual (Alergias / Condiciones médicas /
     Medicamentos) baja debajo de Datos Personales, ocupando el ancho
     completo o dividido con Perfil deportivo / Preferencias alimentarias
     según convenga.
   - **NO toques** el card "Perfil deportivo" (mantiene su botón Editar
     + modal porque sus 6 campos son interdependientes — bloque 2 NO
     replica ese patrón en otros cards).

2. **Inline-edit + ConfirmDialog en cards clínicos sensibles**.
   - Aplicar el mismo patrón inline a los cards de la tab Ficha
     clínica EXCEPTO Perfil deportivo. Los campos clínicos sensibles
     (Alergias, Condiciones médicas, Medicamentos) usan inline pero
     disparan `<ConfirmDialog />` ("¿Modificar este campo?") antes de
     persistir, para evitar cambios accidentales.
   - Componente reusable: `<InlineEditField />` (ya descrito en el
     prompt anterior `PROMPT-form-paciente-pulido.md`). Si ese lote ya
     terminó y el componente existe, reusarlo. Si no, crearlo siguiendo
     las specs de ese prompt.
   - Aplicar a:
     - **Salud**: Alergias (textarea), Condiciones médicas (textarea),
       Medicamentos (textarea). Los 3 inline + ConfirmDialog.
     - Cualquier otro card que quede en Ficha clínica con campos
       clínicos.
   - **Perfil deportivo**: NO tocar. Mantiene su botón "Editar" + modal
     (los 6 campos son interdependientes y conviene editarlos juntos).
   - **FFQ**: NO tocar (vive en sub-tab propia de "Hábitos alimenticios"
     porque tiene 50+ preguntas estructuradas).

**Verificación Lote A**:
- Tab Ficha clínica muestra Datos personales como franja ancha arriba
  con 7 campos inline-editables.
- Click en Email → modo edit inline → guardar → toast "Guardado" SIN
  confirm dialog.
- Click en Fecha de nacimiento → modo edit con `<DateInput />` →
  guardar → "¿Modificar este campo?" → confirmar → guardado + toast.
- Click en Alergias → modo edit textarea → guardar → "¿Modificar
  este campo?" → confirmar → guardado + toast.
- Perfil deportivo mantiene su botón "Editar" + modal sin cambios.
- `pnpm typecheck` verde.

---

### Lote B — Tab nueva "Estilo de vida" (punto 4) (2 commits)

3. **Página y tab "Estilo de vida"**.
   - Crear ruta:
     `apps/web/app/(dashboard)/dashboard/patients/[id]/estilo-vida/page.tsx`.
   - Agregar la tab al `patient-tabs.tsx` entre "Ficha clínica" y
     "Mediciones".
   - Contenido: card único o cards segmentados con los campos:
     - **Nivel de estrés** (1-5, slider o select).
       Columna BD: `patients.stress_level` (existe desde 0066).
     - **Nivel de actividad física** (sedentario / ligero / moderado /
       activo / muy activo).
       Columna BD: `patients.activity_level`.
     - **Deporte / actividad** (text libre, ej. "CrossFit", "Running",
       "Sin actividad"). NO existe columna específica — usar la nueva
       columna `patients.sport_activity` (migración 0081).
     - **Horas de sueño** (numeric 0-12, slider o input).
       Columna BD: `patients.sleep_hours`.
     - **Calidad de sueño** (1-5, slider).
       Columna BD: `patients.sleep_quality`.
     - **Consumo de alcohol** (nunca / ocasional / semanal / frecuente
       / diario).
       Columna BD: `patients.alcohol_frequency`.
     - **Consumo de tabaco** (nunca / ocasional / diario).
       Columna BD: `patients.tobacco_frequency`.
     - **Suplementos actuales** (text libre o lista). Columna existente:
       `patients.supplements_authorized` (de 0007) — usar esa.
   - **Edición inline universal** campo por campo (reusar el patrón del
     Lote A). NO botón "Editar" + modal. Save directo + toast para todos
     los campos (ninguno es clínicamente sensible).

4. **Migración `0081_patient_sport_activity.sql`** (aditiva).
   ```sql
   alter table public.patients
     add column if not exists sport_activity text;
   comment on column public.patients.sport_activity is
     'Texto libre describiendo deporte/actividad principal del paciente';
   ```

**Verificación Lote B**:
- Tab "Estilo de vida" aparece entre Ficha clínica y Mediciones.
- Llenar los 8 campos → guardar → reload → datos persistidos.
- `pnpm typecheck` verde.

---

### Lote C — Tab nueva "Hábitos alimenticios" (puntos 3+5) (3 commits)

5. **Tab "Hábitos alimenticios"** entre "Ficha clínica" y "Mediciones"
   (después de "Estilo de vida" del bloque B).
   - Crear ruta:
     `apps/web/app/(dashboard)/dashboard/patients/[id]/habitos-alimenticios/page.tsx`.
   - Agregar al `patient-tabs.tsx`.
   - La tab tiene 2 secciones internas (sub-tabs o accordion):
     - **Preferencias** (movida desde Ficha clínica) con **inline-edit
       universal** (sin botón Editar, save directo + toast):
       - Le gustan (textarea / chips)
       - No le gustan (textarea / chips)
       - Restricciones (textarea)
     - **FFQ - Frecuencia de consumo** (heredado de la tab FFQ que se
       elimina):
       - Mantener la lógica completa de las preguntas estructuradas con
         frecuencias por grupo de alimento.
       - Usar la misma data + migraciones que la tab FFQ actual
         (probablemente `migration 0058`).
       - La tab nueva renderea exactamente lo mismo, solo cambia la ruta
         y se anida bajo "Hábitos alimenticios".

6. **Mover el card "Preferencias alimentarias" fuera de Ficha clínica**.
   - En `ficha-clinica-summary.tsx`: eliminar el card "Preferencias
     alimentarias" (Le gustan / No le gustan).
   - El card sigue funcionando dentro de "Hábitos alimenticios"
     (sub-tab Preferencias).

7. **Eliminar la tab FFQ standalone**.
   - Sacar la entrada "FFQ" de `patient-tabs.tsx`.
   - El componente `ffq-view.tsx` se reutiliza dentro de
     "Hábitos alimenticios" → NO lo borres, solo se mueve.
   - La ruta vieja `/patients/[id]/ffq` (si existe) → redirect 308 a
     `/patients/[id]/habitos-alimenticios?seccion=ffq` para no romper
     bookmarks.

**Verificación Lote C**:
- Tab "Hábitos alimenticios" aparece en patient-tabs (después de
  Estilo de vida, antes de Mediciones).
- Sub-tab Preferencias muestra Le gustan / No le gustan editables.
- Sub-tab FFQ muestra el mismo flujo del FFQ original.
- Tab "FFQ" ya no aparece.
- Visitar `/patients/<id>/ffq` redirecciona a habitos-alimenticios.

---

### Lote D — Fix recorte visual del card sticky lateral (1 commit)

8. **Recortar el lado izquierdo del card sticky del paciente** para que
   no asome cuando se hace scroll.
   - Síntoma visual: cuando haces scroll en el perfil de Catalina o
     Lucio, el card lateral izquierdo (`<PatientProfileCard />` que
     contiene avatar + nombre + badges + tel + "Armar plan" + "Agendar"
     + "Importar de Almendra") se mantiene sticky. Pero su **borde /
     marco izquierdo asoma fuera del área de tabs**, produciendo un
     pequeño rectángulo blanco que sobresale del page layout y se ve
     mal (referencia: screenshot que pasó Bruno).
   - Es solo un fix CSS pequeño, NO tocar fondo de tabs ni z-index ni
     ninguna otra cosa. Solo recortar el lado izquierdo del card.
   - Archivos a revisar:
     - `apps/web/components/dashboard/patients/patient-profile-card.tsx`
       (componente del card)
     - `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
       (el wrapper sticky alrededor del card en el riel izquierdo)
   - Fix posibles (probar en orden, escoger el que funcione mejor):
     a. Reducir el `padding-left` del page layout del perfil para que
        el card no asome.
     b. Agregar `overflow-x: hidden` al contenedor padre del riel
        sticky.
     c. Ajustar el ancho (`w-`) o margin-left (`-ml-N`) del card sticky
        para que el borde izquierdo coincida con el borde del page.
     d. Si el card tiene `border` por los 4 lados y solo el izquierdo
        molesta, sacar `border-l-0` o reducir el margin/padding del
        contenedor.
   - **No cambies**:
     - Fondo de las tabs sticky (queda como está).
     - Z-index de las tabs ni del card.
     - Comportamiento sticky del card (sigue sticky).
     - Cualquier otro componente del perfil.

**Verificación Lote D**:
- Hacer scroll en el perfil de Catalina o Lucio (desktop).
- El card lateral izquierdo se mantiene sticky pero **su borde izquierdo
  NO asoma fuera del page layout**.
- Comparar con la situación previa: el rectángulo blanco que sobresalía
  por la izquierda ya no aparece.
- Resto del layout intacto (tabs, contenido, FAB, badges).

---

### Lote E — Eliminar tab "Indicaciones" del perfil (punto 6) (1 commit)

9. **Quitar tab "Indicaciones" del `patient-tabs.tsx`**.
   - Solo la **entrada de tab** y la **ruta `/patients/[id]/indicaciones`**
     se eliminan.
   - **NO toques**:
     - La tabla `plan_indications` en BD.
     - El componente que muestra indicaciones dentro de cada plan
       (PDF, HTML compartible).
     - Migraciones existentes.
   - Si la ruta `/patients/[id]/indicaciones/page.tsx` existe, eliminarla.
     Si tiene componente standalone solo usado por esa página,
     eliminarlo también.
   - Si existía un link a esa ruta desde algún otro lado, removerlo
     o redirigirlo al plan correspondiente.

**Verificación Lote D**:
- Tab "Indicaciones" no aparece en el perfil del paciente.
- Las indicaciones siguen funcionando dentro de cada plan (PDF se
  genera con sus indicaciones, HTML compartible las muestra).

---

## Anti-patrones técnicos

- No envolver `redirect()` ni `revalidatePath()` en `try/catch`.
- No usar `NEXT_PUBLIC_` para secretos.
- No commitear `.env*`.
- No DROP nada. Una columna nueva en `patients` (sport_activity, 0081)
  es aditiva.
- Un bloque del backlog = uno o más commits coherentes. No mezclar
  bloques en el mismo commit.
- Castellano peruano neutro siempre.

## Verificación final

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual:
   - Tab Ficha clínica: Datos personales como franja ancha con
     inline-edit funcional. Botón "Editar" en cada card.
   - Tab Estilo de vida visible y editable.
   - Tab Hábitos alimenticios visible con sub-tabs Preferencias + FFQ.
   - Tab FFQ ya no aparece.
   - Tab Indicaciones ya no aparece.
   - Migración 0081 lista para aplicar.

## REPORTE FINAL

Al terminar imprime:

```markdown
# Resumen del lote — Perfil paciente Lote 2

## Tareas completadas (con commits)
- ✅ Lote A bloque N — <hash> <título>
- ...

## Tareas bloqueadas
- 🟡 Lote X bloque Y — <razón>

## Migraciones para aplicar (Bruno corre en Supabase SQL Editor)
1. `0081_patient_sport_activity.sql` — columna sport_activity en patients

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente (Bruno hace manual)
- Aplicar migración 0081 en Supabase.
- Verificar visualmente el perfil de un paciente real (Catalina o Lucio).
- <otros items>

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
