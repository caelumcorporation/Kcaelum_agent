# Prompt para Claude Code — Lote 15 bugs/features de Consulta + Ficha Paciente (TURBO)

> **Cómo usar (modo turbo):**
> 1. **Antes**: commitea o stashea cualquier diff pendiente. Árbol limpio.
>    En tu disco hay un `actions.ts` truncado sin commitear — corré primero
>    `git checkout HEAD -- "apps/web/app/(dashboard)/dashboard/consultations/actions.ts"`
>    para restaurarlo, sino el typecheck de CC va a fallar de entrada.
> 2. **Cierra** cualquier sesión activa de Claude Code (Ctrl+C dos veces).
> 3. **Re-lanza con bypass de permisos**:
>    ```
>    claude --dangerously-skip-permissions
>    ```
> 4. Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. **Déjalo correr sin atender**. No te va a pedir permiso por edits ni
>    comandos comunes. Solo se detiene en operaciones destructivas (DROP,
>    DELETE, reset --hard, push --force, rm -rf masivo).
>
> ⚠️ **Riesgo del bypass**: Claude Code puede ejecutar cualquier comando sin
> aprobación previa. Los guardarraíles viven dentro del prompt (abajo). Si algo
> sale mal, todo es recuperable vía `git revert` (commits frecuentes son clave).
>
> **Migraciones a aplicar al final** (cuando CC termine, hazlo en Supabase SQL
> Editor en orden): `0072`, `0073`, opcional `0074`, opcional `0075`.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro peruano, sin voseo, sin argentinismos**.
Sigue siempre `CLAUDE.md` y `/docs/`. Lee también
`/docs/handoff-context.md` antes de empezar para entender el contexto.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

Ejecuta estos dos comandos PRIMERO y procesa lo que devuelvan:

```
git log --oneline -15
git status -s
```

Si ves commits que ya hicieron parte de este backlog (mensajes que comienzan
con `fix(consulta):`, `feat(consulta):`, `feat(paciente): tareas`, etc. y que
mencionan los bugs de este lote), **NO reinicies**. Identifica en qué
bloque/tarea quedó la sesión anterior y **continúa desde la siguiente tarea
pendiente**. No re-apliques migraciones ya hechas, no re-crees archivos ya
existentes.

Si el árbol tiene cambios sin commitear que reconoces como parte de una
tarea anterior, **commitéalos primero** con un mensaje apropiado y después
continúa.

Si ves que `apps/web/app/(dashboard)/dashboard/consultations/actions.ts`
tiene menos de 900 líneas (el archivo completo tiene 945), restáuralo:
`git checkout HEAD -- "apps/web/app/(dashboard)/dashboard/consultations/actions.ts"`

## Contexto

Bruno hizo varias consultas reales hoy con pacientes (Catalina Martínez y
Lucio Valencia) y detectó 15 bugs/features pendientes en el flujo de
**Consultas** y **Ficha del Paciente**. La data ya se persiste correctamente
en Supabase (verificado: `consultations.internal_notes`,
`consultations.anamnesis_text`, `consultations.steps_completed`,
`measurements` reciben los datos vía autosave + save-on-step). El problema
es que el **lector** (perfil del paciente y tab "Anteriores" del panel de
notas) NO está renderizando esa data. Es decir, la mayoría de "bugs de
data perdida" son en realidad bugs de lectura/propagación.

Este lote tiene 4 sub-lotes ordenados por prioridad. Avanzá en orden,
commiteando por tarea, sin pedir permiso entre commits.

## MODO TURBO — sin pedir permiso, salvo lo verdaderamente destructivo

Tienes `--dangerously-skip-permissions` activo. Eso significa que el sistema
NO te pedirá confirmación para ejecutar comandos. **PERO el contenido de
este prompt sigue siendo la autoridad sobre qué SÍ y qué NO hacer.**

### ✅ HAZ sin preguntar:
- Ediciones de archivos, creación, refactors.
- `git add <files>`, `git commit -m "..."`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm lint`.
- `npx <cualquier>`, `mkdir`, `ls`, `cat`, `head`, `tail`, `grep`, `find`.
- Crear migraciones nuevas (que SON aditivas e idempotentes).
- Documentar decisiones ambiguas en `docs/handoff-context.md` y seguir.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE (a pesar del bypass):
- `git reset --hard`, `git push --force`, `git rebase` que reescriba historia.
- `git push origin main --force` o cualquier push destructivo.
- `rm -rf` de directorios grandes (más de 3 archivos).
- Editar `.env*` para agregar/quitar/modificar secretos.
- Aflojar políticas RLS o eliminarlas.
- `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM <tabla>` sin WHERE
  muy acotado.
- Cualquier llamada a APIs externas que cueste dinero (Anthropic gasto
  grande, pagos reales, envío de SMS/email masivo).
- Tocar `apps/web/components/landing/*` (estable, no relacionado).
- Tocar el plan builder (estamos en otro lote para eso).
- Cualquier cosa irreversible que no se deshaga con un solo `git revert`.

Para detenerte: imprime una sección clara `## ⛔ NECESITO TU CONFIRMACIÓN`
explicando qué quieres hacer y por qué, luego *espera*. NO ejecutes y pidas
perdón después.

### Reglas de avance:
- Avanza por el backlog **en orden, sin pedir permiso por cada edición**.
- Después de cada tarea: `pnpm typecheck`, fix breaks, **commit por tarea**
  con mensaje claro (`fix(consulta): ...` / `feat(paciente): ...`). No
  `git add .`; solo los archivos de esa tarea.
- Si una decisión es ambigua, elige la opción estándar peruana clínica,
  documenta en `docs/handoff-context.md` y sigue.
- Castellano neutro peruano. Nunca voseo, nunca "vos", "tenés", "che", etc.

## VELOCIDAD MÁXIMA — patrones obligatorios

- **Batch bash**: combina comandos relacionados con `&&` en una sola
  invocación. Ej: `cd apps/web && pnpm typecheck && cd ../.. && git add
  <files> && git commit -m "..."`.
- **Batch git**: NUNCA hagas single-file `git add` + `git commit` cuando
  puedes agruparlos. Usa `git add <archivos en una sola línea>`.
- **Reads paralelos**: si necesitas leer 3+ archivos para entender contexto,
  pídelos en UNA sola batch de Read tools, no secuenciales.
- **Una sola pasada de migración + código**: NO crees la migración en un
  commit, el código que la usa en otro, los tests en un tercero. Agrupa
  por feature coherente (migración + código + UI en mismo commit cuando
  son del mismo bug).
- **No re-leer archivos que ya leíste** en esta sesión, salvo que hayan
  cambiado.
- **Commits descriptivos en una línea** — no escribas commit messages de 5
  párrafos para un commit chico.
- **Si una build/test falla**: reintenta una vez con análisis del error. Si
  falla igual, marca la tarea como bloqueada y sigue con las siguientes
  que sean independientes. No te quedes loop infinito en una sola.

## SELF-HEALING

- Si `pnpm typecheck` falla: analiza el error, intenta arreglar, retest.
  Máximo 2 intentos por tarea. Si después de 2 intentos no logras,
  documenta la tarea como "🟡 Bloqueada por: <razón>", commitea lo que
  tengas estable, y sigue con la siguiente tarea independiente.
- Si una migración crea conflicto (probablemente porque ya se aplicó):
  renombra con el siguiente número correlativo libre, ajusta el código
  que la referencia.
- Si la red falla (npm install timeout): reintenta 1 vez con delay corto.
  Si falla de nuevo, marca tarea como bloqueada y sigue.
- **Nunca te quedes esperando**. Si una operación toma >2 min sin
  progreso, cancélala y sigue.

---

## Backlog (en orden)

### Lote A — Bloqueantes de propagación / lectura (bugs #4, #5, #6, #9)

**Hallazgo importante**: estos 4 bugs comparten causa. La data SÍ se guarda
en `consultations.internal_notes`, `consultations.anamnesis_text`, en la
tabla `measurements` y en los campos canónicos de `patients` (vía
`persistFirstConsult`, migración 0066). El bug es que el perfil del
paciente y el tab "Anteriores" no la leen / muestran.

1. **[bug #5 + #9] Reparar tab "Anteriores" del panel de notas**.
   - Archivo: `apps/web/components/dashboard/consultations/notes-panel.tsx`.
   - El tab "Anteriores" debe listar las consultas **completed** previas
     del paciente (excluyendo la consulta en curso) ordenadas por
     `completed_at desc`. Para cada una mostrar: fecha, tipo
     (`virtual`/`presencial`/`domicilio`/`cuestionario`), primer renglón
     visible de `internal_notes`, primer renglón de `anamnesis_text`,
     y un acordeón expandible con el contenido completo de ambos campos.
   - Importante: NO confundir `internal_notes` con
     `first_visit_motivo`. Son campos distintos. El motivo va en su propia
     fila destacada arriba del acordeón si la consulta tiene
     `is_first_visit = true`.
   - Si la fila tiene `length(internal_notes) = 0` y
     `length(anamnesis_text) = 0`, mostrar placeholder "Sin notas
     registradas en esta consulta" en lugar de mostrar la consulta vacía
     sin contexto.

2. **[bug #6] Vista de notas históricas en el perfil del paciente (riel
   derecho o tab dedicado)**.
   - Archivo a auditar primero:
     `apps/web/components/dashboard/patients/notes-timeline.tsx`.
   - Si el componente existe pero no se renderiza, conectarlo en
     `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx` dentro
     de la tab apropiada de `patient-tabs.tsx`.
   - Debe consultar `consultations` filtradas por `patient_id` con
     `status = 'completed'`, ordenadas por `completed_at desc`. Para cada
     una un "card" con: fecha relativa ("hace 2 horas"), tipo de consulta,
     `internal_notes` truncado a 200 chars con "Ver más" expandible,
     `anamnesis_text` igual, mediciones tomadas (si hay row en
     `measurements` cercana a `started_at`).
   - Estilo: cream theme v8, cards `border border-border bg-surface
     rounded-2xl p-6`, separadores `border-border`.

3. **[bug #4] Propagación de data de consulta al perfil**.
   - Auditar `apps/web/components/dashboard/patients/patient-snapshot.tsx`
     y `ficha-clinica-summary.tsx`. La primera consulta debe propagar a
     `patients.first_visit_motivo`, `medical_history`, `allergies`,
     `current_medications`, `surgeries`, `family_history`,
     `typical_meals`, `dietary_preferences`, `food_restrictions`,
     `hydration_liters`, `sleep_hours`, `activity_level` (todas estas
     columnas existen por migración 0066). Verificar que `persistFirstConsult`
     en `apps/web/app/(dashboard)/dashboard/consultations/actions.ts`
     realmente está escribiendo esos campos y que el lector los muestra.
   - Si el reader del perfil no los muestra, agregar las secciones
     correspondientes a la ficha clínica y a patient-snapshot.

**Verificación Lote A**:
- Entrar al perfil de Catalina Martínez (consulta de hoy hace ~2h) y de
  Lucio Valencia (hace ~1h). Las notas y anamnesis que escribió Bruno
  deben aparecer en el tab "Anteriores" del panel y en el timeline del
  perfil.
- `pnpm typecheck` verde.
- Commit: `fix(consulta): tab "Anteriores" lee notas históricas
  (consultations.internal_notes + anamnesis_text) por consulta completed`.

---

### Lote B — Cálculo automático + Altura (bugs #1, #2-IMC, #7, #8)

4. **[bug #1] Campo Altura en el paso de mediciones de la consulta**.
   - Archivo: paso 2 del workspace de consultas. Buscar dónde se renderizan
     los campos `BASIC_NUMERIC` + `ANTHRO_NUMERIC` (definidos en
     `consultations/actions.ts`). Agregar `height_cm` al `BASIC_NUMERIC`
     y a la UI del paso de mediciones si no está.
   - Layout: junto a "Peso (kg)" en la primera fila.

5. **[bug #2 IMC] IMC se calcula automáticamente al llenar peso + altura**.
   - En el formulario de mediciones del paso 2, agregar `useMemo` o
     `useEffect` que calcule `imc = peso_kg / (altura_m ** 2)` y lo
     muestre como texto read-only debajo del par peso/altura, con badge
     de clasificación OMS (bajo peso <18.5, normal 18.5-24.9, sobrepeso
     25-29.9, obesidad ≥30).
   - El IMC NO se guarda como columna separada; se deriva al renderizar.
     Pero el perfil del paciente (`patient-snapshot.tsx`) ya muestra IMC
     calculado — verificar que use la última `measurements` row con
     `height_cm` y `weight_kg` no nulos.

6. **[bug #7] % Grasa y Masa Muscular se autocalculan al llenar pliegues**.
   - En el paso de mediciones, cuando el profesional llena los 6 pliegues
     ISAK (`tricep_mm`, `bicep_mm`, `subscapular_mm`, `suprailiac_mm`,
     `abdominal_mm`, `thigh_mm`), calcular `body_fat_pct` y `muscle_mass_kg`
     en tiempo real y rellenar esos inputs (que ya existen).
   - Fórmula default: **Yuhasz** (Σ6 pliegues × 0.1051 + 2.585 para hombres,
     × 0.1548 + 3.580 para mujeres). Documenta en
     `apps/web/lib/anthropometry/body-fat.ts` la fórmula y unit tests
     básicos.
   - El cálculo se hace con un `useMemo` watching los pliegues. El profe
     puede sobrescribir manualmente el valor calculado.
   - Si el sexo del paciente no está cargado, mostrar warning "Falta
     definir sexo del paciente para calcular % grasa".

7. **[bug #8] Selector de fórmula de % grasa por paciente**.
   - Migración nueva `supabase/migrations/0072_patient_body_fat_formula.sql`
     (aditiva, idempotente):
     ```sql
     alter table public.patients
       add column if not exists body_fat_formula text
       check (body_fat_formula in ('yuhasz','durnin_womersley','jackson_pollock_3','jackson_pollock_7','faulkner','carter'))
       default 'yuhasz';
     ```
   - En la ficha del paciente (form de edición), agregar un select bajo
     "Configuración antropométrica" con las 6 opciones. Default `yuhasz`.
   - En el módulo de cálculo (`lib/anthropometry/body-fat.ts`), implementar
     las 6 fórmulas. Soportar las distintas combinaciones de pliegues
     (algunas usan 3, otras 4, otras 6, otras 7).
   - El paso de mediciones lee `patient.body_fat_formula` y aplica esa.

**Verificación Lote B**:
- Llenar peso y altura → IMC aparece debajo con badge OMS.
- Llenar 6 pliegues → % grasa y masa muscular se autocompletan.
- Cambiar `body_fat_formula` en el perfil → próxima consulta usa esa
  fórmula.
- `pnpm typecheck` verde.

---

### Lote C — UX form refactor (bugs #10, #11, #12, #13, #14, #15)

8. **[bug #14] Fecha de nacimiento permite tipeo manual**.
   - Archivo: `apps/web/components/dashboard/patients/patient-form.tsx`
     (o donde sea que esté el input de `date_of_birth`).
   - Reemplazar el `<input type="date">` puro por un componente combinado:
     `<input type="text" pattern="\\d{4}-\\d{2}-\\d{2}">` con máscara
     manual + un botón "📅" al lado que abre el date-picker nativo. Permitir
     tipear `1995-10-03` directo.
   - Validar el formato al onBlur. Si inválido, mostrar error pero no
     bloquear el submit hasta que envíe.

9. **[bug #15] Objetivos del paciente como chips con lista predefinida**.
   - Archivo: form de paciente donde está el campo "Objetivo" (actualmente
     puede ser text input o textarea).
   - Reemplazar por un grupo de chips/badges seleccionables con esta lista:
     - Bajar peso
     - Ganar peso
     - Ganar masa muscular
     - Mejorar rendimiento deportivo
     - Mejorar relación con la comida
     - Mejorar composición corporal
     - Manejar condición clínica (diabetes, hipertensión, etc.)
     - Educación nutricional
     - Otro (al seleccionar muestra `<input>` de texto libre)
   - Permitir selección múltiple (algunos pacientes tienen 2 objetivos).
   - Persistencia: hoy `patients.goal` es probablemente un enum o text
     único. Cambiar a `goals text[]` vía migración aditiva si no existe ya:
     ```sql
     alter table public.patients
       add column if not exists goals text[] default '{}';
     alter table public.patients
       add column if not exists goal_other text;
     ```
     Mantener `goal` (legacy) por compat. El lector usa `goals` si está
     poblado, sino cae a `goal`.

10. **[bug #10] Sección "¿Por qué viene a consulta?" más compacta**.
    - Archivo: `apps/web/components/dashboard/consultations/first-consult-anamnesis.tsx`.
    - El campo `first_visit_motivo` actualmente es un textarea grande.
      Reducir a un `<input type="text">` (single line) o textarea de max 2
      filas. Es un campo corto: el detalle va a las notas / historia médica.

11. **[bug #11] Historia médica reorganizada**.
    - En el mismo `first-consult-anamnesis.tsx`:
      - Reducir el textarea de **medicamentos actuales** a 2-3 filas.
      - Agregar un campo nuevo **"Historia médica"** (textarea 4-5 filas,
        texto libre) que persiste en `patients.medical_history` (la
        columna ya existe).
      - Reordenar: motivo → historia médica → medicamentos → alergias →
        cirugías → antecedentes familiares.

12. **[bug #12] Alergias con casilla de contexto**.
    - En `first-consult-anamnesis.tsx`, junto al campo `allergies`,
      agregar `allergies_context` textarea pequeño (2-3 filas) para
      detalles: intolerancias específicas, severidad, reacciones, etc.
    - Migración aditiva si la columna no existe (revisar primero la
      migración 0066). Si no existe:
      ```sql
      alter table public.patients
        add column if not exists allergies_context text;
      ```
    - Si ya existe alguna columna similar (ej. `allergies_details`),
      reutilizarla.

13. **[bug #13] Cirugías textarea más chica**.
    - En `first-consult-anamnesis.tsx`, reducir el textarea de
      `surgeries` a 2-3 filas.

**Verificación Lote C**:
- Crear paciente nuevo: probar tipear fecha `1995-10-03` directo en el
  input. Debe aceptar.
- Probar seleccionar 2 chips de objetivos + chip "Otro" con texto.
- En primera consulta de un paciente nuevo: layout reordenado, campos con
  tamaños apropiados, casilla de contexto de alergias funcional.
- `pnpm typecheck` verde.

---

### Lote D — Feature nueva: Tareas flotantes en el workspace de consulta (bug #3)

**Contexto importante**: las "Tareas" NO van en el perfil del paciente
como tab nueva. Van **dentro del panel flotante de notas de la consulta
en curso** (`apps/web/components/dashboard/consultations/notes-panel.tsx`),
debajo de la sección de notas. Son DOS casillas separadas:

1. **"Tareas para el paciente"** — lo que se asigna al paciente para
   trabajar en casa entre consultas (hábitos, mediciones, hidratación,
   etc.).
2. **"Tareas para el nutricionista"** — recordatorios para el profesional
   (revisar examen, llamar al paciente, ajustar plan, etc.).

Comportamiento:
- Cada casilla es un `<textarea>` con autoguardado debounced (igual que
  `internal_notes`) y **auto-numeración**: al presionar Enter dentro del
  textarea, si la línea no está vacía, inserta `\n{N}.- ` donde N es el
  siguiente número correlativo (1.-, 2.-, 3.-...).
- Las casillas son parte del panel flotante de notas (no abre un modal).
  Heredan el mismo estilo y comportamiento de drag/flotación.

14. **Migración aditiva**: agregar dos columnas a `consultations`.
    - Archivo: nueva migración correlativa (probablemente `0074` o `0075`
      según los bugs anteriores; verificar `ls supabase/migrations/`).
    - SQL:
      ```sql
      -- Tareas estructuradas por consulta: una lista para el paciente
      -- (a ejecutar entre consultas) y otra para el profesional
      -- (recordatorios internos). Se almacenan como texto plano con
      -- numeración tipo "1.- foo\n2.- bar" para evolución simple a UI
      -- estructurada más adelante.
      alter table public.consultations
        add column if not exists tasks_patient text,
        add column if not exists tasks_professional text;
      ```

15. **UI: dos textareas con auto-numeración en `notes-panel.tsx`**.
    - Archivo: `apps/web/components/dashboard/consultations/notes-panel.tsx`.
    - Agregar debajo de la sección de notas actuales DOS bloques:
      - `<h4>Tareas para el paciente</h4>` + textarea
      - `<h4>Tareas para el nutricionista</h4>` + textarea
    - Cada textarea con:
      - Autoguardado debounced 800ms (replicar patrón del autosave actual
        de `internal_notes`).
      - Handler `onKeyDown` que intercepta Enter: si la línea actual NO
        está vacía y el cursor está al final, inserta `\n{N}.- ` donde N
        es el número correlativo. Calcular N escaneando las líneas
        previas que matchean `/^\d+\.\-/`. Si la línea actual está vacía,
        Enter funciona normal (permite líneas en blanco entre tareas).
      - Si el textarea está vacío y el usuario hace foco/empieza a tipear,
        prepoblar con `1.- ` automáticamente.
    - Persistencia: extender `saveConsultationNotes` o crear dos acciones
      nuevas `saveConsultationTasksPatient` y
      `saveConsultationTasksProfessional` en
      `apps/web/app/(dashboard)/dashboard/consultations/actions.ts`.
      Cada una hace `UPDATE consultations SET tasks_{patient|professional}
      = $1 WHERE id = $2`.

16. **Visualización en consultas anteriores** (tab "Anteriores" del Lote A).
    - Cuando una consulta completed tiene `tasks_patient` o
      `tasks_professional` no vacíos, mostrar esas listas formateadas
      junto al `internal_notes` y `anamnesis_text` en el card de la
      consulta histórica. Render con `whitespace-pre-line` para preservar
      el formato `1.- foo\n2.- bar`.

**Verificación Lote D**:
- Abrir una consulta en curso. Panel flotante muestra notas + dos
  textareas de tareas debajo.
- En "Tareas para el paciente" escribir "comer 3 frutas" + Enter. Debe
  insertar `\n2.- ` automáticamente. Escribir "caminar 30 min" + Enter →
  `\n3.- `. Cerrar el panel, reabrir → la data persistió.
- Idem en "Tareas para el nutricionista".
- Finalizar consulta, entrar al perfil del paciente → en el tab
  "Anteriores" o en el timeline, la consulta muestra las dos listas de
  tareas además de las notas y anamnesis.
- `pnpm typecheck` verde.

---

## Anti-patrones técnicos (no caer en estos)

- No envolver `redirect()` ni `revalidatePath()` en `try/catch` (Next 15
  los lanza como excepciones controladas).
- No usar `NEXT_PUBLIC_` para secretos.
- No commitear `.env*`.
- No DROP nada. Todas las migraciones son aditivas.
- Un bug = un commit (excepción: lote A bugs #4+#5+#6+#9 pueden ir en 1-3
  commits según convenga el diff, ya que comparten causa).
- No usar voseo argentino (`tenés`, `vos`, `che`, `pibe`, etc.). Castellano
  peruano neutro siempre.

## Migraciones a aplicar (al final, en orden)

Cuando termines, lístame las migraciones nuevas para que las aplique en
Supabase SQL Editor. Esperables:
- `0072_patient_body_fat_formula.sql` (bug #8)
- `0073_consultation_tasks.sql` (bug #3 — columnas `tasks_patient` y
  `tasks_professional` en `consultations`)
- Posiblemente `0074_patient_goals_array.sql` si decidiste agregar
  `goals text[]` y `goal_other text` para el bug #15.
- Posiblemente `0075_patient_allergies_context.sql` si la columna no
  existía para el bug #12.

Verifica primero el último número en `supabase/migrations/` antes de
asignar (actualmente la última es `0071_patient_is_athlete.sql`).

## Verificación final (antes de imprimir el REPORTE)

Corre estas verificaciones EN ORDEN antes de dar por terminado:

1. `pnpm typecheck` pasa sin errores.
2. `pnpm --filter web build` pasa sin errores.
3. `pnpm lint` sin warnings nuevos en archivos tocados.
4. `git status -s` está limpio (todo commiteado).
5. `git log --oneline -<N>` lista todos los commits del lote.

## REPORTE FINAL (extendido)

Al terminar el backlog (o quedarte sin tareas que puedas hacer), imprime
exactamente esto:

```markdown
# Resumen del lote — fix consultas batch 15

## Tareas completadas (con commits)
- ✅ Bug #X — <hash> <título del commit>
- ✅ Bug #Y — <hash> <título del commit>
- ...

## Tareas bloqueadas
- 🟡 Bug #Z — <razón> — <qué intentaste>

## Migraciones para aplicar (en orden, Bruno las corre en Supabase SQL Editor)
1. `0072_xxx.sql` — <qué hace>
2. `0073_xxx.sql` — <qué hace>
3. (opcional) `0074_xxx.sql` — <qué hace>

## Decisiones documentadas
- `docs/<archivo>.md`: <breve descripción>

## Lo que quedó pendiente (Bruno hace manual)
- Aplicar las migraciones de arriba en Supabase.
- Verificar visualmente en el perfil de Catalina y Lucio que las notas
  históricas aparecen tras desplegar.
- <otros>

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
