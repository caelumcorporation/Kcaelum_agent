# Prompt para Claude Code — Tab Antropometría Lote 3 (TURBO · v4)

> **Cómo usar (modo turbo):**
> 1. **Antes**: árbol git limpio. Los 2 lotes anteriores del perfil
>    (`PROMPT-form-paciente-pulido.md` y `PROMPT-perfil-lote2.md`)
>    deben haber terminado y estar pusheados a main. Verifica
>    `git log --oneline -5`.
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. **Re-lanza con bypass**:
>    ```
>    claude --dangerously-skip-permissions
>    ```
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. **Déjalo correr**. Estimado: 2-3 horas.
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Sin migraciones nuevas
> (todo lo que se usa ya está en BD).
>
> **Spec visual obligatoria**:
> `docs/reference/mockups/kcaelum-antropometria-lote3-v4.html`
>
> Este mockup fue iterado en Claude Design después del v3 e incluye
> las decisiones finales del producto (semántica clínica de flechas,
> tags neutrales para descriptores sin juicio clínico, acento único
> verde botánico en gráficos, sticky thead). **Si hay ambigüedad
> entre el texto del prompt y el mockup v4, gana el v4.**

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
(`feat(antropometria-l3):`, `feat(formula-info):`, `feat(mediciones-detalle):`),
continúa desde donde quedaste, no reinicies.

## Contexto

Bruno auditó la tab Antropometría / Mediciones del perfil del paciente
y detectó 5 issues. Todos giran alrededor de: dar más visibilidad a las
medidas tomadas, permitir editarlas, explicar las fórmulas usadas, y
hacer fácil cambiar la fórmula activa.

1. **Tabla "Mediciones" solo muestra resumen** (Fecha, Peso, % Grasa,
   Cintura, Detalles, Origen, Acciones). Bruno quiere ver el detalle
   COMPLETO por fila (todos los pliegues, perímetros, diámetros,
   índices calculados).
2. **Solo se muestran 6 pliegues** (tricipital, bicipital, subescapular,
   suprailíaco, abdominal, muslo) pero ya hay 3 pliegues extra en BD
   por migración 0057 (axilar medial, muslo medial, tórax). Mostrarlos
   también.
3. **Inline-edit** en todas las medidas no derivadas. Las derivadas
   (IMC, ICA, ICC, masas calculadas) son read-only y se recalculan al
   editar las bases.
4. **Cada indicador derivado** (IMC, ICA, ICC, masa grasa, etc.) debe
   tener un **popup con tooltip** que muestre:
   - Las medidas BASE que componen el indicador
   - La fórmula matemática usada (con referencia académica)
   - Una breve explicación clínica de qué significa el indicador
5. **Selector visual de fórmula** de **% de grasa** y **masa muscular**
   con cards descriptivas: nombre, descripción, pliegues requeridos,
   para qué tipo de paciente sirve. Hoy es solo un dropdown sin
   contexto.

Decisiones cerradas con Bruno (después de iterar mockup en Claude Design — v4):

**Spec visual obligatoria**: `docs/reference/mockups/kcaelum-antropometria-lote3-v4.html`
(este es el más reciente y refleja todas las decisiones. Los v1, v2, v3
existen como referencia histórica pero **gana siempre el v4**).

- **Tabla unificada** (fusión Mediciones + Comparativa): una sola tabla
  que reemplaza a las dos actuales. Columnas: indicador + últimas N
  mediciones (default 3, expandible).
- **Secciones colapsables** con 5 grupos:
  - 📏 BÁSICAS (4) — abierta por default
  - 📐 PERÍMETROS (8) — cerrada
  - 🤏 PLIEGUES (9 ISAK) — cerrada
  - 🦴 DIÁMETROS ÓSEOS (3) — cerrada
  - 📊 ÍNDICES Y DERIVADOS — abierta por default
  Cada section-head con badge de cuenta ("8 medidas", "9 sitios ISAK").
- **Toggle "Resumida / Completa"** en toolbar. Resumida = solo BÁSICAS
  e ÍNDICES expandidos. Completa = todas las secciones expandidas.
- **Inline-edit por valor**: click en valor numérico (no derivado) →
  input inline → Enter/blur → toast "✓ Guardado · recalculando…".
- **Edit histórico con safeguard**:
  - Mediciones de los últimos 7 días: edit directo sin confirm.
  - Mediciones de >7 días: confirm modal "¿Editar medición histórica?
    Va a recalcular derivados retroactivos."
  - Botón global "🔒 Editar medidas pasadas" en toolbar: al activarse
    desbloquea todas las celdas viejas con border ámbar, sin confirm
    individual. Botón pasa a "🔓 Bloquear medidas pasadas" cuando está
    activo.
- **Recálculo de derivados con feedback**:
  - Al editar valor base → toast "✓ Guardado · recalculando…"
  - Derivados (read-only) entran en estado `recalc`: opacity 0.5 +
    animación `⋯` lateral
  - Después de respuesta del server → opacity 1 con nuevos valores +
    toast "✓ Derivados recalculados".
- **Detalle expandido por fila** (click en chevron ▶ del indicador):
  grid 2 cols. Izquierda: SVG nativo con evolución longitudinal +
  línea de referencia clínica + footer con Máx/Mín/Δ/Ritmo. Derecha:
  badge clinical + texto explicativo con referencias (OMS/AND/ACSM/
  ISAK/ARGOREF) + escalera de rangos con dots de color + análisis
  específico del paciente + footer ref académica.
- **Tooltips `i` hover** (desktop) / tap (mobile) en indicadores
  derivados: fórmula + medidas usadas + significado clínico.
- **Selector de fórmula**: cards comparables (NO dropdown). 6 opciones
  para `body_fat_formula`, 7 para `lean_mass_formula`. Cada card con
  nombre + autor + descripción + chips de pliegues requeridos + "mejor
  para" + status verde "● Cumple" o ámbar "⚠ Faltan…". Click → confirm
  → recalcula TODAS las mediciones del paciente.
- **Tags clínicos vs neutrales** (decisión v4, crítica):
  - `.tag.ok` / `.tag.warn` / `.tag.err`: **solo** para clasificaciones
    clínicas explícitas ("normal", "saludable", "vigilancia", "riesgo",
    "fitness", "<80cm OK").
  - `.tag.neutral`: para descriptores SIN juicio clínico (porcentajes
    relativos, percentiles, categorías morfológicas). Ejemplos:
    `−4% vs inicial`, `P50`, `50.8 %` (agua corporal), `20.9 %` (masa
    residual), `Mesomorfo`.
  - **No abusar de colores**: si el dato es solo informativo, va neutral.
- **Semántica clínica en flechas ▲▼** (decisión v4, crítica):
  - El color de la flecha NO depende de la dirección numérica, depende
    de la **deseabilidad clínica** del cambio.
  - Clases nuevas: `.arrow-good` (verde) y `.arrow-bad` (rojo).
  - Ejemplos:
    - Masa grasa ▼ → `arrow-good` (bajar grasa es bueno)
    - Masa libre de grasa ▼ → `arrow-bad` (bajar masa magra es malo)
    - Masa magra Boer ▼ → `arrow-bad`
    - Peso ▼ en paciente con objetivo "bajar peso" → contextual (sin
      flecha de color, dejar `arrow-flat` o `neutral` y solo el tag
      `−4% vs inicial` como descriptor)
    - Agua corporal ▼ → `arrow-flat` (cambio neutro sin contexto claro)
    - ICC ▼ → `arrow-good` (bajar ICC es bueno)
  - Cuando no haya contexto clínico claro, usar `.arrow-flat` (gris).
- **Acento único verde botánico** en gráficos (decisión v4):
  - El gradient del área de los gráficos siempre es verde botánico
    `#1F4E3D` con opacity 0.2-0.25. **NO usar ámbar** para áreas
    decorativas.
  - El ámbar se reserva SOLO para:
    1. Líneas de referencia clínica de umbral ("25% Sobrepeso (F)",
       "0.85 vigilancia", etc.)
    2. Estado de modo "Editar medidas pasadas" (border + fondo de
       celdas desbloqueadas).
  - El rojo (`--err`) solo para arrow-bad y tags de error/alerta.
- **Sticky thead** en la tabla comparativa: los headers de columna
  (fechas) quedan visibles al hacer scroll dentro de la tabla.
  `position:sticky; top:0; z-index:5`.
- **nowrap en celdas numéricas**: `.row td:not(:first-child)` con
  `white-space:nowrap` para que valores numéricos no se rompan en 2
  líneas.
- **Mini-chip de fórmula activa** al lado del label de derivados que
  dependen de selector: `% Grasa Yuhasz`, `Masa magra Boer`, `Masa
  residual ISAK`, `Agua corporal Watson`, `Peso ideal Lorentz`.
  Estilo: `background:rgba(31,78,61,.08); color:var(--accent);
  font-size:9px; padding:1px 5px; border-radius:4px`.
- **Sin migraciones nuevas**. Toda la data ya está en BD (0057 trae los
  3 pliegues extra, 0079 trae derivados cacheados, 0080 trae
  somatotipo).

## MODO TURBO — sin pedir permiso salvo lo destructivo

Tienes `--dangerously-skip-permissions` activo.

### ✅ HAZ sin preguntar:
- Ediciones, refactors, división en sub-componentes.
- `git add <files>`, `git commit`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `mkdir`, `ls`, `cat`, `grep`, `find`.
- Crear server actions para inline-edit de mediciones.
- Crear componentes nuevos (popups, selector de fórmula).
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- `rm -rf` de directorios grandes.
- Editar `.env*` o aflojar RLS.
- DROP TABLE, DROP COLUMN, TRUNCATE.
- Borrar columnas existentes (todo es aditivo o no-op).
- Tocar `apps/web/components/dashboard/consultations/*` (flujo
  consulta, no relacionado).
- Tocar `apps/web/components/landing/*`.
- Tocar el plan builder (`apps/web/components/dashboard/plan-builder/*`).
- Modificar `apps/web/lib/anthropometry/calculations.ts` excepto para
  agregar `formulaInfo` (campo con metadatos) — NO cambies fórmulas
  existentes ni constantes (están validadas con referencias ISAK/Watson/
  Boer del Lote v3).

### Reglas de avance:
- Avanza por el backlog **en orden**, commit por tarea
  (`feat(antropometria-l3):`, `feat(formula-info):`, `feat(mediciones-detalle):`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro. Sin voseo.

## VELOCIDAD MÁXIMA

- Batch bash con `&&`.
- Reads paralelos cuando exploras.
- Una pasada por feature.
- No re-leer lo ya leído en sesión.

## SELF-HEALING

- `pnpm typecheck` falla: 2 intentos máximo, después 🟡.
- Nunca esperes >2 min sin progreso.

---

## BACKLOG (en orden)

### Lote A — Tabla "Mediciones" expandible con detalle completo + 9 pliegues + inline-edit (puntos 1, 2, 3) (2 commits)

1. **Refactor de la tabla "Mediciones" con fila expandible**.
   - Archivo: la tabla actual de mediciones en el perfil
     (`apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
     o componente equivalente, verificar primero).
   - Cada fila de la tabla (Fecha · Peso · % Grasa · Cintura · Detalles
     · Origen · Acciones) tiene un **botón "Ver detalle"** (chevron ▼)
     al inicio de la fila.
   - Click en chevron → expande la fila para mostrar TODOS los campos
     de esa medición en un grid organizado por secciones:

     **Sección "Antropometría básica"**:
     - Peso (kg) — inline-edit
     - Talla (cm) — inline-edit (columna `height_cm`, migración 0073)
     - IMC — read-only (calculado de peso/talla)

     **Sección "Perímetros (cm)"**:
     - Cintura — inline-edit
     - Cadera — inline-edit
     - Brazo relajado — inline-edit
     - Brazo contraído — inline-edit
     - Pantorrilla — inline-edit
     - Muslo — inline-edit
     - Cuello — inline-edit
     - Pecho — inline-edit
     - Otros perímetros (cintura mínima, cadera máxima si existen en BD).

     **Sección "Pliegues cutáneos (mm)"** — **mostrar los 9 pliegues**:
     - Tricipital — inline-edit
     - Bicipital — inline-edit
     - Subescapular — inline-edit
     - Suprailíaco — inline-edit
     - Abdominal — inline-edit
     - Muslo — inline-edit
     - **Axilar medial** (migración 0057) — inline-edit
     - **Muslo medial** (migración 0057) — inline-edit
     - **Tórax** (migración 0057) — inline-edit

     **Sección "Diámetros óseos (cm)"** — migración 0017:
     - Húmero biepicondilar — inline-edit
     - Fémur biepicondilar — inline-edit
     - Muñeca — inline-edit (si está en BD)

     **Sección "Composición corporal (derivada, read-only)"**:
     - Masa grasa (kg) + % grasa
     - Masa libre de grasa (kg)
     - Masa magra (kg)
     - Masa residual (kg) + %
     - Agua corporal total (kg) + %
     - Peso ideal (kg)
     - Peso corregido (kg) (solo si IMC > 25)

     **Sección "Índices (derivados, read-only)"**:
     - ICA (cintura/talla)
     - ICC (cintura/cadera)
     - Somatotipo (Endo - Meso - Ecto) si está calculado

2. **Inline-edit + server action `updateMeasurementField`**.
   - Archivo nuevo: `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/inline-edit-actions.ts`.
   - Action: `updateMeasurementField(measurementId, fieldName, newValue)`.
   - Allowlist de campos editables inline (todos los NO derivados):
     - Básicos: `weight_kg`, `height_cm`, `body_fat_percent` (si
       Bruno lo ingresó a mano y NO viene de cálculo de pliegues).
     - Perímetros: `waist_cm`, `hip_cm`, `arm_relaxed_cm`,
       `arm_contracted_cm`, `calf_cm`, `thigh_cm`, `neck_cm`,
       `chest_cm` y cualesquiera otros que existan.
     - Pliegues: `tricep_mm`, `bicep_mm`, `subscapular_mm`,
       `suprailiac_mm`, `abdominal_mm`, `thigh_mm`,
       `axilar_medial_skinfold_mm`, `muslo_medial_skinfold_mm`,
       `torax_skinfold_mm`.
     - Diámetros: `humerus_biepicondylar_cm`, `femur_biepicondylar_cm`.
     - Notas: `notes`.
   - Campos NO editables inline (devuelven error "Campo no editable
     directamente, se recalcula"):
     - Todos los derivados: `imc`, `ica`, `icc`, `fat_mass_kg`,
       `fat_free_mass_kg`, `lean_body_mass_kg`, `residual_mass_kg`,
       `body_water_total_kg`, `ideal_weight_kg`, `corrected_weight_kg`,
       `somatotype_*`.
   - **Recalcular derivados después de editar una medida base**:
     dispara el mismo helper de cálculo que ya usa
     `saveConsultationMeasurement` para repoblar las columnas derivadas
     del row editado. Reusar la lógica del Lote v3.
   - Cada edit dispara `revalidatePath` para refrescar la vista.
   - **Sin ConfirmDialog** acá (Bruno explicitó que solo los clínicos
     sensibles del Lote 2 necesitan confirm — las mediciones son
     numéricas y se corrigen mucho, save directo + toast).

**Verificación Lote A**:
- Tabla de mediciones tiene chevron ▼ por fila.
- Expandir una fila muestra TODOS los pliegues (9) + perímetros +
  diámetros + composición derivada read-only.
- Click en un pliegue (ej. tricipital) → input inline → cambiar
  valor → save → derivados (% grasa, masa libre de grasa) se
  recalculan en el row → toast "Guardado".
- Click en IMC (derivado) → no permite edit, muestra mensaje.
- `pnpm typecheck` verde.

---

### Lote B — Popups de fórmula + medidas base + explicación clínica en cada indicador (punto 4) (1 commit)

3. **Metadatos de fórmulas en `apps/web/lib/anthropometry/formula-info.ts`**.
   - Archivo nuevo. Exporta un mapa con metadatos POR cada indicador
     derivado:

     ```typescript
     export type FormulaInfo = {
       label: string;                  // "Índice cintura-cadera (ICC)"
       formula: string;                // "ICC = cintura_cm / cadera_cm"
       requires: string[];             // ["waist_cm", "hip_cm"]
       reference: string;              // "OMS 2008"
       clinicalMeaning: string;        // 2-3 frases: qué mide, qué significan
                                       // los rangos, advertencias clínicas.
       referenceRanges?: {             // opcional para indicadores con
         male: string;                 // clasificación binaria por sexo
         female: string;
       };
     };

     export const FORMULA_INFO: Record<string, FormulaInfo> = {
       imc: {
         label: "Índice de Masa Corporal (IMC)",
         formula: "IMC = peso(kg) / talla(m)²",
         requires: ["weight_kg", "height_cm"],
         reference: "OMS — clasificación universal",
         clinicalMeaning:
           "Indicador de relación peso-talla. NO diferencia masa grasa de magra, así que en deportistas musculados puede sobrestimar adiposidad. Útil como screening general.",
         referenceRanges: {
           male:   "<18.5 bajo · 18.5–24.9 normal · 25–29.9 sobrepeso · ≥30 obesidad",
           female: "<18.5 bajo · 18.5–24.9 normal · 25–29.9 sobrepeso · ≥30 obesidad",
         },
       },
       ica: {
         label: "Índice cintura-talla (ICA / WHtR)",
         formula: "ICA = cintura(cm) / talla(cm)",
         requires: ["waist_cm", "height_cm"],
         reference: "Ashwell & Hsieh 2005",
         clinicalMeaning:
           "Mejor predictor de riesgo cardiometabólico que IMC. Umbral universal saludable: <0.5. Aplica igual para ambos sexos.",
       },
       icc: {
         label: "Índice cintura-cadera (ICC / WHR)",
         formula: "ICC = cintura(cm) / cadera(cm)",
         requires: ["waist_cm", "hip_cm"],
         reference: "OMS 2008",
         clinicalMeaning:
           "Indicador de distribución de grasa central. Riesgo cardiometabólico aumenta con valores altos.",
         referenceRanges: {
           male:   "<0.90 normal · 0.90–1.00 vigilancia · >1.00 riesgo alto",
           female: "<0.80 normal · 0.80–0.85 vigilancia · >0.85 riesgo alto",
         },
       },
       body_water_total: {
         label: "Agua corporal total",
         formula:
           "Watson 1980 · H: 2.447 − 0.09156·edad + 0.1074·talla + 0.3362·peso · M: −2.097 + 0.1069·talla + 0.2466·peso",
         requires: ["sex", "age", "height_cm", "weight_kg"],
         reference: "Watson PE et al. 1980 — Am J Clin Nutr",
         clinicalMeaning:
           "Estimación del volumen de agua corporal total. Útil para evaluar hidratación y composición. Representa ~60% del peso en hombres, ~50% en mujeres adultos.",
       },
       fat_mass: {
         label: "Masa grasa (kg)",
         formula: "FM = peso(kg) × %grasa/100",
         requires: ["weight_kg", "body_fat_percent"],
         reference: "Derivada de la fórmula de % grasa seleccionada para el paciente",
         clinicalMeaning:
           "Cantidad absoluta de tejido adiposo. Útil para tracking de pérdida/ganancia de grasa con mayor precisión que el peso solo.",
       },
       fat_free_mass: {
         label: "Masa libre de grasa (FFM)",
         formula: "FFM = peso(kg) − masa_grasa(kg)",
         requires: ["weight_kg", "body_fat_percent"],
         reference: "Derivada",
         clinicalMeaning:
           "Suma de músculo + hueso + agua + órganos. Indicador clave de masa funcional en pacientes deportistas o en recomposición.",
       },
       lean_body_mass: {
         label: "Masa magra (LBM)",
         formula: "Boer 1984 · H: 0.407·peso + 0.267·talla − 19.2 · M: 0.252·peso + 0.473·talla − 48.3",
         requires: ["sex", "weight_kg", "height_cm"],
         reference: "Boer P. 1984 — Am J Physiol",
         clinicalMeaning:
           "Estimación de masa magra basada solo en peso y talla. Útil cuando no hay pliegues o BIA disponible. La fórmula activa puede cambiarse en el panel de fórmulas del paciente.",
       },
       residual_mass: {
         label: "Masa residual (kg)",
         formula: "ISAK · H: peso × 0.2412 · M: peso × 0.2090",
         requires: ["sex", "weight_kg"],
         reference: "Würch 1974 / ISAK",
         clinicalMeaning:
           "Masa de órganos internos + tejidos no clasificados como grasa, músculo, ni hueso. Estimación poblacional con coeficiente fijo por sexo.",
       },
       ideal_weight: {
         label: "Peso ideal",
         formula:
           "Lorentz · talla − 100 − (talla − 150) / k (H: k=4, M: k=2)",
         requires: ["sex", "height_cm"],
         reference: "Lorentz 1929",
         clinicalMeaning:
           "Peso teórico de referencia. Hay otras fórmulas (Hamwi, Broca, Devine) — la activa se selecciona en el perfil del paciente. NO es objetivo terapéutico necesariamente.",
       },
       corrected_weight: {
         label: "Peso corregido",
         formula: "Wilkens · (peso − peso_ideal) × 0.25 + peso_ideal",
         requires: ["weight_kg", "ideal_weight_kg", "imc>25"],
         reference: "Wilkens",
         clinicalMeaning:
           "Solo aplica si IMC > 25. Se usa para calcular requerimientos energéticos sin sobrestimar en obesidad (evita usar peso real que daría kcal excesivas).",
       },
       somatotype: {
         label: "Somatotipo (Endo · Meso · Ecto)",
         formula: "Heath-Carter · 3 componentes calculados de pliegues + diámetros + IP",
         requires: [
           "triceps_mm", "subscapular_mm", "supraspinal_mm",
           "humerus_biepicondylar_cm", "femur_biepicondylar_cm",
           "arm_contracted_cm", "calf_cm", "height_cm", "weight_kg",
         ],
         reference: "Carter JEL 2002 — Manual oficial",
         clinicalMeaning:
           "Clasificación morfológica tridimensional: Endomorfia (adiposidad relativa), Mesomorfia (robustez musculoesquelética), Ectomorfia (linealidad). Usada en deporte y antropología.",
       },
     };
     ```

4. **Componente `<IndicatorPopup />`** que envuelve cada valor derivado.
   - Archivo nuevo:
     `apps/web/components/dashboard/antropometria/indicator-popup.tsx`.
   - Props: `indicatorKey: keyof typeof FORMULA_INFO`, `value: string | number`,
     `baseValues?: Record<string, number | null>` (las medidas que se
     usaron para calcular este valor en este row específico).
   - UI: el valor se renderea como antes, pero con un cursor-help y
     un underline dotted sutil. Hover (desktop) o tap (mobile) abre
     un tooltip flotante con:
     - **Label** del indicador (h4)
     - **Valor actual** + clasificación si aplica (ej. para IMC: "29.8
       — Sobrepeso")
     - **Medidas usadas para este cálculo** (tabla pequeña con
       `requires` y los valores actuales del row, ej. "peso: 80kg ·
       talla: 170cm")
     - **Fórmula** en monoespaciado
     - **Referencia** académica
     - **Significado clínico** (2-3 frases)
     - **Rangos de referencia** si aplica (por sexo)
   - Implementación: usar Radix Tooltip o un popover custom. Si ya hay
     uno en el repo (`components/ui/tooltip.tsx`), reusarlo.

5. **Aplicar `<IndicatorPopup />` en `<AntropometriaComparativa />`**.
   - Cada fila de la tabla comparativa envuelve el label del indicador
     (no el valor, el label) con el popup. Click/hover en "ICA
     (cintura/talla)" → tooltip con la info completa.
   - También aplicar en el card "ANTROPOMETRIA" del Resumen (donde
     se muestran IMC / clasificación / tendencia / % grasa). Cada uno
     con popup.

**Verificación Lote B**:
- Hover en "ICA (cintura/talla)" en la tabla comparativa → tooltip con
  fórmula `ICA = cintura/talla`, referencia Ashwell, significado, valor
  actual del paciente.
- Tap en mobile → tooltip aparece + se cierra al tapear fuera.
- `pnpm typecheck` verde.

---

### Lote C — Selector visual de fórmula de % grasa + masa muscular (punto 5) (2 commits)

6. **Componente `<FormulaSelector />`** con cards descriptivas.
   - Archivo nuevo:
     `apps/web/components/dashboard/antropometria/formula-selector.tsx`.
   - Props: `currentFormula: string`, `formulas: FormulaCard[]`,
     `onChange: (key: string) => void`, `type: "body_fat" | "lean_mass"`.
   - Tipo `FormulaCard`:
     ```typescript
     type FormulaCard = {
       key: string;          // 'yuhasz', 'durnin_womersley', etc.
       label: string;        // "Yuhasz (Σ6 pliegues)"
       description: string;  // 1-2 frases
       requiredSkinfolds: string[];  // ["tricipital", "subescapular", ...]
       bestFor: string;      // "Población general adulta"
       reference: string;    // "Yuhasz 1974"
       sex?: "M" | "F" | "both";
     };
     ```
   - UI: grid de cards (1-2 columnas) con la fórmula activa
     destacada (border-accent + checkmark). Cada card muestra:
     - Nombre de la fórmula
     - Descripción breve
     - Pliegues requeridos (chips)
     - "Mejor para" (texto)
     - Referencia académica (footer mono)
     - Indicador si tu paciente CUMPLE con los requisitos (verde
       check si tiene todos los pliegues, ámbar si faltan algunos
       con lista de cuáles).
   - Click en una card → confirm dialog "¿Cambiar fórmula activa?" →
     server action `updatePatientField(patientId, "body_fat_formula", key)`
     (o `"lean_mass_formula"`).

7. **Datos de fórmulas para `body_fat` y `lean_mass`**.
   - Archivo: `apps/web/lib/anthropometry/formula-catalog.ts` (nuevo).
   - Exporta los catálogos completos:

     **BODY_FAT_FORMULAS** (las 6 que ya están en migración 0072):
     - `yuhasz`: "Yuhasz (Σ6 pliegues)" — más usada en deporte. Pliegues:
       tricipital, subescapular, suprailíaco, abdominal, muslo, pantorrilla.
       Mejor para: deportistas y población general.
     - `durnin_womersley`: "Durnin & Womersley (Σ4)" — clínica clásica.
       Pliegues: bicipital, tricipital, subescapular, suprailíaco.
       Mejor para: adultos sedentarios, gerontología.
     - `jackson_pollock_3`: "Jackson-Pollock 3 pliegues" — rápido en
       campo. Variable por sexo:
       H: pecho, abdominal, muslo. M: tricipital, suprailíaco, muslo.
     - `jackson_pollock_7`: "Jackson-Pollock 7 pliegues" — la más
       precisa de Jackson-Pollock. Pliegues: pecho, axilar, tricipital,
       subescapular, abdominal, suprailíaco, muslo. Mejor para: clínica
       estricta, máxima precisión.
     - `faulkner`: "Faulkner (Σ4)" — clásica latinoamericana. Pliegues:
       tricipital, subescapular, suprailíaco, abdominal. Mejor para:
       compatibilidad histórica con BBDD antiguas.
     - `carter`: "Heath-Carter (estimación de % grasa)" — para
       compatibilidad con somatotipo. Pliegues: 3 del Heath-Carter.

     **LEAN_MASS_FORMULAS** (las 7 de migración 0080):
     - `boer`: "Boer 1984" — fórmula clínica clásica. Solo peso + talla.
     - `james`: "James" — usada en BIA. Solo peso + talla + sexo.
     - `hume`: "Hume" — similar a James, alternativa.
     - `lee`: "Lee 2000" — DXA-validated. Requiere perímetros corregidos.
     - `doupe`: "Doupe 1997" — alternativa a Lee.
     - `kim`: "Kim 2002" — específica para asiáticos.
     - `matiegka`: "Matiegka 1921" — clásica antropométrica.

     Cada entry con descripción de 1-2 frases, referencia, requiredSkinfolds.

8. **Integrar `<FormulaSelector />` en la tab Antropometría**.
   - En `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
     (o donde sea la tab Antropometría), agregar una sección
     **"Fórmulas activas"** (puede ir en sidebar derecho del riel,
     o como card al inicio de la tab):
     - Card "% de grasa": muestra fórmula activa, botón "Cambiar"
       → abre el selector.
     - Card "Masa magra": idem.
   - Al cambiar la fórmula, **recalcular las columnas derivadas** en
     todas las mediciones existentes del paciente (no solo las nuevas)
     para mantener consistencia visual. Esto puede tomar 1-2s para
     pacientes con muchas mediciones — mostrar loader "Recalculando…".

**Verificación Lote C**:
- Tab Antropometría muestra panel "Fórmulas activas" con la actual
  para % grasa y masa magra.
- Click en "Cambiar" → grid de cards con todas las opciones,
  indicador verde/ámbar según pliegues disponibles del paciente.
- Cambiar fórmula → recalcula derivados → tabla comparativa muestra
  nuevos valores.
- `pnpm typecheck` verde.

---

## Anti-patrones técnicos

- No envolver `redirect()` ni `revalidatePath()` en `try/catch`.
- No usar `NEXT_PUBLIC_` para secretos.
- No commitear `.env*`.
- No DROP nada. Sin migraciones nuevas en este lote.
- No cambiar fórmulas existentes en `calculations.ts` o `somatotype.ts`
  (están validadas con referencias académicas). Solo agregar metadatos.
- Un bloque del backlog = uno o más commits coherentes.
- Castellano peruano neutro.

## Verificación final

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual en el perfil de Catalina o Lucio:
   - Tabla Mediciones: chevron ▼ expande detalle con 9 pliegues +
     perímetros + diámetros + derivados.
   - Editar un pliegue → derivados se recalculan.
   - Hover/tap en "ICA" en la tabla comparativa → tooltip con
     fórmula + referencia + significado.
   - Cambiar fórmula de % grasa → recálculo automático en todas las
     mediciones.

## REPORTE FINAL

Al terminar imprime:

```markdown
# Resumen del lote — Antropometría Lote 3

## Tareas completadas (con commits)
- ✅ Lote A bloque N — <hash> <título>
- ...

## Tareas bloqueadas
- 🟡 Lote X bloque Y — <razón>

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente (Bruno hace manual)
- Verificar visualmente la tab Antropometría con un paciente con
  mediciones cargadas.
- <otros items>

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
