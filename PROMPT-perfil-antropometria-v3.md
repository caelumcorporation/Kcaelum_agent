# Prompt para Claude Code — Pulido Perfil Paciente v3 + Antropometría avanzada (TURBO · PARALELO)

> **Cómo usar (modo turbo en worktree paralelo):**
>
> Este lote corre EN PARALELO con `PROMPT-fix-consultas-batch-15.md`. Para
> evitar conflictos de archivos, se ejecuta en un worktree separado.
>
> 1. **Antes**: confirma que la otra ventana de Claude Code (la del
>    batch-15) ya está corriendo en `C:\Users\bruno\plataforma-nutri`.
>    NO mates esa sesión.
>
> 2. **Crea el worktree paralelo** desde una terminal nueva:
>    ```bash
>    cd /c/Users/bruno/plataforma-nutri
>    git worktree add ../plataforma-nutri-v3 -b perfil-antropometria-v3
>    cd ../plataforma-nutri-v3
>    pnpm install
>    ```
>
> 3. **Lanza Claude Code dentro del worktree**:
>    ```bash
>    cd /c/Users/bruno/plataforma-nutri-v3
>    claude --dangerously-skip-permissions
>    ```
>
> 4. **Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`**.
>
> 5. **Déjalo correr**. Estimado: 3-5 horas. CC se va a detener solo en
>    operaciones destructivas.
>
> 6. **Cuando ambos terminen** (este Y el batch-15), mergea la branch:
>    ```bash
>    cd /c/Users/bruno/plataforma-nutri
>    git fetch
>    git merge perfil-antropometria-v3
>    # Si hay conflictos en actions.ts o patient-tabs.tsx, resolverlos a mano.
>    # Después borrar el worktree:
>    git worktree remove ../plataforma-nutri-v3
>    git branch -d perfil-antropometria-v3
>    ```
>
> ⚠️ **Bypass activo**: CC ejecuta sin pedir permiso. Guardarraíles abajo.
> Si algo sale mal, `git revert` (commits frecuentes).
>
> **Migraciones esperadas al final**: `0079`, `0080`, posibles 0081-0082.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro peruano, sin voseo, sin argentinismos**.
Sigue siempre `CLAUDE.md` y `/docs/`. Lee también
`/docs/handoff-context.md` antes de empezar.

## ⚠️ Restricción de paralelismo  (HAY OTRA SESIÓN DE CLAUDE CODE CORRIENDO)

Otra instancia de Claude Code está trabajando en paralelo sobre el repo
principal (`plataforma-nutri/`, en branch `main`), ejecutando el lote de
15 bugs/features de consulta (`PROMPT-fix-consultas-batch-15.md`).

**Tú estás en un worktree separado** (`plataforma-nutri-v3/`, branch
`perfil-antropometria-v3`). Eso aísla los archivos físicos, pero hay 2
archivos que ambos lotes tocan y que pueden conflictuar al hacer merge.
Estos NO están prohibidos para ti (los tienes que tocar), pero sí debes
ser **conservador**:

- `apps/web/components/dashboard/patients/patient-tabs.tsx`
- `apps/web/app/(dashboard)/dashboard/consultations/actions.ts`

Regla: cuando edites estos 2 archivos, haz ediciones mínimas y bien
delimitadas. Comenta tus cambios con `// v3:` al inicio para que el merge
posterior sea claro. Al commitear, incluye solo los archivos de esa
tarea (`git add <files>`, NUNCA `git add .`).

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

Ejecuta primero:

```
pwd
git branch --show-current
git log --oneline -20
git status -s
ls supabase/migrations/ | tail -10
pnpm typecheck
```

**Verifica:**
1. `pwd` muestra `.../plataforma-nutri-v3` (NO el repo principal). Si
   muestra `plataforma-nutri/` (sin sufijo), detente y dime:
   "⛔ Estoy en el repo principal, no en el worktree. Bruno debe lanzarme
   desde `plataforma-nutri-v3/`".
2. `git branch --show-current` muestra `perfil-antropometria-v3`. Si dice
   `main` u otra branch, detente y avisa.

Si ves commits que ya hicieron parte de este backlog (`feat(perfil-v3):`,
`feat(antropometria):`, `feat(somatocarta):`), **NO reinicies**. Identifica
en qué bloque/tarea quedó la sesión anterior y continúa desde la siguiente
pendiente.

Si typecheck falla por algo de un lote anterior, intenta arreglarlo
primero. Si no logras en 2 intentos, documenta como bloqueada y sigue.

## Contexto y objetivo

Bruno hizo otra ronda de auditoría visual en el perfil del paciente y
detectó:

1. Botones con peso visual mal repartido (WhatsApp en verde brillante
   compite con la acción principal "Iniciar consulta").
2. Redundancia: "Enviar WhatsApp" aparece en 3 lugares (cabecera, card
   lateral, tab Notas) cuando ya hay una tab Chat.
3. El tab "Notas" del perfil tiene un textarea "Nota interna" que duplica
   las notas de consulta; el historial es lo único realmente útil ahí.
4. Headers (tabs y nombre del paciente) NO son sticky al hacer scroll —
   pierdes contexto bajando largas listas.
5. Antropometría es pobre vs Almendra: faltan agua corporal, ICA, ICC,
   masa grasa kg, masa residual, FFM, LBM, peso ideal, peso corregido,
   gráfico IMC con zonas de clasificación, evolución peso temporal,
   tabla comparativa entre fechas con flechas.
6. Falta diferencial vs Almendra: somatocarta Heath-Carter, somatotipo
   numérico (Endo-Meso-Ecto), sparklines por pliegue, selector de
   fórmula de masa muscular por paciente.

**Spec visual del Lote B (cobertura Almendra)**: Bruno tiene screenshots
de Almendra que sirven de referencia. Almendra muestra: gráfico IMC con
zonas colorizadas, evolución peso con range picker, tabla comparativa de
medidas entre 4-5 fechas con flechas ▲/▼ y todos los índices derivados.
Replícalo con paleta v8 (cream + verde botánico).

## MODO TURBO — sin pedir permiso, salvo lo verdaderamente destructivo

Tienes `--dangerously-skip-permissions` activo. El contenido de este
prompt es la autoridad sobre qué SÍ y qué NO hacer.

### ✅ HAZ sin preguntar:
- Ediciones, creación, refactors, división de archivos largos en
  sub-componentes.
- `git add <files>`, `git commit -m "..."`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `npx`, `mkdir`, `ls`, `cat`, `grep`, `find`.
- Crear migraciones aditivas e idempotentes.
- Instalar dependencias necesarias (chart libs si las usas: prefiere
  Recharts que ya está en el bundle según el resto del repo).
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- `rm -rf` de directorios grandes (más de 3 archivos).
- Editar `.env*` para agregar/quitar secretos.
- Aflojar políticas RLS.
- `DROP TABLE/COLUMN`, `TRUNCATE`, `DELETE FROM` sin WHERE muy acotado.
- Cualquier modificación destructiva al schema (todas las cols nuevas
  son aditivas con defaults seguros).
- Tocar `apps/web/components/landing/*`.
- Tocar `apps/web/components/dashboard/consultations/*` o el plan
  builder (otros lotes en curso).
- Instalar una librería de charts pesada (>500KB minified). Si necesitas
  charts, usa Recharts (ya en el bundle) o SVG nativo.

### Reglas de avance:
- Avanza por el backlog **en orden**, commit por tarea (`feat(perfil-v3):`,
  `feat(antropometria):`, `feat(somatocarta):`, `refactor(perfil):`).
- No `git add .`; solo archivos de la tarea.
- Si una decisión es ambigua, elige la opción estándar peruana clínica,
  documenta y sigue.
- Castellano peruano neutro siempre. Nunca voseo, nunca "vos", "tenés".

## VELOCIDAD MÁXIMA — patrones obligatorios

- **Batch bash**: combina con `&&`.
- **Reads paralelos**: 3+ archivos en UNA batch.
- **Una sola pasada por feature**: migración + tipos + lib de cálculo +
  componente + UI en el mismo commit.
- **No re-leer** archivos ya leídos en esta sesión.
- **Commits descriptivos en una línea**.
- **Si build falla**: 2 intentos máximo. Después 🟡 Bloqueada y sigue.

## SELF-HEALING

- `pnpm typecheck` falla: 2 intentos, después 🟡.
- Migración conflictúa: renombra al siguiente correlativo libre.
- Red falla: 1 reintento, después 🟡.
- **Nunca esperes >2 min** sin progreso.

---

## BACKLOG (en orden)

### Lote A — Limpieza visual del perfil (4 commits)

1. **Botón "Enviar por WhatsApp" en cabecera con verde botánico de la
   paleta**.
   - Archivo: buscar dónde se renderiza el botón en el header del perfil
     del paciente (`apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
     o un layout/header componente).
   - El botón mantiene el verde de marca pero usando los tokens de la
     paleta v8: `bg-[var(--accent)]` (verde botánico `#1F4E3D`) en vez
     del verde brillante actual. Texto blanco. Hover: oscurece a
     `#173E30`. Mantener icono WhatsApp.
   - Conserva el `<Link>` con `href="https://wa.me/<phone>"` y
     `target="_blank"`.
   - El botón "Iniciar consulta" sigue siendo `variant="default"` (fondo
     foreground/negro). Así la jerarquía queda: Iniciar consulta = primaria
     (negro), WhatsApp = secundaria de marca (verde botánico), Editar =
     ghost.

2. **Eliminar botón "Mensaje" del card lateral del paciente**.
   - Archivo: `apps/web/components/dashboard/patients/patient-profile-card.tsx`.
   - Eliminar el bloque del `<a href={messageHref}>` con `<MessageCircle />`.
   - Ajustar `flex gap-2` para que "Agendar" ocupe el ancho completo del
     row (o quitar el flex si era 2-col).
   - Quitar también la prop `messageHref` de `PatientProfileCardProps`
     y actualizar el call site en
     `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx` para no
     pasarla.

3. **Limpiar tab "Notas" del perfil**.
   - Archivo: el componente del tab Notas (búscalo:
     `apps/web/app/(dashboard)/dashboard/patients/[id]/notes/page.tsx` o
     similar, posiblemente vía `patient-tabs.tsx`).
   - **Eliminar el bloque "Nota interna"** (textarea + botón "Guardar
     nota") completamente. La intención de notas sueltas se cubre con
     "iniciar consulta breve" o tag de timeline.
   - **Eliminar el bloque "Enviar mensaje por WhatsApp"** del final del
     tab.
   - Mantener únicamente el bloque **"Historial"** con sus filtros (Todo,
     Notas, Consultas, Mediciones, Planes, WhatsApp, Pagos) y la lista
     cronológica.
   - Si la página queda muy vacía sin el textarea, dale más respiro al
     Historial: agregar título "Historial del paciente" y subtítulo
     "Cronología completa de consultas, mediciones, planes y mensajes."

4. **Sticky tabs + sticky breadcrumb al hacer scroll**.
   - Archivo: la barra de tabs principal del perfil
     (`patient-tabs.tsx` o el layout del perfil).
   - Wrappear el bloque de tabs (`Resumen / Ficha clínica / Mediciones /
     Reportes / Adherencia / Planes / FFQ / Galería / Indicaciones /
     Chat / Notas`) con:
     ```tsx
     className="sticky top-0 z-30 -mx-6 border-b border-border
                bg-bg/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-bg/80"
     ```
   - Ajustar el `top-0` al valor del header global del dashboard si
     existe (verificar `apps/web/app/(dashboard)/layout.tsx`).
   - El breadcrumb "PACIENTES / LUCIO VALENCIA" también es sticky pero
     queda encima de las tabs:
     ```tsx
     className="sticky top-0 z-40 ..."
     ```
   - Probar en mobile y desktop al scrollear listas largas (timeline,
     mediciones).

**Verificación Lote A**:
- WhatsApp ahora en verde botánico, Iniciar consulta sigue siendo el
  primario (negro/foreground).
- Card lateral solo tiene "Armar plan" (dropdown) + "Agendar" +
  "Importar de Almendra".
- Tab Notas solo muestra Historial (sin textarea ni bloque WhatsApp).
- Scrollea el perfil hacia abajo: tabs y breadcrumb se mantienen
  visibles en el top.
- `pnpm typecheck` verde.

---

### Lote B — Antropometría avanzada (cobertura Almendra) (3-4 commits)

5. **Migración `0079_antropometria_avanzada.sql`**.
   Aditiva. Agrega columnas calculadas/cacheadas a `measurements`:
   ```sql
   alter table public.measurements
     -- Hidratación
     add column if not exists body_water_total_kg numeric(5,2),
     add column if not exists body_water_pct numeric(5,2),
     -- Masas derivadas
     add column if not exists fat_mass_kg numeric(5,2),
     add column if not exists fat_free_mass_kg numeric(5,2),
     add column if not exists lean_body_mass_kg numeric(5,2),
     add column if not exists residual_mass_kg numeric(5,2),
     add column if not exists residual_mass_pct numeric(5,2),
     -- Índices
     add column if not exists ica numeric(4,3),   -- cintura/talla
     add column if not exists icc numeric(4,3),   -- cintura/cadera
     -- Pesos teóricos
     add column if not exists ideal_weight_kg numeric(5,2),
     add column if not exists ideal_weight_formula text
       check (ideal_weight_formula in ('lorentz','hamwi','broca','devine'))
       default 'lorentz',
     add column if not exists corrected_weight_kg numeric(5,2);

   -- Índice para queries por fecha (gráficos)
   create index if not exists measurements_patient_date_idx
     on public.measurements (patient_id, measured_at desc);
   ```

6. **Módulo de cálculos antropométricos** (TypeScript, server-callable y
   client-side).
   - Archivo: `apps/web/lib/anthropometry/calculations.ts`.
   - **Todas las fórmulas usan los estándares validados que te paso a
     continuación. NO inventes ni redondees a ojo. Cita la fuente en
     comentarios al lado de cada fórmula.**

   ```typescript
   // ============================================================
   // Agua Corporal Total (TBW) — Fórmula Watson (1980)
   // Referencia: Watson PE, Watson ID, Batt RD. Total body water
   // volumes for adult males and females estimated from simple
   // anthropometric measurements. Am J Clin Nutr. 1980.
   // ============================================================
   export function watsonTBW(
     sex: "M" | "F",
     ageYears: number,
     heightCm: number,
     weightKg: number,
   ): number {
     if (sex === "M") {
       return 2.447 - 0.09156 * ageYears + 0.1074 * heightCm + 0.3362 * weightKg;
     }
     // F
     return -2.097 + 0.1069 * heightCm + 0.2466 * weightKg;
   }

   // ============================================================
   // Masa Libre de Grasa (FFM) y Masa Grasa (FM)
   // FFM = peso − (peso × %grasa/100)
   // FM = peso × %grasa/100
   // ============================================================
   export function fatMassKg(weightKg: number, bodyFatPct: number): number {
     return weightKg * (bodyFatPct / 100);
   }
   export function fatFreeMassKg(weightKg: number, bodyFatPct: number): number {
     return weightKg - fatMassKg(weightKg, bodyFatPct);
   }

   // ============================================================
   // Masa Magra (LBM) — Fórmula Boer (1984)
   // Referencia: Boer P. Estimated lean body mass as an index for
   // normalization of body fluid volumes in man. Am J Physiol. 1984.
   // ============================================================
   export function boerLBM(
     sex: "M" | "F",
     heightCm: number,
     weightKg: number,
   ): number {
     if (sex === "M") {
       return 0.407 * weightKg + 0.267 * heightCm - 19.2;
     }
     return 0.252 * weightKg + 0.473 * heightCm - 48.3;
   }

   // ============================================================
   // Masa Residual — Würch (1974) / ISAK
   // Hombres: residual = peso × 0.2412
   // Mujeres: residual = peso × 0.2090
   // ============================================================
   export function residualMassKg(sex: "M" | "F", weightKg: number): number {
     return weightKg * (sex === "M" ? 0.2412 : 0.209);
   }

   // ============================================================
   // Índice cintura-talla (ICA / WHtR)
   // ICA < 0.5 saludable (universal); 0.5-0.6 sobrepeso central;
   // > 0.6 obesidad central. Ref: Ashwell M, Hsieh SD (2005).
   // ============================================================
   export function waistToHeightRatio(
     waistCm: number,
     heightCm: number,
   ): number {
     return waistCm / heightCm;
   }

   // ============================================================
   // Índice cintura-cadera (ICC / WHR) — OMS 2008
   // Hombre: <0.90 normal, 0.90-1.00 vigilancia, >1.00 riesgo alto
   // Mujer:  <0.80 normal, 0.80-0.85 vigilancia, >0.85 riesgo alto
   // ============================================================
   export function waistToHipRatio(waistCm: number, hipCm: number): number {
     return waistCm / hipCm;
   }

   // ============================================================
   // Peso Ideal
   // - Lorentz (1929): PI = talla − 100 − (talla − 150) / k
   //   Hombre k=4, Mujer k=2
   // - Hamwi (1964): PI = 48 + 2.7 × (alt_pulg − 60) [hombre]
   //                       45.5 + 2.2 × (alt_pulg − 60) [mujer]
   //   alt_pulg = heightCm / 2.54
   // - Broca: PI = talla_cm − 100
   // - Devine (1974): PI = 50 + 2.3 × (alt_pulg − 60) [hombre]
   //                       45.5 + 2.3 × (alt_pulg − 60) [mujer]
   // ============================================================
   export function idealWeightLorentz(
     sex: "M" | "F",
     heightCm: number,
   ): number {
     const k = sex === "M" ? 4 : 2;
     return heightCm - 100 - (heightCm - 150) / k;
   }
   export function idealWeightHamwi(
     sex: "M" | "F",
     heightCm: number,
   ): number {
     const inches = heightCm / 2.54;
     const over60 = Math.max(inches - 60, 0);
     return sex === "M" ? 48 + 2.7 * over60 : 45.5 + 2.2 * over60;
   }
   export function idealWeightBroca(heightCm: number): number {
     return heightCm - 100;
   }
   export function idealWeightDevine(
     sex: "M" | "F",
     heightCm: number,
   ): number {
     const inches = heightCm / 2.54;
     const over60 = Math.max(inches - 60, 0);
     return sex === "M" ? 50 + 2.3 * over60 : 45.5 + 2.3 * over60;
   }

   // ============================================================
   // Peso Corregido (Wilkens) — solo aplica si IMC > 25
   // Pcorr = (peso_actual − peso_ideal) × 0.25 + peso_ideal
   // Se usa para evitar sobreestimar requerimientos en obesidad.
   // ============================================================
   export function correctedWeight(
     weightKg: number,
     idealWeightKg: number,
     bmi: number,
   ): number | null {
     if (bmi <= 25) return null;
     return (weightKg - idealWeightKg) * 0.25 + idealWeightKg;
   }

   // ============================================================
   // IMC (OMS)
   // ============================================================
   export type BmiClass =
     | "underweight"
     | "normal"
     | "overweight"
     | "obesity_I"
     | "obesity_II"
     | "obesity_III";
   export function bmi(weightKg: number, heightCm: number): number {
     const m = heightCm / 100;
     return weightKg / (m * m);
   }
   export function bmiClass(value: number): BmiClass {
     if (value < 18.5) return "underweight";
     if (value < 25) return "normal";
     if (value < 30) return "overweight";
     if (value < 35) return "obesity_I";
     if (value < 40) return "obesity_II";
     return "obesity_III";
   }
   ```

   Unit tests básicos en
   `apps/web/lib/anthropometry/calculations.test.ts` con valores
   conocidos (probar al menos Watson, Boer, ICC, ICA, peso ideal Lorentz).

7. **Persistir cálculos al guardar medición**.
   - Archivo: `apps/web/app/(dashboard)/dashboard/consultations/actions.ts`
     en la función `saveConsultationMeasurement` (existe en HEAD).
   - Después del INSERT en `measurements`, calcular los derivados
     (todos los del módulo nuevo) si los inputs están disponibles
     (sexo + peso + altura mínimos para varios; cintura/cadera para ICC;
     %grasa para FM/FFM) y hacer un UPDATE de las columnas derivadas
     en el mismo row.
   - Si falta algún input para un derivado, dejar la columna en NULL.

8. **Componente `<BmiChart />` con zonas de clasificación**.
   - Archivo: `apps/web/components/dashboard/antropometria/bmi-chart.tsx`.
   - Gráfico XY estilo Almendra (ver screenshot que te pasó Bruno) con
     polígonos coloreados por zona:
     - Insuficiencia ponderal (azul claro)
     - Peso normal (verde)
     - Sobrepeso (amarillo)
     - Obesidad I (naranja claro)
     - Obesidad II (naranja oscuro)
     - Obesidad III (rojo)
   - Eje X: peso (kg, 40-150). Eje Y: talla (m, 1.40-2.20).
   - Punto del paciente con cruz negra + label de IMC actual.
   - Título: "Clasificación del Índice de Masa Corporal (IMC):
     **{clasificación} ({valor})**".
   - Usar Recharts `ScatterChart` con `ReferenceArea` para las zonas
     coloreadas, o SVG nativo si es más limpio.

9. **Componente `<WeightEvolutionChart />` con range picker**.
   - Archivo: `apps/web/components/dashboard/antropometria/weight-evolution-chart.tsx`.
   - Gráfico de línea con peso histórico del paciente (consulta
     `measurements` ordenado por `measured_at`).
   - Range picker arriba (default últimos 6 meses).
   - Tooltip al hover muestra fecha + peso exacto.
   - Footer con métricas: Máximo, Mínimo, Variación total
     (Δkg y Δ% absoluto sobre el primero del rango), Último valor.
   - Usar Recharts `AreaChart` con gradient azul claro.

10. **Componente `<AntropometriaComparativa />` (tabla 5 fechas con
    flechas)**.
    - Archivo: `apps/web/components/dashboard/antropometria/antropometria-comparativa.tsx`.
    - Tabla con filas: Agua corporal total, IMC, ICA, ICC, Masa grasa kg,
      Masa residual kg, Masa libre de grasa kg, Masa magra kg, % grasa,
      % masa residual, % masa libre de grasa, % masa magra, % agua
      corporal, Peso ideal, Peso corregido.
    - Columnas: las últimas 5 mediciones del paciente (fechas).
    - En cada celda, badge ▲ (subió) o ▼ (bajó) vs la columna anterior,
      coloreado verde/rojo según contexto clínico (subir % grasa = rojo;
      subir masa magra = verde; etc.). Si es neutro o no aplica,
      sin badge.
    - Footer "Bruno Chavez" eliminado del mockup — eso era de Almendra
      por copyright. Acá usar el nombre del profesional logueado.

11. **Integrar en tab Antropometría/Mediciones del perfil**.
    - Archivo: la tab Mediciones del perfil del paciente
      (`apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
      o vía `patient-tabs.tsx`).
    - Ordenar la tab Antropometría así (top a bottom):
      1. Resumen rápido con IMC + clasificación + tendencia (último mes)
      2. `<BmiChart />` + `<WeightEvolutionChart />` lado a lado (grid 2 col)
      3. `<AntropometriaComparativa />` full width
      4. Botón "Tomar nueva medición" → enlace a iniciar consulta

**Verificación Lote B**:
- Crear medición para Lucio o Catalina con peso + altura + cintura +
  cadera + pliegues + %grasa. Verificar que se persisten las columnas
  derivadas (`fat_mass_kg`, `fat_free_mass_kg`, `lean_body_mass_kg`,
  `residual_mass_kg`, `ica`, `icc`, `ideal_weight_kg`, `corrected_weight_kg`,
  `body_water_total_kg`, `body_water_pct`).
- Entrar a la tab Antropometría del perfil: ver los 3 componentes.
- `pnpm typecheck` verde.
- Unit tests de `calculations.ts` pasan.

---

### Lote C — Diferenciales vs Almendra (somatocarta + somatotipo + sparklines + selector músculo) (3 commits)

12. **Migración `0080_somatotipo_heath_carter.sql`**.
    Aditiva. Agrega columnas para los componentes Heath-Carter:
    ```sql
    alter table public.measurements
      add column if not exists somatotype_endomorphy numeric(4,2),
      add column if not exists somatotype_mesomorphy numeric(4,2),
      add column if not exists somatotype_ectomorphy numeric(4,2),
      add column if not exists somatotype_x numeric(5,2),  -- coord X de la somatocarta
      add column if not exists somatotype_y numeric(5,2);  -- coord Y

    -- Para la fórmula de masa muscular, ya tenemos body_fat_formula
    -- a nivel patient (migración 0072). Agregar lean_mass_formula
    -- selector por paciente:
    alter table public.patients
      add column if not exists lean_mass_formula text
      check (lean_mass_formula in ('boer','james','hume','lee','doupe','kim','matiegka'))
      default 'boer';
    ```

13. **Fórmulas Heath-Carter en `apps/web/lib/anthropometry/somatotype.ts`**.
    **Referencia obligatoria**: Carter JEL. The Heath-Carter
    Anthropometric Somatotype - Instruction Manual. San Diego State
    University, 2002. Disponible en:
    https://www.somatotype.org/Heath-CarterManual.pdf

    Implementar las 3 componentes exactamente como en el manual:

    ```typescript
    // Endomorfia — relativa adiposidad
    // X = (tricipital + subescapular + supraespinal) × (170.18 / estatura_cm)
    // Endo = -0.7182 + 0.1451·X − 0.00068·X² + 0.0000014·X³
    export function endomorphy(
      tricepsMm: number,
      subscapularMm: number,
      supraspinalMm: number,
      heightCm: number,
    ): number {
      const sum3 = tricepsMm + subscapularMm + supraspinalMm;
      const x = sum3 * (170.18 / heightCm);
      return Math.max(
        0.5,
        -0.7182 + 0.1451 * x - 0.00068 * x ** 2 + 0.0000014 * x ** 3,
      );
    }

    // Mesomorfia — robustez musculoesquelética
    // Meso = 0.858 × DH + 0.601 × DF + 0.188 × PBc + 0.161 × PPc
    //        − 0.131 × estatura + 4.5
    // DH = diámetro biepicondilar húmero (cm)
    // DF = diámetro biepicondilar fémur (cm)
    // PBc = perímetro brazo contraído − (tricipital_mm / 10)
    // PPc = perímetro pantorrilla − (pantorrilla_mm / 10)
    export function mesomorphy(
      humerusBiepicondylarCm: number,
      femurBiepicondylarCm: number,
      armContractedCm: number,
      tricepsMm: number,
      calfCm: number,
      calfSkinfoldMm: number,
      heightCm: number,
    ): number {
      const armCorrected = armContractedCm - tricepsMm / 10;
      const calfCorrected = calfCm - calfSkinfoldMm / 10;
      return (
        0.858 * humerusBiepicondylarCm +
        0.601 * femurBiepicondylarCm +
        0.188 * armCorrected +
        0.161 * calfCorrected -
        0.131 * heightCm +
        4.5
      );
    }

    // Ectomorfia — relativa linealidad
    // IP (índice ponderal) = estatura / ∛peso
    // Si IP ≥ 40.75: Ecto = 0.732·IP − 28.58
    // Si 38.25 ≤ IP < 40.75: Ecto = 0.463·IP − 17.63
    // Si IP < 38.25: Ecto = 0.1
    export function ectomorphy(heightCm: number, weightKg: number): number {
      const ip = heightCm / Math.cbrt(weightKg);
      if (ip >= 40.75) return 0.732 * ip - 28.58;
      if (ip >= 38.25) return 0.463 * ip - 17.63;
      return 0.1;
    }

    // Coordenadas para la somatocarta (gráfico XY)
    // X = Ecto − Endo
    // Y = 2·Meso − (Endo + Ecto)
    export function somatochartCoords(
      endo: number,
      meso: number,
      ecto: number,
    ): { x: number; y: number } {
      return { x: ecto - endo, y: 2 * meso - (endo + ecto) };
    }

    // Categoría del somatotipo (13 clasificaciones según el manual)
    // (mesomorfo balanceado, endo-mesomorfo, ectomesomorfo, etc.)
    export type SomatotypeCategory =
      | "central"
      | "balanced_endomorph"
      | "meso_endomorph"
      | "mesomorph_endomorph"
      | "endo_mesomorph"
      | "balanced_mesomorph"
      | "ecto_mesomorph"
      | "mesomorph_ectomorph"
      | "meso_ectomorph"
      | "balanced_ectomorph"
      | "endo_ectomorph"
      | "ectomorph_endomorph"
      | "endomorph_ectomorph";

    export function classifySomatotype(
      endo: number,
      meso: number,
      ecto: number,
    ): SomatotypeCategory {
      // Implementar según las 13 zonas del manual Heath-Carter
      // (basado en la dominancia de cada componente y proximidad a punto central)
      // ... lógica de clasificación ...
    }
    ```

14. **Fórmulas alternativas de masa muscular**.
    Archivo: `apps/web/lib/anthropometry/muscle-mass.ts`.

    Cada fórmula con su referencia en comentario:
    ```typescript
    // Lee et al. (2000) — DXA-validated, considera raza
    // Doupe et al. (1997) — alternativa a Lee
    // Kim et al. (2002) — específica para asiáticos
    // Matiegka (1921) — clásica, basada en perímetros
    // James / Hume — usadas en BIA
    export function leeMuscleMass(...): number { ... }
    export function doupeMuscleMass(...): number { ... }
    export function kimMuscleMass(...): number { ... }
    export function matiegkaMuscleMass(...): number { ... }
    ```

    Lee la migración 0072 (body_fat_formula) y replica el patrón del
    selector para `lean_mass_formula` de la migración 0080. En el perfil
    del paciente, dropdown "Fórmula de masa muscular" con las 4-7 opciones.

15. **Componente `<Somatocarta />`**.
    Archivo: `apps/web/components/dashboard/antropometria/somatocarta.tsx`.

    Es un gráfico XY de las coordenadas del somatotipo. Diseño:
    - Eje X: rango [-7, 7]
    - Eje Y: rango [-7, 11]
    - Polígonos coloreados de las 13 zonas (referencia: manual Heath-Carter).
    - Punto del paciente (cruz negra grande) en la posición actual.
    - **Histórico**: puntos grises pequeños con línea conectora mostrando
      cómo se ha movido el paciente entre mediciones (últimas 6).
    - Tooltip al hover sobre el punto principal: "Endo 3.5 · Meso 5.2 ·
      Ecto 2.1 · Mesomorfo balanceado".
    - Etiquetas de cada zona en su centro (font xs).
    - Implementar con SVG nativo (más control que Recharts para este caso).

16. **Componente `<SkinfoldSparklines />`** (6 mini-gráficos de pliegues).
    Archivo: `apps/web/components/dashboard/antropometria/skinfold-sparklines.tsx`.

    Grid 3 col × 2 row con sparkline por cada pliegue:
    - Tricipital, Bicipital, Subescapular, Suprailíaco, Abdominal, Muslo.
    - Cada uno con el valor actual grande + sparkline de últimos 6 valores.
    - Variación vs medición anterior (▲ rojo si subió, ▼ verde si bajó,
      contexto: pliegues bajar = mejor).

17. **Integrar Lote C en la tab Antropometría**.
    - Después del Lote B, agregar al final de la tab Antropometría:
      - `<Somatocarta />` con el punto + histórico
      - `<SkinfoldSparklines />` debajo
      - Card "Somatotipo: 3.5 - 5.2 - 2.1 (Mesomorfo balanceado)" con
        descripción explicativa al hover.

**Verificación Lote C**:
- Crear medición completa (con todos los pliegues + diámetros óseos
  para meso) y verificar que somatotipo + coords se persisten.
- Tab Antropometría muestra somatocarta con punto y sparklines.
- Selector de fórmula de masa muscular en el perfil del paciente
  funciona y cambia el valor mostrado.
- `pnpm typecheck` verde.

---

## Anti-patrones técnicos

- No envolver `redirect()` ni `revalidatePath()` en `try/catch`.
- No usar `NEXT_PUBLIC_` para secretos.
- No commitear `.env*`.
- No DROP nada. Todas las migraciones son aditivas.
- No instalar libs de chart pesadas (>500KB). Recharts ya está; usa
  Recharts o SVG nativo.
- Cada fórmula antropométrica DEBE tener cita de referencia en
  comentario. No inventes números, no redondees a ojo.
- Castellano peruano neutro siempre.

## Verificación final (antes del REPORTE)

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Unit tests de `calculations.ts` y `somatotype.ts` pasan.
6. Manual: visitar el perfil de Catalina o Lucio:
   - Cabecera con WhatsApp en verde botánico, Iniciar consulta en negro.
   - Card lateral sin botón Mensaje.
   - Tab Notas solo tiene Historial.
   - Scroll mantiene tabs y breadcrumb sticky.
   - Tab Antropometría muestra BmiChart + WeightEvolutionChart +
     ComparativaTabla + Somatocarta + SkinfoldSparklines.

## REPORTE FINAL (extendido)

Al terminar el backlog, imprime:

```markdown
# Resumen del lote — Perfil v3 + Antropometría avanzada

## Tareas completadas (con commits)
- ✅ Lote A bloque N — <hash> <título>
- ...

## Tareas bloqueadas
- 🟡 Lote X bloque Y — <razón> — <qué intentaste>

## Migraciones para aplicar (en orden, Bruno las corre en Supabase SQL Editor)
1. `0079_antropometria_avanzada.sql` — columnas derivadas + índice fecha
2. `0080_somatotipo_heath_carter.sql` — componentes Heath-Carter +
   selector lean_mass_formula

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente (Bruno hace manual)
- Aplicar las migraciones en Supabase.
- Verificar visualmente la tab Antropometría con un paciente con todas
  las mediciones cargadas.
- Validar con un nutricionista de referencia la clasificación de
  somatotipo (las 13 zonas pueden requerir afinar coords límite).

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
