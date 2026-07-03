# Brief para Claude Design — Tab Antropometría (Lote 3)

> **Cómo usar este brief:**
> 1. Abrí https://claude.ai/design
> 2. Pegá este brief completo en una sesión nueva
> 3. Adjuntá también el mockup HTML actual:
>    `docs/reference/mockups/kcaelum-antropometria-lote3-v3.html`
>    (subilo como archivo o pegá el contenido)
> 4. Iterá visualmente con Claude. Cuando estés conforme, pasamos el
>    resultado al PROMPT-antropometria-lote3.md (para Claude Code) para
>    implementación.

---

## 1. Proyecto

**Kcaelum Nutrition** — SaaS para nutricionistas peruanos (alternativa más
barata y mejor que Almendra). Maneja pacientes, ficha clínica,
antropometría avanzada, planes alimenticios, agenda, WhatsApp. Stack: Next.js
15 + TypeScript estricto + Tailwind + shadcn/ui + Supabase + Anthropic SDK.
Repositorio: `C:\Users\bruno\plataforma-nutri`.

**Pantalla a diseñar:** tab "Antropometría" dentro del perfil del paciente.
Es la pantalla más densa de data de toda la app. Hoy ya hay un Lote v3
implementado (commits del 24 jun 2026) y este Lote 3 expande con
funcionalidades de UX/comparativa/edit inline.

---

## 2. Design system (locked, no improvisar)

### Colores

**Tema cream (este es el de la tab):**
- `--cream` `#F5EFE4` — fondo principal
- `--cream-soft` `#FBF7EC` — fondo elevated
- `--cream-white` `#FFFFFF` — cards
- `--ink` `#1A1714` — texto principal
- `--ink-muted` `#5C503F` — texto secundario
- `--ink-faint` `#9A8F76` — texto terciario
- `--border` `#E5DECE`

**Acento (único color):**
- `--accent` `#1F4E3D` — verde botánico
- `--accent-bright` `#2A6B53`
- `--accent-glow` `rgba(31,78,61,.22)`

**Estados:**
- `--warn` `#B45309` — ámbar (para vigilancia clínica y modo edit histórico)
- `--warn-bg` `#FFFBEA`
- `--ok` igual a `--accent`
- `--err` `#B3261E`
- `--info` `#1F6F7E`

### Tipografía (Google Fonts)

- **Display de impacto:** `Big Shoulders Display` 700-900, UPPERCASE,
  letter-spacing negativo. Usar solo en wordmark + valores numéricos
  destacados (KPIs).
- **Display sans (sub-titulares):** `Inter Tight` 600 con letter-spacing
  `-0.02em`.
- **Body / UI:** `Geist` (Vercel) 400-600.
- **Mono / data:** `Geist Mono` para valores numéricos, eyebrows con
  letter-spacing y badges de stats.

Import:
```html
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@500;700;800;900&family=Inter+Tight:wght@300..800&family=Geist:wght@300..700&family=Geist+Mono:wght@400..600&display=swap" rel="stylesheet">
```

### Regla inquebrantable

**Cero color extra**. Verde botánico es el único acento. Nada de azul,
dorado, magenta. Si necesitás señalar warning, usa el ámbar `#B45309`. Si
es error, el rojo `#B3261E`. Si es OK, el accent verde.

---

## 3. Estado actual del repo (componentes que YA EXISTEN)

| Archivo | Líneas | Función |
|---|---|---|
| `apps/web/components/dashboard/antropometria/bmi-chart.tsx` | 203 | Gráfico XY peso vs talla con zonas de clasificación OMS (obesidad I-III, sobrepeso, normal, insuficiencia). SVG nativo con `<ReferenceArea>` polígonos. |
| `apps/web/components/dashboard/antropometria/weight-evolution-chart.tsx` | 257 | Gráfico de área para evolución del peso histórico con range picker. Recharts. |
| `apps/web/components/dashboard/antropometria/antropometria-comparativa.tsx` | 146 | Tabla comparativa de medidas entre últimas 5 fechas con flechas ▲/▼. |
| `apps/web/components/dashboard/antropometria/somatocarta.tsx` | 186 | Somatocarta Heath-Carter (SVG nativo). Gráfico XY donde X = ecto − endo, Y = 2·meso − (endo + ecto). Punto del paciente con histórico de últimas 6 mediciones conectado por línea. |
| `apps/web/components/dashboard/antropometria/skinfold-sparklines.tsx` | 101 | Grid 3×2 de sparklines por pliegue (los 6 base). |
| `apps/web/components/dashboard/antropometria/muscle-mass-card.tsx` | 59 | Card con valor de masa muscular según fórmula activa. |

### Lib de cálculos (todas las fórmulas con referencias académicas)

| Archivo | Líneas | Contenido |
|---|---|---|
| `apps/web/lib/anthropometry/calculations.ts` | 320 | IMC + clasificación OMS, Watson TBW, FFM, LBM Boer, masa residual ISAK, ICA, ICC, peso ideal Lorentz/Hamwi/Broca/Devine, peso corregido Wilkens. |
| `apps/web/lib/anthropometry/body-fat.ts` | 519 | 6 fórmulas de % grasa: Yuhasz, Durnin-Womersley, Jackson-Pollock 3, Jackson-Pollock 7, Faulkner, Heath-Carter. |
| `apps/web/lib/anthropometry/muscle-mass.ts` | 222 | 7 fórmulas de masa muscular: Boer, James, Hume, Lee, Doupe, Kim, Matiegka. |
| `apps/web/lib/anthropometry/somatotype.ts` | 233 | Heath-Carter completo: endo / meso / ecto + coords X,Y para somatocarta + clasificación de 13 zonas (mesomorfo balanceado, endo-mesomorfo, etc.). |
| `apps/web/lib/anthropometry/estimators.ts` | 145 | Helpers para estimar derivados cuando faltan medidas. |
| `apps/web/lib/anthropometry/history.ts` | 179 | Carga histórica de mediciones. |

### Schema BD relevante (tabla `measurements`)

Columnas que existen hoy:
- **Básico**: `weight_kg`, `height_cm`, `body_fat_percent`
- **Perímetros (cm)**: `waist_cm`, `hip_cm`, `arm_relaxed_cm`,
  `arm_contracted_cm`, `calf_cm`, `thigh_cm`, `neck_cm`, `chest_cm`
- **Pliegues (mm) ISAK — 9 sitios**:
  - 6 base: `tricep_mm`, `bicep_mm`, `subscapular_mm`, `suprailiac_mm`,
    `abdominal_mm`, `thigh_mm`
  - 3 extras (migración 0057): `axilar_medial_skinfold_mm`,
    `muslo_medial_skinfold_mm`, `torax_skinfold_mm`
- **Diámetros óseos (cm)** — para somatotipo:
  `humerus_biepicondylar_cm`, `femur_biepicondylar_cm`
- **Derivados cacheados** (migración 0079): `body_water_total_kg`,
  `body_water_pct`, `fat_mass_kg`, `fat_free_mass_kg`, `lean_body_mass_kg`,
  `residual_mass_kg`, `residual_mass_pct`, `ica`, `icc`, `ideal_weight_kg`,
  `corrected_weight_kg`
- **Somatotipo cacheado** (migración 0080): `somatotype_endomorphy`,
  `somatotype_mesomorphy`, `somatotype_ectomorphy`, `somatotype_x`,
  `somatotype_y`

Columnas a nivel `patients` (selectores de fórmula):
- `body_fat_formula` (migración 0072): yuhasz / durnin_womersley /
  jackson_pollock_3 / jackson_pollock_7 / faulkner / carter
- `lean_mass_formula` (migración 0080): boer / james / hume / lee / doupe
  / kim / matiegka

---

## 4. Datos reales de ejemplo (paciente Catalina Martínez · F · 42 años)

Usalos en el diseño para que se vea con valores plausibles, no
hardcodeados genéricos:

```
Fecha: 24 jun 2026
Peso: 58.0 kg · Talla: 165 cm · IMC: 21.3 (Normal)
Cintura: 73 cm · Cadera: 103 cm · ICC: 0.71 (normal F)
ICA: 0.44 (saludable)
% Grasa: 22.4% (rango fitness ACSM) · Σ6 pliegues: 78 mm
Masa libre de grasa: 45.0 kg · Masa magra Boer: 43.7 kg
Agua corporal Watson: 29.5 kg (50.8%) · Masa residual ISAK: 12.1 kg (20.9%)
Peso ideal Lorentz: 58.8 kg
Somatotipo Heath-Carter: 3.2 · 4.1 · 2.6 → Mesomorfo balanceado

Pliegues (mm):
  Tricipital 14.0 · Bicipital 7.0 · Subescapular 11.0
  Suprailíaco 14.0 · Abdominal 9.0 · Muslo 23.0
  Axilar medial 8.5 · Muslo medial 12.0 · Tórax —

Histórico (3 últimas):
  15 jun: 60.1 kg · 23.8% grasa · 75 cm cintura
  23 jun: 59.2 kg · 23.1% grasa · 74 cm cintura
  24 jun: 58.0 kg · 22.4% grasa · 73 cm cintura

Total: 12 mediciones cargadas desde feb 2026.
Δ total: −4.4 kg (−7%), ritmo 0.2 kg/sem.
```

---

## 5. Estado actual de la UI (lo que vamos a reemplazar)

Hoy la tab Antropometría tiene 6 secciones independientes apiladas:
1. `<BmiChart />` lado a lado con `<WeightEvolutionChart />`
2. `<AntropometriaComparativa />` full width — tabla de 15 indicadores
   con últimas 5 fechas
3. `<Somatocarta />` con punto + histórico
4. `<SkinfoldSparklines />` grid 3×2 con los 6 pliegues base
5. `<MuscleMassCard />` con la fórmula activa
6. Tabla de mediciones (Fecha · Peso · % Grasa · Cintura · Detalles · Origen · Acciones)

**Problemas detectados por el usuario:**
- Tabla "Mediciones" solo muestra resumen, no detalle completo por fila.
- Solo 6 pliegues visibles (los 3 extras ISAK están en BD pero no se ven).
- No se puede editar nada inline.
- No hay forma de saber qué fórmula generó cada derivado sin abrir docs.
- La tabla comparativa y la tabla de mediciones son redundantes (misma data
  en distinto formato).
- Densidad excesiva: 28 indicadores en pantalla saturan al profesional.

---

## 6. Objetivo del rediseño — Patrón a implementar

### Fusión Comparativa + Mediciones en UNA tabla interactiva

Una sola tabla con:
- **Indicador** (columna 1) con chevron expandible al hover.
- **N columnas de mediciones** (últimas 3 por default, configurable).
- Click en valor → editar inline (con confirm si es una medición de >7
  días, ver punto 6.3).
- Click en nombre del indicador → expandir fila con gráfico + interpretación
  clínica.

### Secciones colapsables

5 secciones agrupando los 28 indicadores:
1. **📏 Básicas** (4): Peso, % Grasa, Talla, IMC. **Abierta por default.**
2. **📐 Perímetros** (8): cintura, cadera, brazos, pantorrilla, muslo,
   cuello, pecho. **Cerrada.**
3. **🤏 Pliegues** (9 ISAK): los 6 base + 3 extras. **Cerrada.**
4. **🦴 Diámetros óseos** (3): húmero, fémur, muñeca. **Cerrada.**
5. **📊 Índices y derivados** (8): ICA, ICC, agua corporal, masa grasa,
   masa libre grasa, masa magra, masa residual, peso ideal, somatotipo.
   **Abierta por default.**

Cada section-head tiene badge con cuenta: "8 medidas" / "9 sitios ISAK".

Toolbar arriba con toggle **"Resumida / Completa"**:
- Resumida (default): solo BÁSICAS + ÍNDICES expandidos.
- Completa: todo expandido.

### Edit inline con safeguard para mediciones antiguas

Mediciones de los últimos 7 días → click en valor → edit directo + toast
"Guardado · recalculando…".

Mediciones de **más de 7 días** → click → modal confirm:
> **"¿Editar medición histórica?"**
> Esta medición es del **15 de junio de 2026** (hace 9 días). Editarla va
> a recalcular todos los derivados retroactivos y modificar los gráficos
> de evolución. ¿Continuar?
>
> [Cancelar] [Sí, editar]

Botón global en toolbar **"🔒 Editar medidas pasadas"** → al activar:
- Cambia a `🔓 Bloquear medidas pasadas` con fondo ámbar.
- Todas las celdas viejas pierden el lock y permiten edit directo sin
  confirm individual.
- Indicador visual de borde ámbar en cada celda desbloqueada.

### Recálculo de derivados con feedback visible

Al editar un valor base (pliegue / perímetro / peso / talla):
1. Toast "✓ Guardado · recalculando derivados…"
2. Las celdas read-only (`% grasa`, `masa libre de grasa`, `ICA`, `ICC`,
   `somatotipo`, etc.) entran en estado `recalc`:
   - Opacity 0.5
   - Animación `⋯` parpadeante en posición lateral
3. Después de 1.5-2s (cuando el server termina), vuelven a opacity 1 con
   los nuevos valores.
4. Toast "✓ Derivados recalculados".

### Detalle expandido por indicador

Cada fila tiene chevron ▶. Click → row.detail expandido en grid 2 columnas:

**Columna izquierda — gráfico**:
- SVG nativo con evolución longitudinal de todas las mediciones del
  paciente.
- Línea de tendencia + área con gradient del color del estado clínico
  (verde para tendencia ok, ámbar para vigilancia, rojo para alerta).
- **Línea horizontal de referencia** indicando umbral clínico (ej. "25%
  Sobrepeso (F)" para % grasa con dotted ámbar).
- Punto destacado del valor actual con label.
- Footer mono con: Máximo · Mínimo · Δ total · Ritmo.

**Columna derecha — interpretación clínica**:
- Eyebrow "SIGNIFICADO CLÍNICO".
- Badge clinical con clasificación actual ("Rango fitness", "Riesgo
  cardiometabólico bajo", "Tendencia saludable").
- Párrafo explicando qué mide el indicador con referencias académicas
  (OMS, AND, ACSM, ISAK, ARGOREF).
- **Mini escalera de rangos** con dots de color indicando el rango del
  paciente. Ejemplo para % grasa F:
  - 🔴 Esencial 10–13%
  - 🟢 Atlético 14–20%
  - 🟢 Fitness 21–24% ← Catalina
  - 🟠 Aceptable 25–31%
  - 🔴 Obesidad >32%
- Párrafo `.muted` con análisis específico del paciente.
- Footer `.ref` con referencia académica.

### Tags clínicos en valores actuales

Junto a cada valor de la última columna, badge con clasificación:
- Peso → `−4% vs inicial`
- % Grasa → `fitness` (verde)
- Cintura → `<80cm OK` (verde · referencia OMS F)
- IMC → `normal` / `sobrepeso` / `obesidad I`
- ICA → `saludable` / `vigilancia` / `riesgo`
- ICC → `normal F` / `vigilancia` / `riesgo alto`
- Pliegues → `P50` / `P75` (percentil ARGOREF)
- Agua corporal → `50.8 %` (porcentaje del peso)
- Masa residual → `20.9 %`
- Somatotipo → `Mesomorfo`

### Mini-chip de fórmula activa

Al lado del label de derivados que dependen de selector de fórmula del
paciente, mini-chip con la fórmula:
- `% Grasa` `Yuhasz`
- `Masa magra` `Boer`
- `Masa residual` `ISAK`
- `Agua corporal` `Watson`
- `Peso ideal` `Lorentz`

Estilo: `background:rgba(31,78,61,.08); color:var(--accent);
font-size:9px; border-radius:4px; padding:1px 5px`.

### Selector de fórmula con cards descriptivas

Panel separado arriba "Fórmulas activas del paciente" con 2 cards:
- **% de grasa** (Yuhasz activo) → botón "⇄ Cambiar fórmula (6 opciones)".
- **Masa magra** (Boer activo) → botón "⇄ Cambiar fórmula (7 opciones)".

Click → modal con grid de cards. Cada card:
- Nombre + autor académico
- Descripción 1-2 frases
- Chips de pliegues/datos requeridos
- Eyebrow "MEJOR PARA · {tipo de paciente}"
- Status verde "● Cumple con datos del paciente" o ámbar "⚠ Faltan: {lista}"
- Activa: border-accent + checkmark verde en esquina.

Click en card → confirm "¿Cambiar fórmula activa?" → recalcula TODAS las
mediciones del paciente (pasadas y futuras) con la nueva fórmula. Mostrar
loader "Recalculando 12 mediciones…".

### Somatocarta integrada en el detalle del Somatotipo

Cuando expandís la fila "Somatotipo H-C" en la sección Índices:
- **Columna izquierda**: la `<Somatocarta />` SVG nativa que ya existe
  (`apps/web/components/dashboard/antropometria/somatocarta.tsx`). Tiene
  punto del paciente + histórico de últimas 6 mediciones conectado por
  línea + las 13 zonas del manual Heath-Carter dibujadas.
- **Columna derecha**: interpretación de la categoría actual:
  > **Mesomorfo balanceado (3.2 · 4.1 · 2.6)**
  > Componente dominante: Mesomorfia (4.1) — robustez musculoesquelética.
  > Endo (3.2) y Ecto (2.6) están balanceados sin dominar.
  >
  > Catalina muestra un perfil típico de mujer con buena estructura ósea
  > y desarrollo muscular moderado, sin exceso de adiposidad ni linealidad
  > marcada.
  >
  > Evolución: en las últimas 6 mediciones la componente endomorfia ha
  > disminuido (3.5 → 3.2) mientras meso se mantiene estable, lo que
  > sugiere pérdida de tejido adiposo con preservación muscular.
  >
  > *Referencia: Carter JEL 2002 — Manual oficial Heath-Carter*

---

## 7. Lo que ya está construido (NO rediseñar)

- KPIs top: IMC / Clasificación / Tendencia 30D / % Grasa.
- Card del paciente sticky en sidebar izquierdo.
- Tabs principales del perfil (Resumen / Ficha clínica / Antropometría / ...).
- Botón "Tomar nueva medición".
- Somatocarta SVG (mantener componente, integrarla en el detalle).
- BMI chart SVG (mantener, mostrar abajo o como detalle).
- Weight evolution chart (deprecar — su info ahora vive en el detalle de
  Peso).

---

## 8. Preguntas abiertas para iteración con Claude Design

1. **¿Cuántas columnas de mediciones mostrar por default?** El mockup
   actual muestra 3 (últimas 3 fechas). En desktop podrían entrar 5-7. En
   mobile probablemente 2-3 con scroll horizontal. ¿Cuál es el patrón?

2. **¿Vista mobile?** El mockup v3 prioriza desktop. Para mobile la tabla
   ancha no funciona — probablemente cada fila es una card vertical con
   los valores apilados. ¿Cómo se ve la versión mobile?

3. **¿Posición de la sección "Fórmulas activas"?** Hoy va arriba de la
   tabla. ¿Conviene tenerla siempre visible, o colapsada en un drawer
   lateral?

4. **¿Cómo se ven los gráficos con 12+ mediciones?** El SVG actual del
   mockup tiene 10 puntos. Con 50+ mediciones (pacientes con 6 meses de
   seguimiento) ¿densificamos puntos, mostramos solo cada Nth, o usamos
   un range picker?

5. **¿Cómo manejar mediciones con datos faltantes?** Si un row no tiene
   pliegues, los derivados (% grasa Yuhasz) son null. ¿Mostramos "—" en
   esa columna o ocultamos el indicador entero?

6. **¿Confirmar al cambiar fórmula activa o no?** Cambiar de Yuhasz a
   Jackson-Pollock recalcula TODAS las mediciones del paciente
   (potencialmente 12+ rows con varios derivados cada una). Es una
   operación reversible pero costosa visualmente. ¿Va con confirm o
   sin?

7. **¿Somatocarta full-width o solo en detalle expandido?** Hoy es card
   separada full-width. La movemos al detalle del Somatotipo (más
   contextual) o queda visible siempre.

8. **¿Vista comparativa entre 2 mediciones específicas?** Útil para
   sessions de seguimiento: "compará la primera medición con la actual".
   ¿Lo metemos como modo de la tabla o como pantalla separada?

---

## 9. Referencias visuales

- Mockup HTML actual: `docs/reference/mockups/kcaelum-antropometria-lote3-v3.html`
- Mockup HTML v1 (referencia para tooltips): `docs/reference/mockups/kcaelum-antropometria-lote3-v1.html`
- Mockup HTML v2 (referencia para tabla fusionada): `docs/reference/mockups/kcaelum-antropometria-lote3-v2.html`
- Almendra (competidor — referencia visual de tabla comparativa): el
  usuario tiene screenshots, pedírselos si los necesitas.

---

## 10. Lo que necesito de vos (Claude Design)

1. Iterá visualmente sobre el mockup v3. Ajustá espaciados, jerarquías,
   colores, copy.
2. Sugerí variantes si ves cosas que se pueden simplificar (somos
   contrarios a la sobre-densidad).
3. Mostrame variantes para los puntos abiertos del §8.
4. Cuando algo esté pulido, exportá el HTML final actualizado o describí
   los cambios para que los implementemos.

**Lo que NO quiero**:
- Cambios de paleta de colores (verde botánico es la única identidad).
- Cambios de tipografía base (Big Shoulders / Inter Tight / Geist /
  Geist Mono).
- Decoraciones tipo glassmorphism / neumorphism.
- Iconos de Material o Font Awesome (usamos emojis sutiles o Lucide
  embedded en SVG).

Buena suerte 🌿
