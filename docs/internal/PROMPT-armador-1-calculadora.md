# Prompt para Claude Code — Armador de planes · Etapa 1: Calculadora de requerimientos

> **Cómo usar:** abre Claude Code en este repo y pega todo lo que está debajo de
> `=== PEGAR DESDE AQUÍ ===`. Revisa los diffs antes de aprobar.
>
> Es la Etapa 1 de 4 del armador de planes clínico. Las siguientes:
> Etapa 2 (armador por intercambios), Etapa 3 (antropometría ISAK),
> Etapa 4 (lista de compras + salida con marca).

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones del repo
(TypeScript estricto, Server Components por defecto, `"use client"` solo donde
haya interactividad, Tailwind + componentes en `components/ui`, ver `CLAUDE.md`).

## Contexto y objetivo

Vamos a enriquecer la creación de planes con una **calculadora de requerimientos**
estilo herramienta clínica: calcular el gasto energético (TMB con Mifflin-St
Jeor), aplicar factor de actividad y ajuste por objetivo para obtener el VCT, y
repartir en macros (por % o por g/kg). Es la **Etapa 1** de un armador de planes
más grande, así que deja el código modular para reutilizarlo después.

Hoy el formulario en
`apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx` solo pide
"Calorías target", formato y notas, y se lo pasa al agente de IA
(`generateAndSavePlan` en `../actions.ts`). Queremos que el nutricionista pueda
**calcular** el VCT y los macros con la ficha del paciente, y que eso prellene el
plan. **No reemplaza la generación con IA: la complementa** (la calculadora le da
el VCT/macros que la IA debe respetar).

## Qué construir

### 1. Componente cliente `apps/web/components/dashboard/requirements-calculator.tsx` (`"use client"`)

- **Props:** datos del paciente que el page (server) le pasa: peso
  (`initial_weight_kg`), talla (`height_cm`), fecha de nacimiento (`birth_date`),
  sexo (`gender`).
- Calcula la **edad** desde `birth_date`.
- **Inputs interactivos:**
  - Factor de actividad (select): Sedentario `1.2`, Ligero (1–2 días) `1.375`,
    Moderado (3–4) `1.55`, Activo (5–6) `1.725`, Muy activo `1.9`.
  - Objetivo (select): Reducción de grasa `−300` kcal, Mantenimiento `0`,
    Aumento de masa muscular `+300`, Rendimiento `+200`.
  - Modo de macros (select): Porcentaje (%) o g/kg de peso.
  - Los 3 valores de macro (proteínas, carbohidratos, grasas) según el modo.
- **Cálculo en tiempo real (cliente):**
  - TMB Mifflin-St Jeor:
    - hombre = `10·peso + 6.25·talla − 5·edad + 5`
    - mujer  = `10·peso + 6.25·talla − 5·edad − 161`
  - VCT = `round(TMB × factor_actividad) + ajuste_objetivo`.
  - Macros en %: `prot = VCT·%/4`, `cho = VCT·%/4`, `grasa = VCT·%/9`.
  - Macros en g/kg: `gramos = g/kg · peso`.
  - Muestra el equivalente cruzado como referencia (g/kg cuando estás en %, y %
    cuando estás en g/kg).
  - Si el modo es %, valida que los 3 % sumen 100 y avisa si no (ej. "Total 95%").
- **Salida visible:** VCT (kcal) y gramos de cada macro, claro y legible, con el
  estilo limpio/minimalista de la app (NO el tema oscuro del prototipo).

### 2. Integración en `plans/new/page.tsx`

- El page ya lee al paciente; **amplía el `select`** para traer también
  `height_cm`, `birth_date`, `gender` (hoy trae `goal`, `initial_weight_kg`,
  `target_weight_kg`).
- Renderiza `<RequirementsCalculator />` arriba del formulario existente.
- El VCT calculado debe **prellenar** el campo "Calorías target"
  (`total_calories`). Lo más robusto: que el componente cliente controle ese
  input (input controlado compartido) sin romper el `action` existente.
- Si faltan datos del paciente (sin peso/talla/sexo/fecha de nacimiento), muestra
  un aviso suave: "Completa peso, talla, sexo y fecha de nacimiento en la ficha
  para calcular automáticamente", y deja que igual se pueda escribir el VCT a mano.

### 3. (Secundario) Guardar los macros objetivo del nutricionista

- Extiende `PlanRequest` en `packages/types/src/index.ts` con
  `target_protein_g?: number | null`, `target_carbs_g?: number | null`,
  `target_fat_g?: number | null` (opcionales).
- En `generateAndSavePlan`, si vienen esos valores del formulario, úsalos como
  objetivo del plan al insertar en `meal_plans` (en vez de los que devuelve el
  agente). Si no vienen, deja el comportamiento actual.
- Agrega los inputs ocultos correspondientes en el formulario para enviarlos.

## Lo que NO debes hacer

- No rompas la generación con IA actual.
- No cambies el esquema de la base en esta etapa (usa columnas que ya existen en
  `meal_plans`: `total_calories`, `target_protein_g`, `target_carbs_g`,
  `target_fat_g`).
- Nada de `localStorage`; usa estado de React.
- Mantén el diseño claro/menta de la app, no el tema oscuro del prototipo.

## Verificación (hazla antes de decirme que terminaste)

1. `pnpm typecheck` pasa.
2. Con un paciente con peso/talla/sexo/fecha de nacimiento: la calculadora
   muestra VCT y macros, y al cambiar actividad/objetivo/macros se actualiza al
   instante.
3. El VCT calculado aparece en "Calorías target" y se puede generar el plan.
4. Con un paciente sin esos datos: aparece el aviso y aún se puede escribir el VCT
   a mano.
5. Muéstrame un resumen de los diffs de cada archivo tocado.

=== FIN ===
