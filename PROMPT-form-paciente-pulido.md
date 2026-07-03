# Prompt para Claude Code — Pulido form paciente + edición inline + fecha (TURBO)

> **Cómo usar (modo turbo):**
> 1. **Antes**: árbol git limpio. Lo último pusheado es el fix de "Últimas notas"
>    en `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`.
> 2. **Cierra** sesiones activas de Claude Code (Ctrl+C dos veces).
> 3. **Re-lanza con bypass**:
>    ```
>    claude --dangerously-skip-permissions
>    ```
> 4. Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. **Déjalo correr**. Estimado: 1.5-2.5 horas.
>
> ⚠️ Bypass activo. Guardarraíles abajo. Recovery vía `git revert`.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro peruano, sin voseo, sin argentinismos**.
Sigue siempre `CLAUDE.md` y `/docs/handoff-context.md`.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd
git branch --show-current
git log --oneline -10
git status -s
pnpm typecheck
```

Tienes que estar en `main` con árbol limpio y typecheck verde antes de
empezar.

Si ves commits que ya hicieron parte de este backlog (`fix(perfil):`,
`refactor(patient-form):`, `feat(inline-edit):`), continúa desde donde
quedaste, no reinicies.

## Contexto

Bruno auditó el perfil del paciente y el form de crear/editar paciente y
detectó 5 issues que arreglar en este lote:

1. **Datos del perfil son solo de lectura** — no se pueden editar inline.
   Quiere edición inline con confirmación de "¿seguro que quieres
   modificar?" para evitar accidentes.
2. **Fecha de nacimiento manual no auto-formatea**. Tipeás `12031997`
   y queda igual (debería convertir a `12/03/1997` automáticamente).
3. **Date picker solo permite navegar mes a mes**. Para alguien nacido
   en 1985, hay que hacer 30+ clicks. Falta selector rápido de año.
4. **Form de paciente muestra datos antropométricos** (Peso inicial,
   Altura, Peso objetivo, Motivación). Eso NO va ahí — la antropometría
   tiene su propia tab. El form solo debería mostrar campos de identidad
   + ajustes técnicos.
5. **Form de paciente muestra sección "Salud y seguro" con Alergias /
   Condiciones médicas / Medicamentos / Le gustan / No le gustan**.
   Eso tampoco va ahí — se modifica en la consulta (anamnesis) o en su
   sección específica. Solo dejar "Tipo de seguro" como ajuste
   administrativo.

## MODO TURBO — sin pedir permiso, salvo lo verdaderamente destructivo

Tienes `--dangerously-skip-permissions` activo.

### ✅ HAZ sin preguntar:
- Ediciones, refactors, divisiones de archivos en sub-componentes.
- `git add <files>`, `git commit -m`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `mkdir`, `ls`, `cat`, `grep`, `find`.
- Crear server actions nuevas si son necesarias para inline-edit.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- `rm -rf` de directorios grandes.
- Editar `.env*` o aflojar RLS.
- DROP, TRUNCATE, DELETE FROM sin WHERE acotado.
- Borrar columnas existentes de `patients` (todo es aditivo o no-op).
- Tocar `apps/web/components/landing/*`, `apps/web/components/dashboard/consultations/*`,
  el plan builder, o la tab Antropometría.

### Reglas de avance:
- Avanza por el backlog **en orden**, commit por tarea
  (`fix(patient-form):`, `feat(perfil-inline-edit):`, `feat(date-picker):`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro. Sin voseo.

## VELOCIDAD MÁXIMA

- Batch bash con `&&`.
- Reads paralelos cuando exploras archivos.
- Una pasada por feature (server action + componente + UI juntos).
- No re-leer lo que ya leíste en sesión.
- Si build falla 2 veces, marca 🟡 y sigue.

---

## BACKLOG (en orden)

### Lote A — Limpieza form de paciente (puntos 4 y 5) (2 commits)

1. **Quitar datos antropométricos del form de paciente**.
   - Archivo: `apps/web/components/dashboard/patients/patient-form.tsx`.
   - Eliminar la sección **"Datos antropométricos"** completa:
     - Peso inicial (kg)
     - Altura (cm)
     - Peso objetivo (kg)
     - Motivación (0-10)
   - Esos campos se llenan en Mediciones / Antropometría (otra tab).
   - **Mantener** los chips de Objetivos (esos son ajuste de paciente,
     no antropometría).
   - **Importante**: NO borrar las columnas de la BD. Solo se quita
     del form. Las columnas (`initial_weight_kg`, `target_weight_kg`,
     `height_cm`, `motivation_score`) siguen existiendo y se llenan
     desde otras pantallas.
   - Actualizar la `actions.ts` correspondiente si lee esos campos del
     FormData: dejar de leerlos pero NO romper si vienen (graceful no-op).

2. **Limpiar sección "Salud y seguro" del form de paciente**.
   - En el mismo `patient-form.tsx`.
   - Eliminar del form:
     - **Alergias** (textarea) → vive en anamnesis (consulta)
     - **Condiciones médicas** (textarea) → vive en anamnesis
     - **Medicamentos** (textarea) → vive en anamnesis
     - **Le gustan** (textarea) → vive en preferencias alimentarias
     - **No le gustan** (textarea) → vive en preferencias alimentarias
   - **Mantener únicamente**: **Tipo de seguro** (es un ajuste
     administrativo, no clínico).
   - Misma regla: NO borrar columnas de BD. Los datos pre-existentes
     quedan, pero ya no se editan desde acá. Se editan desde la
     consulta o la tab Ficha clínica.
   - Si lo de "Le gustan / No le gustan" usa columnas `food_preferences`
     y `food_dislikes`, dejalas como están en BD.

**Verificación Lote A**: crear paciente nuevo → form muestra solo
identidad + objetivos chips + tipo de seguro. Editar paciente existente
→ idem.

---

### Lote B — Auto-mask de fecha + selector de año (puntos 2 y 3) (1 commit)

3. **Componente `<DateInput />` con máscara de fecha y selector
   rápido de año**.
   - Archivo nuevo:
     `apps/web/components/ui/date-input.tsx`.
   - Comportamiento:
     - El input es `<input type="text">` con máscara: al escribir
       `12031997` (8 dígitos) se transforma automáticamente a
       `12/03/1997`. Funciona también con guiones: `12-03-1997` lo
       respeta. Y con formato ISO `1997-03-12` lo respeta también
       (auto-detecta cuál escribió por el largo de los primeros
       dígitos).
     - Validación: si no es una fecha válida cuando termina de tipear,
       muestra error rojo debajo: "Fecha inválida. Usa dd/mm/aaaa o
       aaaa-mm-dd".
     - Al hacer blur, normaliza el valor a `aaaa-mm-dd` para enviarlo
       al backend (porque Postgres espera ISO).
     - Botón de calendar (📅) al lado abre un date picker custom o
       el nativo HTML5.
     - **El picker debe permitir saltar de año** rápidamente. Implementar
       click en el título "Junio 2026" → abre un grid de años (década
       actual con flechas de avance/retroceso por década). Click en
       un año → vuelve al mes de ese año.
     - Min/max configurables (default: min 1900, max hoy).
   - Reemplazar el input de `date_of_birth` en `patient-form.tsx` con
     este componente.

**Verificación Lote B**: tipear `12031997` se transforma a `12/03/1997`.
Tipear `1997-03-12` se respeta. Abrir el calendar y poder ir a 1985 en
menos de 4 clicks (mes → year picker → seleccionar 1985 → seleccionar
mes/día).

---

### Lote C — Edición inline desde el perfil con confirmación (punto 1)
(3 commits)

4. **Componente `<InlineEditField />` con confirmación**.
   - Archivo nuevo:
     `apps/web/components/dashboard/patients/inline-edit-field.tsx`.
   - Recibe props:
     - `label`: nombre del campo (ej. "Objetivo")
     - `value`: valor actual (string | null)
     - `placeholder`: para empty state ("—")
     - `onSave`: server action que recibe `(newValue: string | null)`
       y persiste
     - `type`: `"text"` | `"textarea"` | `"number"` | `"select"` |
       `"chips"` (selector múltiple)
     - `options?`: para type select/chips, lista de opciones
     - `validate?`: validador client-side opcional
   - Comportamiento:
     - Estado por defecto: muestra el valor (o `placeholder` si vacío).
     - Click en el valor → entra a modo edit (input/textarea/select
       inline).
     - Botones "Guardar" y "Cancelar" al lado del input en modo edit.
     - **Al hacer click en "Guardar"**, si el valor cambió, abre un
       `<ConfirmDialog />` (el componente que ya existe del Lote 6 UX,
       de migración a Almendra) con texto: **"¿Modificar este campo?"**
       y subtexto: **"Se actualizará '{label}' del paciente."**.
     - Confirmar → llama `onSave` → si éxito, exit edit mode + toast
       "Guardado".
     - Cancelar → vuelve al modo lectura sin cambios.
   - Estilo: cream theme v8, `border-border` en modo lectura sutil,
     `border-accent` en modo edit.

5. **Server actions de inline edit para campos del perfil**.
   - Archivo nuevo:
     `apps/web/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions.ts`.
   - Una acción genérica `updatePatientField(id, fieldName, newValue)`
     con allowlist de campos editables inline:
     - Identidad: `full_name`, `email`, `phone`, `whatsapp_number`,
       `birth_date`, `gender`, `occupation`, `document_type`,
       `document_number`, `civil_status`, `preferred_language`.
     - Ajustes: `body_fat_formula`, `lean_mass_formula`, `insurance_type`.
     - Objetivo: `goal`, `goals` (text[]), `goal_other`,
       `target_weight_kg`, `motivation_score`.
     - Empresa/origen: `referral_source`.
   - Cualquier campo NO listado → la action devuelve error "Campo no
     editable inline".
   - Validar tipos en cada caso (numeric, date ISO, text length max
     reasonable).
   - Al final del UPDATE: `revalidatePath('/dashboard/patients/' + id)`.

6. **Aplicar `<InlineEditField />` a las cards del perfil**.
   - En `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`:
     - Card "Objetivo": el campo `goalLabel` se vuelve editable
       (type chips con opciones predefinidas + "Otro").
     - Card "Ficha clínica · Resumen" → los campos: condiciones de salud
       (NO, eso viene de anamnesis), alimentos preferidos (NO, también
       anamnesis), evita/alergias (NO).
       **Solo hacer editable inline lo que es ajuste de paciente**, no
       clínico.
   - En el panel de datos personales (sidebar lateral): convertir cada
     línea en inline-edit:
     - Edad (derivado de birth_date) — el inline-edit abre el
       `<DateInput />` del Lote B.
     - Género (select M/F/Otro).
     - Teléfono / WhatsApp / Email.
   - El "Ver completa →" en Ficha clínica · Resumen → al hacer click,
     abre la tab Ficha clínica donde sí están todos los datos clínicos
     y son editables (los datos clínicos se editan en la consulta o en
     la tab Ficha clínica, no en el perfil de Resumen).

**Verificación Lote C**: en el perfil, click en "Objetivo" abre selector
de chips. Cambiar → "¿Modificar este campo?" → confirmar → guardado +
toast. Mismo flujo con teléfono y fecha de nacimiento. Si intentas
editar un campo no editable inline (ej. "Alergias"), no aparece el
indicador de edit (es solo lectura, redirige a "Ver completa →").

---

## Anti-patrones técnicos

- No envolver `redirect()` ni `revalidatePath()` en `try/catch`.
- No usar `NEXT_PUBLIC_` para secretos.
- No DROP de columnas. Los campos que sacas del form siguen existiendo
  en BD.
- Un cambio = un commit. No mezclar lotes.
- Castellano peruano neutro.

## Verificación final

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual:
   - Crear paciente nuevo: form muestra solo identidad + objetivos +
     tipo de seguro. No hay sección antropométrica ni "Salud y seguro
     completa".
   - Tipear `12031997` en fecha de nacimiento → se convierte a
     `12/03/1997`.
   - Abrir el calendar → poder ir a año 1985 en pocos clicks.
   - En el perfil de Catalina (o cualquier paciente existente): click
     en "Objetivo" → editar inline → "¿Modificar?" → confirmar →
     guardado.

## REPORTE FINAL

Al terminar imprime:

```markdown
# Resumen del lote — Pulido form paciente + inline edit

## Tareas completadas (con commits)
- ✅ Lote A bloque N — <hash> <título>
- ...

## Tareas bloqueadas
- 🟡 Lote X bloque Y — <razón>

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente
- <items>

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
