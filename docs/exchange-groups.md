# Grupos de intercambio — decisión de arquitectura

> Etapa 2 del armador de planes. Documenta la decisión tomada en la migración
> `0008_exchange_groups.sql` y la justifica para futuros mantenedores.

---

## Qué es el sistema de intercambios

Es un método clínico estándar (ADA — American Dietetic Association, adoptado
ampliamente en nutrición clínica latinoamericana) para construir planes
alimenticios sin tener que sumar gramos uno por uno: los alimentos se agrupan
por **macros equivalentes por porción estándar**.

Por ejemplo, una "porción de almidón" aporta ~80 kcal con 15 g de carbohidratos
sin importar si es media taza de arroz, una papa mediana, dos cucharadas de
quinua cocida o un pan pequeño. El nutricionista decide "este paciente come 4
porciones de almidón al almuerzo" y después, dentro del grupo, el paciente (o
el sistema) elige el alimento específico.

Esto desacopla **cuántas porciones de qué grupo** (decisión clínica del nutri)
de **qué alimento específico** (preferencia del paciente, disponibilidad,
cultural).

## Los 7 grupos que usamos

| code | nombre | kcal | carbs (g) | prot (g) | grasa (g) | ejemplo |
|---|---|---|---|---|---|---|
| `starch` | Almidones | 80 | 15 | 3 | 1 | ½ taza arroz, papa mediana |
| `lean_protein` | Proteína magra | 55 | 0 | 7 | 2 | 30g pollo, 1 huevo |
| `fat` | Grasas | 45 | 0 | 0 | 5 | 1 cda aceite, ¼ palta |
| `fruit` | Frutas | 60 | 15 | 0 | 0 | 1 manzana mediana |
| `vegetable` | Verduras | 25 | 5 | 2 | 0 | 1 taza vegetales cocidos |
| `dairy` | Lácteos | 90 | 12 | 8 | 0 | 1 taza leche descremada |
| `legume` | Menestras | 120 | 20 | 8 | 1 | ½ taza lentejas cocidas |

Estos son los valores de referencia ADA estándar. **Para nutrición clínica
avanzada hay que ajustarlos** (subgrupos de proteína: muy magra, magra,
intermedia, alta en grasa; subgrupos de grasa: mono/poli/saturada). En Etapa 2
mantenemos los 7 grupos planos; cuando aparezca el caso se extiende sin
romper.

## Decisión: tabla nueva + FK desde foods

Evaluamos tres opciones:

### Opción A — descartada: solo una columna text en `foods.exchange_group`

Simple pero acopla los nombres de grupo a strings sueltos. Cambiar un nombre o
agregar un grupo requiere migrar muchas filas y arriesgar typos.

### Opción B — descartada: solo derivar del `category` existente

`foods.category` ya tiene info similar (`cereales`, `legumbres`, `frutas`…)
pero **no es 1:1**: por ejemplo `carnes`, `pescados` y `huevos` van todos al
mismo grupo `lean_protein`. Derivar a la vista en cada query es lento y
propenso a inconsistencias.

### Opción C — elegida: tabla `exchange_groups` + FK `foods.exchange_group_id`

- **Tabla `public.exchange_groups`** con los 7 grupos como filas. Macros
  por porción estándar en columnas duras (`kcal_per_serving`,
  `carbs_per_serving_g`, `protein_per_serving_g`, `fat_per_serving_g`).
  `code` único en snake_case para referencias estables desde código.
- **`foods.exchange_group_id`** nullable, FK a `exchange_groups(id)`
  `ON DELETE SET NULL`. Nullable porque hay alimentos sin grupo claro
  (bebidas, azúcares, comidas preparadas, snacks); para esos el armador por
  intercambios no aplica.
- **Backfill por `category`** en la misma migración: una sola sentencia
  `UPDATE foods SET exchange_group_id = ... WHERE category IN (...)` por
  grupo. Idempotente vía `WHERE exchange_group_id IS NULL`.

### Por qué C gana

- **Normalizado:** cambiar los kcal/porción de un grupo es un `UPDATE` de 1
  fila, no un cálculo del lado de la app.
- **Extensible sin romper:** agregar un grupo es `INSERT INTO exchange_groups`
  + ajuste de FK; el código existente que usa `foods.category` sigue
  funcionando.
- **Compatible con el catálogo actual:** ningún `foods.*` existente se borra
  ni renombra. La columna nueva es nullable y se rellena con backfill por
  category.
- **Vista clínica + vista por categoría coexisten:** el dashboard de
  `dashboard/foods` sigue mostrando por `category` (categoría natural); el
  armador por intercambios usa `exchange_group_id`.

## Cuándo NO se usa este modelo

- Armado de planes 100% libre (gramos a mano, sin agrupar). Sigue
  funcionando como hoy con `meal_items.food_id` directo.
- Catálogo administrativo (`dashboard/foods`). El nutri sigue creando
  alimentos por categoría; opcionalmente puede asignar grupo.
- Plan generado por IA. La IA no usa el sistema de intercambios; sigue
  trabajando sobre el catálogo de `foods` directo. El armador por
  intercambios es **complementario**, no reemplazo.

## Migraciones futuras (pensadas pero no hechas hoy)

- Subgrupos de proteína (muy magra, magra, intermedia, alta en grasa).
  Se haría agregando `parent_id` nullable a `exchange_groups` para una
  jerarquía simple.
- Equivalencias múltiples por alimento (un food = N porciones de su grupo
  dependiendo del peso). Hoy lo manejamos con `meal_items.quantity_g` y
  `household_measures`, pero un sistema más rico pondría tablas
  `food_servings(food_id, household_measure, equivalent_servings)`.
