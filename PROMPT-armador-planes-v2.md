# Prompt para Claude Code — Armador de Planes v2 (TURBO)

> **Cómo usar (modo turbo):**
> 1. **Antes**: commitea o stashea cualquier diff pendiente. Árbol limpio.
>    Verifica que el lote del prompt anterior (`PROMPT-fix-consultas-batch-15.md`)
>    ya terminó y sus migraciones (0072-0075) están aplicadas en Supabase.
> 2. **Cierra** cualquier sesión activa de Claude Code (Ctrl+C dos veces).
> 3. **Re-lanza con bypass de permisos**:
>    ```
>    claude --dangerously-skip-permissions
>    ```
> 4. Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. **Déjalo correr sin atender**. Estimado: 4-6 horas. Solo se detiene en
>    operaciones destructivas (DROP, DELETE, reset --hard, push --force).
>
> ⚠️ **Riesgo del bypass**: Claude Code ejecuta comandos sin aprobación. Los
> guardarraíles viven dentro del prompt (abajo). Si algo sale mal, todo es
> recuperable vía `git revert` (commits frecuentes son clave).
>
> **Spec visual de referencia obligatoria**:
> `docs/reference/mockups/kcaelum-plan-builder-v2.html` — Claude Code debe
> abrir y respetar ese mockup como fuente de verdad de la UX. Si hay
> ambigüedad entre el prompt y el mockup, **gana el mockup**.
>
> **Migraciones a aplicar al final** (Bruno en Supabase SQL Editor):
> `0076`, `0077`, `0078`. Posibles 0079/0080 según decisiones de CC.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro peruano, sin voseo, sin argentinismos**.
Sigue siempre `CLAUDE.md` y `/docs/`. Lee también
`/docs/handoff-context.md` y `/docs/exchange-groups.md` antes de empezar.

**Spec visual obligatoria**: lee `docs/reference/mockups/kcaelum-plan-builder-v2.html`
ANTES de empezar a editar código. Ese mockup es la fuente de verdad de UX,
layout, copy, espaciados, tokens, y comportamiento por formato. Si tienes
duda sobre cómo se ve algo, abre el mockup.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

Ejecuta estos comandos PRIMERO:

```
git log --oneline -20
git status -s
ls supabase/migrations/ | tail -10
```

Si ves commits que ya hicieron parte de este backlog (mensajes con
`feat(plan-builder-v2):` o `refactor(plans):` referenciando el mockup v2),
**NO reinicies**. Identifica en qué bloque/tarea quedó la sesión anterior
y continúa desde la siguiente pendiente.

Si el árbol tiene cambios sin commitear que reconoces como parte del lote
anterior (fix consultas batch 15), commitéalos primero con un mensaje
apropiado y después continúa.

## Contexto y objetivo

**El armador de planes actual está roto y limitado.** Bruno auditó el
flujo en producción y confirmó:

1. Hoy hay 5 modalidades en el selector (intercambios, flexible, estricto,
   texto libre, IA) pero **TODAS llevan al mismo builder genérico vacío**.
   Solo el título y el `format` persistido cambian. La UX colapsa a
   intercambios siempre.
2. El builder de intercambios INTA es funcional pero la UX no compite con
   Almendra (que tiene matriz comidas × grupos con stepper +/-).
3. No existe un builder para formato Estricto (Lun-Dom con día libre).
4. No existe un builder para formato Texto libre (textarea estructurado).
5. El generador IA está stubeado.
6. No hay diferenciales contra Almendra: lista de compras peruana,
   multi-semana progresión, validador clínico visible, dietas especiales
   1-click.

**Objetivo del lote:**

Refactor completo del armador hacia el diseño v2 del mockup. 5 builders
distintos según el formato elegido, sidebar con validador clínico + lista
de compras peruana, panel multi-semana, dietas especiales 1-click, sección
"¿Ya tienes una base?" con 2 opciones (plantilla / plan anterior).

## MODO TURBO — sin pedir permiso, salvo lo verdaderamente destructivo

Tienes `--dangerously-skip-permissions` activo. PERO el contenido de este
prompt sigue siendo la autoridad sobre qué SÍ y qué NO hacer.

### ✅ HAZ sin preguntar:
- Ediciones, creación, refactors.
- `git add <files>`, `git commit -m "..."`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `npx`, `mkdir`, `ls`, `cat`, `head`, `tail`, `grep`, `find`.
- Crear migraciones nuevas aditivas e idempotentes.
- Crear componentes nuevos, dividir archivos largos en sub-componentes.
- Documentar decisiones ambiguas en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE (a pesar del bypass):
- `git reset --hard`, `git push --force`, `git rebase` que reescriba historia.
- `rm -rf` de directorios grandes (más de 3 archivos).
- Editar `.env*` para agregar/quitar/modificar secretos.
- Aflojar políticas RLS o eliminarlas.
- `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM <tabla>` sin WHERE
  muy acotado. El refactor del armador NO debe destruir planes existentes
  ni cambiar el contrato de `meal_plans`. Toda evolución de schema es
  aditiva (nuevas columnas con default seguro).
- Llamar a la API de Anthropic más de 2 veces durante el desarrollo del
  generador IA (cuesta dinero, no probar en loop).
- Tocar `apps/web/components/landing/*`.
- Tocar `apps/web/components/dashboard/consultations/*` (otro lote en curso).

Para detenerte: imprime `## ⛔ NECESITO TU CONFIRMACIÓN` con explicación
y espera. NO ejecutes y pidas perdón después.

### Reglas de avance:
- Avanza por el backlog **en orden**, commiteando por tarea con mensaje
  claro (`feat(plan-builder-v2): ...`, `refactor(plans): ...`,
  `feat(plans-shopping-list): ...`).
- No `git add .`; solo los archivos de la tarea.
- Si una decisión es ambigua, elige la opción estándar peruana clínica,
  documenta en `docs/handoff-context.md` y sigue.
- Castellano neutro peruano. Nunca voseo. Nunca "vos", "tenés", "che", "pibe".

## VELOCIDAD MÁXIMA — patrones obligatorios

- **Batch bash**: combina con `&&`. Ej:
  `pnpm typecheck && git add <files> && git commit -m "..."`.
- **Reads paralelos**: si necesitas leer 3+ archivos para entender contexto,
  pídelos en UNA batch.
- **Una sola pasada por feature**: migración + tipos + componente + UI van
  en el mismo commit cuando son del mismo bloque del backlog.
- **No re-leer archivos** que ya leíste en esta sesión.
- **Commits descriptivos en una línea**.
- **Si build falla**: reintenta 1 vez con análisis. Si falla de nuevo,
  marca 🟡 Bloqueada, commitea lo estable, sigue con la siguiente
  independiente. No loop infinito en una sola.

## SELF-HEALING

- Si `pnpm typecheck` falla: máximo 2 intentos. Después documenta como
  🟡 Bloqueada y sigue.
- Si una migración conflictúa: renombra al siguiente correlativo libre.
- Si red falla: 1 reintento con delay corto, sino 🟡 Bloqueada.
- **Nunca esperes >2 min** sin progreso. Cancela y sigue.

---

## BACKLOG (en orden)

### Lote A — Shell + selector de formato + targets + sidebar (4 commits)

1. **Migración `0076_meal_plan_format_v2.sql`** — aditiva, idempotente.
   Extiende el enum/text `format` de `meal_plans` con valores nuevos y
   agrega columnas para los targets editables, modo de macros y base
   inicial.
   ```sql
   -- Nuevos formatos del armador v2: intercambios, flexible, estricto,
   -- texto, ia. Se mantienen los valores legacy (flexible, strict).
   alter table public.meal_plans
     add column if not exists builder_format text
       check (builder_format in
         ('intercambios','flexible','estricto','texto','ia'))
       default 'intercambios',
     add column if not exists target_calories_override integer,
     add column if not exists macros_mode text
       check (macros_mode in ('pct','grams','grams_per_kg'))
       default 'pct',
     add column if not exists base_source text
       check (base_source in ('blank','template','previous_plan'))
       default 'blank',
     add column if not exists base_source_id uuid,
     add column if not exists weeks_total integer default 1,
     add column if not exists progression_strategy text;

   -- Mantener compat: si format = 'strict' → builder_format = 'estricto'
   update public.meal_plans
     set builder_format = case
       when format = 'strict' then 'estricto'
       when format = 'flexible' then 'flexible'
       else 'intercambios'
     end
     where builder_format is null;
   ```

2. **Página `/plans/new` rediseñada** — selector de 5 formatos (cards)
   + panel "¿Ya tienes una base?" + targets calóricos editables + macros
   con selector de modo (%/g/g·kg) + sidebar con preview de diferenciales.
   - Archivo: `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx`.
   - Render según mockup `kcaelum-plan-builder-v2.html` líneas 1187-1500.
   - Cards de formato son `<Link>` que pasan `?format={valor}` al builder.
   - Targets: input numérico para kcal (default desde requirements
     calculator). Macros: 3 inputs (P/C/G) con selector de modo.
     - Modo `pct`: suma debe dar 100. UI valida.
     - Modo `grams`: kcal totales se deben corresponder con macros.
       Mostrar kcal calculadas vs target.
     - Modo `grams_per_kg`: input por kg corporal del paciente.
   - "¿Ya tienes una base?": 2 opciones (Plantilla / Plan anterior).
     Cargar lista de plantillas del profesional + planes anteriores del
     paciente. Al seleccionar, prellenar el builder con esa base.

3. **Builder shell con tabs/switcher de variante** — un layout único
   que renderiza el builder específico según `searchParams.format`.
   - Archivo: `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/builder/page.tsx`.
   - Layout: contenido principal (2/3) + sidebar (1/3).
   - Sidebar: validador clínico (placeholder por ahora) + lista compras PE
     (placeholder) + panel multi-semana.
   - El contenido principal usa un dispatcher React Server Component que
     según `format` renderiza:
     - `<BuilderIntercambios />` (lote B)
     - `<BuilderFlexible />` (lote C)
     - `<BuilderEstricto />` (lote D)
     - `<BuilderTexto />` (lote E)
     - `<BuilderIA />` (lote E)

4. **Sidebar sticky con 3 paneles** — componente
   `apps/web/components/dashboard/plan-builder/sidebar.tsx`.
   - Panel 1: **Validador clínico**. Recibe targets + paciente, verifica
     reglas básicas (proteína ≥ 0.8g/kg, déficit ≤ 25%, micros mínimos
     según objetivo). Render badges verde/amber/rojo por regla.
   - Panel 2: **Lista de compras peruana**. Stub por ahora con texto
     "Se genera al guardar el plan". El cálculo real va en lote F.
   - Panel 3: **Multi-semana progresión**. Selector de semanas (1-12)
     y estrategia (lineal, ondular, plateau). Persiste en
     `weeks_total` y `progression_strategy`.

**Verificación Lote A**:
- `/plans/new` muestra 5 cards de formato + base + targets + macros.
- Click en una card lleva al builder con esa variante.
- Sidebar visible en el builder con 3 paneles.
- `pnpm typecheck` verde.

---

### Lote B — Builder Intercambios INTA (refactor del existente)

5. **`<BuilderIntercambios />` con matriz comidas × grupos**.
   - Archivo: `apps/web/components/dashboard/plan-builder/builder-intercambios.tsx`.
   - Replica el patrón Almendra: tabla con comidas en filas (Desayuno,
     Media Mañana, Almuerzo, Media Tarde, Cena, Pre/Post entreno opcional)
     y grupos INTA en columnas (Lácteos, Verduras, Frutas, Carbohidratos,
     Proteínas Magras, Proteínas Medias, Proteínas Altas, Grasas, Azúcares).
   - Cada celda: stepper +/- con número de intercambios.
   - Sumatoria por columna (total intercambios del día por grupo).
   - Sumatoria por fila (total kcal de esa comida).
   - Totales del día abajo: kcal, P, C, G calculados con factores INTA.
   - Comparación con targets (delta verde/amber/rojo).
   - Botón "Mis equivalencias" dropdown que abre selector de equivalencias
     custom del profesional (ya existe en migración 0069).
   - Render según mockup líneas 1528-1638 (`data-builder-variant="intercambios"`).

6. **Auto-suma + validación clínica en tiempo real**.
   - Al cambiar cualquier celda, recalcular totales y disparar
     `validator.check(targets, totals)`.
   - Si quedan más de 50 kcal sobre/bajo target, mostrar banner amber.
   - Si la proteína es <0.8 g/kg, banner rojo.

**Verificación Lote B**:
- Crear plan intercambios: matriz se renderiza, stepper funciona, totales
  cuadran.
- Cambiar valores actualiza sidebar validador en tiempo real.

---

### Lote C — Builder Flexible (equivalencias custom)

7. **`<BuilderFlexible />` con equivalencias del profesional**.
   - Archivo: `apps/web/components/dashboard/plan-builder/builder-flexible.tsx`.
   - Mockup líneas 1638-1758 (`data-builder-variant="flexible"`).
   - Diferencia con intercambios: en vez de los 9 grupos INTA fijos, usa
     las equivalencias custom del profesional (tabla `food_exchange_groups`
     y `food_exchange_portions` de migración 0069).
   - UI: lista de comidas con dropdown por celda para elegir equivalencia
     + cantidad (porciones).
   - Donut por grupo de equivalencia para visualizar distribución.

**Verificación Lote C**:
- Crear plan flexible usando equivalencias custom.
- Donut se actualiza en tiempo real.

---

### Lote D — Builder Estricto (Lun-Dom + día libre)

8. **`<BuilderEstricto />` con grid 7 días × comidas + día libre toggle**.
   - Archivo: `apps/web/components/dashboard/plan-builder/builder-estricto.tsx`.
   - Mockup líneas 1758-1869 (`data-builder-variant="estricto"`).
   - Grid: Lun-Dom en columnas, comidas en filas.
   - Cada celda: editor de comida con autocomplete del catálogo
     `foods` (existe). Para cada alimento: gramaje exacto (g o ml).
   - Toggle por día "Día libre" — si on, esa columna se marca como flex
     (paciente come lo que quiera, con guías). Persiste en jsonb del plan.
   - Botón "Copiar día" → duplica un día a otro.
   - Botón "Días modelo" → permite definir Lun-Mié-Vie como un modelo y
     Mar-Jue como otro (común en deportistas).
   - Sumatoria de macros por día y semanal.

**Verificación Lote D**:
- Crear plan estricto con 7 días distintos.
- Marcar Domingo como día libre.
- Copiar Lun a Mar.

---

### Lote E — Builder Texto libre + Builder IA

9. **`<BuilderTexto />` — textarea estructurado por comidas**.
   - Archivo: `apps/web/components/dashboard/plan-builder/builder-texto.tsx`.
   - Mockup líneas 1869-1939.
   - Textarea grande con secciones por comida (Desayuno, Almuerzo, Cena,
     etc.) — usar formato Markdown ligero (`## Desayuno` como separador).
   - Botones de quick-fill: "Insertar plantilla peruana", "Insertar
     comida típica del paciente" (lee `patient.typical_meals`).
   - Sin cálculo automático de macros (el profesional escribe en libre).
   - Pero el validador clínico de la sidebar se desactiva con mensaje
     "Modo texto libre: validación desactivada".

10. **`<BuilderIA />` — generador con Claude Sonnet 4.6**.
    - Archivo: `apps/web/components/dashboard/plan-builder/builder-ia.tsx`.
    - Mockup líneas 1939-2030.
    - Reutiliza el agente existente `packages/agents/src/plan-generator.ts`.
    - UI: textarea con prompt opcional del profesional ("Plan para deportista
      vegetariano con gastritis"), targets ya vienen del shell, paciente
      del context.
    - Botón "Generar". Mientras genera, mostrar skeleton.
    - Una vez generado, mostrar el plan en formato editable (puede pasar
      al builder de Intercambios o Estricto según el formato sugerido).
    - **Importante**: NO probar en loop. Cada llamada cuesta dinero.
      Probar 1-2 veces como máximo durante el desarrollo.

**Verificación Lote E**:
- Plan texto libre: escribir y guardar.
- Plan IA: generar 1 vez con un prompt simple y verificar que vuelve
  estructura editable.

---

### Lote F — Diferenciales (5 features que Almendra NO tiene)

11. **Lista de compras peruana automática**.
    - Migración `0077_plan_shopping_list.sql` (opcional, si el cálculo
      requiere persistencia).
    - Función pura que toma un plan (cualquier formato) y devuelve una
      lista agrupada por categoría (Verduras, Frutas, Lácteos, Carnes,
      Granos, Otros) con cantidades sumadas para la semana.
    - Soporta nombres peruanos: "camote" no "boniato", "palta" no
      "aguacate", "choclo" no "elote", "ají amarillo", "rocoto", "frejol
      canario", "kiwicha", "quinua", "huacatay", etc.
    - Render en sidebar (Panel 2 del Lote A) reemplazando el placeholder.
    - Botón "Descargar PDF lista compras" — usa `@react-pdf/renderer`.

12. **Multi-semana progresión visualizada**.
    - El campo `weeks_total` + `progression_strategy` del Lote A se
      visualiza con un gráfico de progresión de kcal/macros por semana.
    - Estrategias:
      - `lineal`: misma kcal todas las semanas.
      - `ondulada`: +/- 200 kcal alternando semanas.
      - `plateau`: bajar 100 kcal cada 3 semanas.
    - El builder muestra solo la semana actual; el resto se calcula al
      guardar.

13. **Co-creación con paciente** (preview básico).
    - Toggle "Plan colaborativo" — al activar, genera un share token
      (tabla `plan_share_tokens` ya existe, migración 0027) con permiso
      de "comentar" (no editar).
    - Link copiable que el paciente abre en `/n/[slug]/plan/[token]` y
      puede dejar comentarios por comida ("no me gusta el pescado",
      "prefiero pollo"). El profesional ve los comentarios en el builder.
    - Crear ruta y vista de paciente mínima (read-only + textarea por
      comida).
    - **Si esto es muy grande, mockéalo como toggle + link copiable y
      deja para otro lote la vista del paciente.** Documenta en
      `docs/handoff-context.md`.

14. **Validador clínico expandido**.
    - Sidebar Panel 1 del Lote A — implementar las reglas:
      - Proteína: 0.8-2.2 g/kg según objetivo.
      - Carbohidratos: 45-65% calorías.
      - Grasas: 20-35% calorías.
      - Fibra: ≥25g/día.
      - Hierro/calcio si embarazo o adolescencia.
      - Avisos si embarazo o lactancia (modificar requerimientos).
      - Avisos si gastritis (irritantes), diabetes (azúcares simples), etc.
    - Render badges con verde/amber/rojo.
    - Click en una regla muestra detalle expandible con la fuente
      (referencia OMS, FAO, MINSA Perú).

15. **8 dietas especiales 1-click**.
    - Panel debajo del selector de formato (mockup, ver sección dietas).
    - Botones que aplican un preset al builder activo:
      - Hipocalórica
      - Cetogénica
      - Mediterránea
      - Vegetariana
      - Vegana
      - Diabética
      - Sin gluten
      - Hipertensión (DASH)
    - Cada preset ajusta targets + filtra catálogo + setea recomendaciones.
    - Migración opcional `0078_plan_diet_preset.sql`:
      ```sql
      alter table public.meal_plans
        add column if not exists diet_preset text;
      ```

**Verificación Lote F**:
- Lista de compras se genera al guardar.
- Multi-semana muestra gráfico.
- Co-creación genera link.
- Validador muestra badges.
- 8 dietas funcionan como presets.

---

## Anti-patrones técnicos

- No envolver `redirect()` ni `revalidatePath()` en `try/catch`.
- No usar `NEXT_PUBLIC_` para secretos. La key de Anthropic vive en
  server-only.
- No commitear `.env*`.
- No DROP nada. Todas las migraciones son aditivas. `meal_plans` existentes
  deben seguir funcionando con `builder_format` mapeado desde `format`.
- Un bloque del backlog = uno o más commits (no más de 4 commits por
  bloque para no fragmentar demasiado).
- Castellano peruano neutro siempre.
- **Nunca llames a la API de Anthropic más de 2 veces durante el
  desarrollo del lote E**. Stubea con un response fake para iterar UI.

## Verificación final (antes del REPORTE)

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual: visitar `/dashboard/patients/<id>/plans/new`, probar cada uno
   de los 5 formatos, llegar al builder, probar que carga sin error
   (no hace falta probar guardar para los 5; con 2-3 es suficiente para
   la verificación CC).
6. Plan intercambios real guardado y visible en la lista de planes del
   paciente.
7. Lista de compras peruana se renderiza para un plan guardado.

## REPORTE FINAL (extendido)

Al terminar el backlog, imprime:

```markdown
# Resumen del lote — Armador de Planes v2

## Tareas completadas (con commits)
- ✅ Lote A bloque N — <hash> <título>
- ...

## Tareas bloqueadas
- 🟡 Lote X bloque Y — <razón> — <qué intentaste>

## Migraciones para aplicar (en orden, Bruno las corre en Supabase SQL Editor)
1. `0076_meal_plan_format_v2.sql` — extiende meal_plans con builder_format,
   targets, macros_mode, base, multi-semana
2. `0077_plan_shopping_list.sql` — (si aplicó) persistencia lista compras
3. `0078_plan_diet_preset.sql` — (si aplicó) preset de dieta especial

## Decisiones documentadas
- `docs/handoff-context.md`: <breve descripción>

## Lo que quedó pendiente (Bruno hace manual)
- Aplicar las migraciones de arriba en Supabase.
- Verificar visualmente en producción los 5 builders.
- Probar co-creación end-to-end con un paciente real (si quedó stubeado,
  el siguiente lote tendrá que implementar la vista del paciente).
- Definir copy final de los 8 presets de dieta (los textos del prompt son
  borradores).

## Sugerencia de próximo paso
<1-2 frases>
```

=== FIN ===
