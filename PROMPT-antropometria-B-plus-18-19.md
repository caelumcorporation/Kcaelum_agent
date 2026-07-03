# PROMPT — Antropometría Lote B + Bug #18 borrar mediciones + Bug #19 upload galería (TURBO)

> **Cómo usar (modo turbo):**
> 1. **Antes**: árbol git limpio. Lotes anteriores pusheados (última
>    prod está con autoguardado universal + PDF mediciones con gráficos).
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. Relanza: `claude --dangerously-skip-permissions`
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Estimado: **5-7h** (Lote B es 4-6h + bloques 6 y 7 = 1h extra).
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits frecuentes.
>
> **Spec visual obligatoria del Lote B:**
> `docs/reference/mockups/kcaelum-antropometria-lote3-v4.html`
>
> **Scope de este prompt:**
> - **Bloques 1-5 (Lote B)**: construir la tabla unificada de Antropometría
>   que nunca se implementó (regresión de scope detectada el 26 jun).
>   Reemplaza `AntropometriaComparativa` (146 líneas, vista plana) por la
>   versión v4 del mockup con secciones colapsables + multi-columna +
>   inline-edit + semántica clínica + selector de fórmula con cards.
>   Incluye los 3 bloques pendientes del lote 3.5 (re-derivar
>   `body_fat_percent`, recálculo retroactivo, toggle "Editar pasadas").
> - **Bloque 6 (Bug #18)**: botón borrar en cada columna de la nueva tabla,
>   reusando `deleteMeasurement` que ya existe.
> - **Bloque 7 (Bug #19)**: diagnosticar y fixear el upload de imagen en
>   galería (no se puede subir hoy). Puede requerir cambios en RLS,
>   Storage bucket, o server action — dependiendo de la causa raíz.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en castellano neutro peruano, sin voseo, sin argentinismos.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

**Contexto:** la tab Antropometría del perfil del paciente sigue mostrando
una versión plana del componente `AntropometriaComparativa` (146 líneas).
El mockup v4 define una tabla unificada con 5 secciones colapsables, edit
inline por celda, flechas semánticas, popups con fórmula, selector de
fórmula con cards. Este lote la construye.

**Spec visual obligatoria:**
`docs/reference/mockups/kcaelum-antropometria-lote3-v4.html`. **Si hay
ambigüedad entre este prompt y el mockup, gana el mockup.**

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd && git branch --show-current && git log --oneline -10 && git status -s && pnpm typecheck
```

Tienes que estar en `main` con árbol limpio, typecheck verde, y el Lote A
ya pusheado.

Si ves commits que ya hicieron parte de este backlog
(`feat(tabla-unificada):`, `feat(higher-is-better):`, `feat(toggle-pasadas):`,
`feat(recalculo-retroactivo):`), continúa desde donde quedaste.

## MODO TURBO — guardarraíles

### ✅ HAZ sin preguntar:
- Reemplazar el componente `AntropometriaComparativa` completo o crear
  v2 al lado.
- Crear componentes nuevos en `apps/web/components/dashboard/antropometria/`.
- Crear archivo nuevo `lib/anthropometry/indicator-meta.ts`.
- Server actions nuevas para inline-edit + cambio de fórmula con
  recálculo retroactivo.
- `git add <files>`, `git commit`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- DROP TABLE/COLUMN, TRUNCATE, DELETE FROM sin WHERE.
- Cambiar fórmulas en `lib/anthropometry/calculations.ts`, `body-fat.ts`,
  `muscle-mass.ts`, `somatotype.ts` (validadas con referencias académicas).
- Cambiar queries existentes que rompan el flujo de
  `saveConsultationMeasurement` (lo usa la consulta).
- Tocar `apps/web/components/dashboard/consultations/*` o plan builder.

### Reglas de avance:
- Commit por bloque (`feat(tabla-unificada): bloque N - ...`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro siempre.

---

## BACKLOG (en orden)

### Bloque 1 · `lib/anthropometry/indicator-meta.ts` (fuente de verdad)

Crear archivo nuevo con el mapa `INDICATOR_META`:

```ts
export type IndicatorKey =
  | "weight_kg" | "body_fat_percent" | "bmi" | "height_cm"
  | "waist_cm" | "hip_cm" | "ica" | "icc"
  | "fat_mass_kg" | "fat_free_mass_kg" | "lean_body_mass_kg"
  | "residual_mass_kg" | "body_water_total_kg"
  | "ideal_weight_kg" | "somatotype"
  | "tricep_mm" | "bicep_mm" | "subscapular_mm" | "suprailiac_mm"
  | "abdominal_mm" | "thigh_mm"
  | "axilar_medial_skinfold_mm" | "muslo_medial_skinfold_mm"
  | "torax_skinfold_mm";

export type IndicatorMeta = {
  label: string;
  /** true = subir es deseable, false = bajar es deseable, null = neutro */
  higherIsBetter: boolean | null;
  unit?: string;
  /** Sección de la tabla unificada donde se renderea. */
  section: "basicas" | "perimetros" | "pliegues" | "diametros" | "indices";
  /** true si es derivado (read-only) o false si es base (editable). */
  isDerived: boolean;
};

export const INDICATOR_META: Record<IndicatorKey, IndicatorMeta> = {
  // BÁSICAS (4)
  weight_kg:        { label: "Peso",       higherIsBetter: false, unit: "kg",    section: "basicas",    isDerived: false },
  body_fat_percent: { label: "% Grasa",    higherIsBetter: false, unit: "%",     section: "basicas",    isDerived: false },
  bmi:              { label: "IMC",        higherIsBetter: false, unit: "kg/m²", section: "basicas",    isDerived: true },
  height_cm:        { label: "Talla",      higherIsBetter: null,  unit: "cm",    section: "basicas",    isDerived: false },
  // PERÍMETROS (8 + opcionales que existan en BD)
  waist_cm:         { label: "Cintura",         higherIsBetter: false, unit: "cm", section: "perimetros", isDerived: false },
  hip_cm:           { label: "Cadera",          higherIsBetter: null,  unit: "cm", section: "perimetros", isDerived: false },
  // ... agregar resto (brazo relajado/contraído, pantorrilla, muslo, cuello, pecho)
  // PLIEGUES (9 ISAK)
  tricep_mm:        { label: "Tricipital",      higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  bicep_mm:         { label: "Bicipital",       higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  subscapular_mm:   { label: "Subescapular",    higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  suprailiac_mm:    { label: "Suprailíaco",     higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  abdominal_mm:     { label: "Abdominal",       higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  thigh_mm:         { label: "Muslo",           higherIsBetter: false, unit: "mm", section: "pliegues",   isDerived: false },
  axilar_medial_skinfold_mm: { label: "Axilar medial", higherIsBetter: false, unit: "mm", section: "pliegues", isDerived: false },
  muslo_medial_skinfold_mm:  { label: "Muslo medial",  higherIsBetter: false, unit: "mm", section: "pliegues", isDerived: false },
  torax_skinfold_mm:         { label: "Tórax",         higherIsBetter: false, unit: "mm", section: "pliegues", isDerived: false },
  // DIÁMETROS (3) - verificar nombres exactos en BD
  // ...
  // ÍNDICES Y DERIVADOS
  ica:                 { label: "ICA (cintura/talla)",  higherIsBetter: false, section: "indices", isDerived: true },
  icc:                 { label: "ICC (cintura/cadera)", higherIsBetter: false, section: "indices", isDerived: true },
  fat_mass_kg:         { label: "Masa grasa",           higherIsBetter: false, unit: "kg", section: "indices", isDerived: true },
  fat_free_mass_kg:    { label: "Masa libre grasa",     higherIsBetter: true,  unit: "kg", section: "indices", isDerived: true },
  lean_body_mass_kg:   { label: "Masa magra",           higherIsBetter: true,  unit: "kg", section: "indices", isDerived: true },
  residual_mass_kg:    { label: "Masa residual",        higherIsBetter: null,  unit: "kg", section: "indices", isDerived: true },
  body_water_total_kg: { label: "Agua corporal",        higherIsBetter: null,  unit: "kg", section: "indices", isDerived: true },
  ideal_weight_kg:     { label: "Peso ideal",           higherIsBetter: null,  unit: "kg", section: "indices", isDerived: true },
  somatotype:          { label: "Somatotipo H-C",       higherIsBetter: null,            section: "indices", isDerived: true },
};
```

Helper exportable:
```ts
export function arrowState(
  delta: number,
  key: IndicatorKey,
): "good" | "bad" | "neutral" {
  const meta = INDICATOR_META[key];
  if (delta === 0 || meta.higherIsBetter === null) return "neutral";
  return (delta > 0) === meta.higherIsBetter ? "good" : "bad";
}
```

**Verificación bloque 1:** archivo creado, exportado, tipado correcto.

---

### Bloque 2 · Componente nuevo `<AntropometriaTablaUnificada>`

**Archivo nuevo:** `apps/web/components/dashboard/antropometria/antropometria-tabla-unificada.tsx`.

Estructura según mockup v4:

```tsx
type Props = {
  patientId: string;
  measurements: Measurement[]; // ordenadas desc por measured_at
  patient: { sex: "M" | "F"; age_years: number; body_fat_formula: string; lean_mass_formula: string };
};
```

- **Toolbar arriba:**
  - Toggle `<Resumida | Completa>` (default Resumida).
  - Botón global `🔒 Editar medidas pasadas` / `🔓 Bloquear medidas pasadas`.
- **Tabla:** 1 columna de indicador + N columnas de mediciones (default
  últimas 3, configurable; máximo 5-7 según viewport).
- **5 secciones colapsables** (`section-head` clickeable con chevron):
  - 📏 BÁSICAS (4 indicadores) — abierta por default.
  - 📐 PERÍMETROS (variable, lo que exista en BD).
  - 🤏 PLIEGUES (9 sitios ISAK).
  - 🦴 DIÁMETROS ÓSEOS (3).
  - 📊 ÍNDICES Y DERIVADOS — abierta por default.
- **Modo Resumida:** solo BÁSICAS + ÍNDICES expandidas. Modo Completa:
  todas expandidas.
- **Fila por indicador:**
  - Label con chevron ▶ expandible.
  - Mini-chip de fórmula activa al lado de los derivados que dependen
    de selector (`% Grasa Yuhasz`, `Masa magra Boer`, etc.).
  - Tooltip `i` opcional con fórmula breve.
  - Valor por cada columna de medición:
    - Si `isDerived === false` Y celda nueva (<7 días) → editable inline.
    - Si `isDerived === false` Y celda vieja (>7 días) → bloqueada
      hasta que se active el toggle global.
    - Si `isDerived === true` → siempre read-only, estilo cursiva muted.
  - Flecha ▲▼● con color según `arrowState(delta, key)` (verde/rojo/gris).
  - Tag al final de la última columna:
    - Clasificación clínica (verde/ámbar/rojo) si aplica.
    - Tag neutral (cream-soft + ink-muted) para descriptores sin juicio.
- **Detalle expandido por fila** (al click en chevron):
  - Grid 2 cols.
  - Izquierda: SVG inline con evolución longitudinal + línea de referencia
    clínica.
  - Derecha: badge clinical + texto explicativo + escalera de rangos +
    análisis específico + footer académico.

**Verificación bloque 2:** componente compila, renderea con datos de
ejemplo, secciones colapsables funcionan, modo Resumida/Completa cambia
visibilidad.

---

### Bloque 3 · Inline-edit + server action `updateMeasurementField`

**Archivo:** `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/inline-edit-actions.ts`
(verificar si ya existe del lote anterior; si sí, **extender**, no
duplicar).

#### 3.1 — Server action
- `updateMeasurementField(patientId, measurementId, field, newValue)`.
- Allowlist de campos editables (los que tengan `isDerived: false` en
  `INDICATOR_META`).
- Validación de tipo (numérico, rango razonable).
- UPDATE en `measurements`.
- **Si el field editado es un pliegue ISAK:**
  - Leer `patients.body_fat_formula` del paciente.
  - Invocar la función correspondiente de
    `lib/anthropometry/body-fat.ts` (`calculateYuhasz`,
    `calculateJacksonPollock3`, etc.).
  - Si devuelve valor → UPDATE `body_fat_percent` en el mismo row.
  - Si devuelve null (faltan pliegues) → dejar sin cambio.
- **Después de cualquier UPDATE de base, recalcular derivados 0079**
  (fat_mass_kg, fat_free_mass_kg, ica, icc, etc.) reusando el helper
  `computeAnthroDerived` que ya existe.
- `revalidatePath('/dashboard/patients/' + patientId)`.

#### 3.2 — UI inline-edit
- En la celda editable: click → input contenteditable → Enter/blur →
  llama a la action → toast "✓ Guardado · recalculando…" → después de
  respuesta server: toast "✓ Derivados recalculados".
- Durante la espera del server, las celdas de derivados de ese row entran
  en estado `recalc` (opacity 0.5 + animación `⋯`).

#### 3.3 — Toggle "Editar medidas pasadas"
- Estado client-side: `unlockOld: boolean` (default false). NO persiste.
- Botón global en toolbar: visualmente cambia 🔒 ↔ 🔓 + bg ámbar cuando
  está on.
- Si `unlockOld === false`: celdas viejas (>7 días) no entran en edit
  al click; muestran toast "Activa 'Editar medidas pasadas' para
  modificar mediciones de más de 7 días".
- Si `unlockOld === true`: celdas viejas se ven con borde `var(--warn)` +
  bg `var(--warn-tint)` + edit directo.
- **No mostrar modal confirm por celda** — el gesto consciente de activar
  el toggle es la salvaguarda.
- Header de columnas viejas muestra 🔒/🔓 según el estado.

**Verificación bloque 3:** editar un pliegue → ver toast + % grasa
recalculado + derivados refrescados. Toggle bloquea/desbloquea mediciones
viejas correctamente.

---

### Bloque 4 · Recálculo retroactivo al cambiar fórmula

**Archivo:** crear `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/formula-actions.ts`
o anexar al `inline-edit-actions.ts`.

Server actions:

```ts
export async function changePatientBodyFatFormula(
  patientId: string,
  newFormula: PatientBodyFatFormula,
): Promise<{ recalculated: number; skipped: number }> { ... }

export async function changePatientLeanMassFormula(
  patientId: string,
  newFormula: PatientLeanMassFormula,
): Promise<{ recalculated: number; skipped: number }> { ... }
```

Flujo de `changePatientBodyFatFormula`:
1. UPDATE `patients.body_fat_formula = newFormula`.
2. SELECT all `measurements` del paciente.
3. Para cada uno: invocar la fórmula con los pliegues disponibles.
4. Si devuelve valor → UPDATE `body_fat_percent` + recalcular derivados
   0079.
5. Si devuelve null (faltan pliegues) → contar como "skipped".
6. `revalidatePath`.
7. Devolver `{ recalculated, skipped }`.

**Integración con `<FormulaSelector>`** (componente existente):
- Al confirmar cambio de fórmula → llama a la action.
- Mientras corre: loader "Recalculando N mediciones…".
- Al terminar: toast "Fórmula actualizada · N mediciones recalculadas ·
  M sin cambio por falta de pliegues".

**Verificación bloque 4:** cambiar de Yuhasz a Jackson-Pollock 7 →
loader → toast → todas las mediciones del paciente muestran nuevos
valores.

---

### Bloque 5 · Integrar `<AntropometriaTablaUnificada>` en el perfil

**Archivo:** `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
línea ~1297.

- Cambiar el import:
  ```ts
  // Antes:
  import { AntropometriaComparativa } from "@/components/dashboard/antropometria/antropometria-comparativa";
  // Después:
  import { AntropometriaTablaUnificada } from "@/components/dashboard/antropometria/antropometria-tabla-unificada";
  ```
- Cambiar el render:
  ```tsx
  <AntropometriaTablaUnificada
    patientId={id}
    measurements={measurements}
    patient={{ sex, age_years, body_fat_formula, lean_mass_formula }}
  />
  ```
- **No eliminar `antropometria-comparativa.tsx`** todavía — dejarlo en el
  repo por si hay que rollback rápido. Eliminar en commit aparte después
  de validación visual exitosa.

**Verificación bloque 5:** entrar al perfil de Catalina/Lucio → tab
Antropometría → ver tabla nueva con secciones colapsables.

---

### Bloque 6 · 🗑️ Botón "Borrar" en cada fila de mediciones (Bug #18)

**Contexto:** la server action `deleteMeasurement(patientId, measurementId)`
YA EXISTE en `apps/web/app/(dashboard)/dashboard/patients/[id]/actions.ts`
línea 437 y se usa desde `/measurements/page.tsx` línea 278 y
`/measurements/[measurementId]/page.tsx` línea 156. Pero **NO existe en la
tab Antropometría del perfil**, que es donde Bruno espera encontrarla.

**Fix:**
1. En el componente nuevo `<AntropometriaTablaUnificada>` (bloque 2 de
   este lote), agregar por cada columna de fecha en el `thead` un botón
   pequeño (ícono papelera) que dispara `deleteMeasurement(patientId, m.id)`.
2. Antes de borrar, mostrar `<ConfirmDialog>` con texto:
   > "¿Borrar esta medición del {fecha}?"
   > "Se eliminará permanentemente. Los derivados y gráficos de evolución
   > se recalcularán sin este dato."
3. Si el usuario confirma → llama la action → toast "Medición eliminada"
   → revalidatePath para actualizar la tabla.
4. **Estilo del botón:** ícono papelera (`lucide-react` Trash2) muy chico
   (12px), color `ink-faint`, hover a `err`. NO destaca — es acción
   destructiva pero disponible.
5. **Ubicación exacta:** en el `<th>` de cada fecha, DESPUÉS del texto de
   la fecha (`24-JUN.  🗑`). O como fila extra al pie de cada columna
   con solo el ícono. Priorizar la primera opción.

**Verificación bloque 6:**
- Click en 🗑 de una columna → confirm dialog → confirmar → columna
  desaparece + gráficos se re-renderean sin ese punto + toast.
- Cancel del dialog → nada pasa.
- Si es la única medición del paciente → dialog más explícito "Esta es la
  única medición del paciente. ¿Continuar?".

---

### Bloque 7 · 🖼️ Fix upload de imagen en galería (Bug #19)

**Contexto:** desde el PDF de bugs de Bruno, "no se puede subir la
imagen" en la galería del perfil (tab Galería). El componente
`GalleryView` en `apps/web/components/dashboard/patients/gallery-view.tsx`
tiene el drop zone + input file + botón Subir + form con etiqueta /
fecha / descripción. El handler `handleFiles` llama a `uploadAction`
prop, que en `page.tsx` es `uploadImageAction`. Pero NO funciona en
producción.

**Diagnóstico requerido:**
1. Correr el flujo en localhost con DevTools abierto:
   - Abrir perfil de un paciente → tab Galería.
   - Arrastrar una imagen o click en el drop zone → seleccionar archivo.
   - Llenar etiqueta + fecha + descripción.
   - Click "Subir".
   - Ver Console y Network tab.
2. **Hipótesis a chequear en orden:**
   - **RLS de la tabla `patient_images`** (migración 0063) bloquea el
     insert. Verificar policies con SELECT/INSERT/UPDATE por `professional_id`.
   - **Storage bucket** de Supabase mal configurado. Verificar que
     existe el bucket (probablemente `patient-images` o similar) y que
     tiene policies que permitan al profesional autenticado subir a la
     carpeta del paciente.
   - **Server action `uploadImageAction`** con un bug (validación,
     path del bucket, mime type, etc). Buscar en `page.tsx` la
     definición y ver cómo procesa el FormData.
   - **CORS** de Supabase Storage si el upload es directo desde el
     browser (no debería ser el caso, va via server action).
   - **Falta migración**: si la tabla `patient_images` no está creada
     en la BD activa, cualquier insert falla con 42P01 (relation does
     not exist).
   - **Tamaño de archivo**: si Vercel tiene límite de body 4.5MB para
     server actions y la imagen es más grande, falla silenciosamente.

**Fix esperado:**
Dependiendo de la causa raíz:
- Si es RLS: escribir migración nueva con policies correctas.
- Si es bucket: crear el bucket + policies en Supabase (documentar cómo
  para Bruno).
- Si es server action: fixear el código.
- Si es tamaño: implementar upload directo al bucket con signed URL
  (cambio más grande, considerar diferir a otro lote si es esto).

**Verificación bloque 7:**
- Subir una imagen JPG < 4MB con etiqueta "progreso" → toast "Imagen
  subida" → aparece en la galería del paciente.
- Subir varias imágenes de una → todas se procesan.
- Intentar subir un PDF (no permitido) → error claro "Solo JPG / PNG /
  WEBP".

Si el diagnóstico revela una causa de infra (bucket / RLS / migración
faltante) que requiere acción manual de Bruno en Supabase, DETENER el
lote y reportar al usuario con instrucciones exactas de qué crear en
qué panel. NO inventar migraciones que dropean nada. Todo aditivo.

---

## Pendientes para próximo lote (NO implementar acá)

Documentar en `docs/handoff-context.md`:
- **Mobile**: el patrón card-vertical para la tabla unificada cuando el
  viewport es chico (la tabla N-columnas no sobrevive a mobile).
- **Talla / IMC con chevron + detalle**: hoy se renderean sin detalle
  expandible (porque no varían mucho), pero IMC merece su escalera de
  rangos por consistencia.
- **Eliminar `antropometria-comparativa.tsx`** del repo después de N
  semanas de validación exitosa del componente nuevo.

---

## Verificación final — criterio de "hecho"

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual en producción tras push:
   - Tab Antropometría muestra tabla unificada con 5 secciones colapsables.
   - Toggle Resumida/Completa funciona.
   - Click en valor numérico (no derivado) entra en edit; Enter guarda;
     derivados recalculan.
   - Editar pliegue → `body_fat_percent` cambia.
   - Cambiar fórmula desde `<FormulaSelector>` → loader + toast + recálculo
     retroactivo de todas las mediciones del paciente.
   - Toggle "Editar medidas pasadas" bloquea/desbloquea correctamente.
   - Flechas tienen color por deseabilidad clínica (masa magra ▼ es ROJA,
     masa grasa ▼ es VERDE).
   - Sticky thead al scrollear vista Completa.
   - **Bloque 6:** click en 🗑 de una columna → confirm → medición borrada
     + gráficos re-renderean.
   - **Bloque 7:** subir imagen en galería funciona (o si es infra,
     reportar a Bruno con instrucciones).
6. `grep -rE "#B45309|#1F6F7E" apps/web/components/dashboard/antropometria/`
   devuelve 0 (no quedan colores espurios).

## REPORTE FINAL

```markdown
# Resumen del lote — Tabla unificada Antropometría v4

## Tareas completadas (con commits)
- ✅ Bloque 1 — <hash> indicator-meta + arrowState helper
- ✅ Bloque 2 — <hash> AntropometriaTablaUnificada componente nuevo
- ✅ Bloque 3 — <hash> updateMeasurementField extendida + toggle pasadas
- ✅ Bloque 4 — <hash> recálculo retroactivo al cambiar fórmula
- ✅ Bloque 5 — <hash> integrar nuevo componente en perfil
- ✅ Bloque 6 — <hash> botón borrar mediciones en tabla del perfil (Bug #18)
- ✅ Bloque 7 — <hash> fix upload de imagen en galería (Bug #19)

## Tareas bloqueadas
- 🟡 <si hubo>

## Decisiones documentadas
- `docs/handoff-context.md`: pendientes mobile + talla/IMC detalle +
  eliminar antropometria-comparativa.tsx legacy

## Lo que quedó pendiente
- Mobile (card vertical pattern)
- Talla / IMC con chevron + detalle
- Eliminación de legacy `antropometria-comparativa.tsx` tras validación

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
