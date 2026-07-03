# Prompt para Claude Code — PDF premium del plan (editorial + personalizable)

> **Cómo usar:** pega lo de abajo en Claude Code. Incluye una **migración aditiva**
> (campos de marca) que tendrás que aplicar en Supabase (te aviso al final).

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones de
`CLAUDE.md`.

## Objetivo

Rediseñar la exportación del plan a PDF para que sea un **entregable premium,
editorial y personalizable por cada nutricionista** — no un PDF genérico igual
para todos.

**Referencia visual obligatoria:** abre y mira
`docs/reference/Plan_alimentario_Milagros_Giglio.pdf`. Ese es el estilo objetivo:
fondo oscuro, tipografía serif itálica para títulos/nombres, etiquetas en
versalitas con color de acento, mucho aire, encabezado/pie en cada página con
nombre del nutri + tagline + número de página, portada con el nombre del paciente
grande. Reprodúcelo lo más fiel posible con `@react-pdf/renderer`.

## Parte 1 — Rediseño del PDF (archivo `apps/web/components/plan-pdf.tsx`)

Reemplaza el diseño actual por uno editorial con estas secciones (usa los datos
que YA existen: `meal_plans`, `meals`, `meal_items` con `foods(name)`, targets,
nombre del paciente, y los datos del profesional de `professionals`):

1. **Portada:** nombre del nutri + año arriba; "PLAN ALIMENTARIO"; nombre del
   paciente en serif grande; grilla de metadatos (vigencia/fechas, objetivo,
   estructura/n.º de comidas); pie "DOCUMENTO PERSONAL · USO CLÍNICO".
2. **Carga energética:** tabla de totales (calorías, proteína, carbos, grasa) con
   los targets del plan.
3. **Plan por comidas:** cada comida con su nombre y, si existe, su rango horario;
   los items renderizados como **opciones de intercambio** ("90 g pollo · 108 kcal
   **o** 75 g atún · 87 kcal …") cuando haya alternativas; si no, lista simple.
4. **Encabezado/pie en cada página:** nombre del nutri (izq), tagline (centro),
   "página X / N" (der).
5. **Firma final:** nombre del nutri + especialidad + fecha.

**Tipografía:** registra fuentes con `Font.register` (react-pdf soporta URLs de
TTF). Usa Google Fonts gratuitas que se acerquen al estilo: un serif elegante
para display (ej. **Cormorant Garamond** o **Playfair Display**, en itálica para
los títulos) y un sans limpio con `letterSpacing` para las versalitas/etiquetas
(ej. **Archivo** o **Inter**).

## Parte 2 — Personalización por nutricionista (marca)

Para que NO todos tengan el mismo diseño, agrega campos de marca configurables:

1. **Migración aditiva** `supabase/migrations/0010_professional_branding.sql`:
   `alter table public.professionals add column if not exists` →
   - `pdf_theme text default 'editorial_dark'`  (valores: `editorial_dark`, `clinical_light`)
   - `pdf_accent_color text default '#C8A24B'`   (color de acento, ej. dorado)
   - `pdf_tagline text`                          (ej. "Nutrirse bien no es restricción, es estrategia")
   Idempotente, nullable salvo los defaults. No toques datos existentes.
2. **UI en Configuración** (`settings/page.tsx` + `settings/actions.ts`): tres
   campos para que el nutri edite tema, color de acento y tagline. Guárdalos en
   `professionals` (extiende `updateProfile`).
3. **El PDF usa esos campos:** el color de acento y el tagline salen de la ficha
   del profesional; el `pdf_theme` elige entre el tema oscuro (como la referencia)
   y un tema claro/clínico equivalente. Si el campo está vacío, usa el default.

## Lo que NO hagas en esta tarea (anótalo como futuro)
- Día entreno / día descanso (dos variantes de macros) — requiere cambios al
  modelo del plan; queda para otra fase.
- Sección de "indicaciones clínicas" editable — otra fase.
- Subida de logo (storage) — otra fase.

## Verificación (antes de decir que terminaste)
1. `pnpm typecheck` pasa.
2. El PDF de un plan se ve editorial, con portada, tabla de macros, comidas y
   pie con tagling + paginación. Compáralo con la referencia.
3. Cambiar el color de acento / tagline en Configuración se refleja en el PDF.
4. Cambiar `pdf_theme` a claro produce una versión clara legible.
5. Dame un resumen de los archivos tocados y recuérdame aplicar la migración
   `0010` en Supabase.

=== FIN ===
