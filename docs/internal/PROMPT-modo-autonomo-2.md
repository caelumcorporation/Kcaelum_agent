# Modo autónomo · Lote 2 — Plataforma Nutri (backlog extenso)

> **Cómo usar:**
> 1. **Antes de empezar (tú):** commitea el diff pendiente y aplica la migración
>    `0010_professional_branding.sql` en Supabase. Arranca de árbol limpio.
> 2. Un **solo terminal**. Activa auto-aceptar ediciones (Shift+Tab → "accept
>    edits on").
> 3. Pega todo lo de abajo (desde `=== PEGAR DESDE AQUÍ ===`) y déjalo correr.
> 4. Te detendrá solo para lo peligroso. Revisa los commits cuando vuelvas.

---

=== PEGAR DESDE AQUÍ ===

Vas a trabajar en **modo autónomo, lote largo**, en este repo (Plataforma Nutri).
Respóndeme en **castellano neutro, sin voseo**. Sigue siempre `CLAUDE.md` y
`/docs/`.

## Cómo trabajar
- Avanza por el backlog **en orden, sin pedir permiso por cada edición**. Sé
  exhaustivo; usa el contexto que necesites.
- Después de **cada** tarea: `pnpm typecheck` (+ `pnpm build` si es grande),
  arregla lo que rompas, y haz **un commit** por tarea con mensaje claro. Cada
  tarea = un commit = punto de restauración.
- Tras cada commit, escribe una línea de resumen (qué hiciste + hash) y sigue
  **sin esperarme**.
- Commitea **solo los archivos de la tarea** (no `git add .` a ciegas).

## Migraciones (importante)
- Si una tarea necesita cambios de esquema, escribe una **migración aditiva e
  idempotente** (`add column if not exists`, `create table if not exists`, seeds
  con `on conflict do nothing`), numerada correlativa (`0011_...`, `0012_...`),
  y escribe el código que la usa. **NO puedes aplicarla tú** (no tienes acceso a
  la base). Al FINAL del lote, dame una **lista consolidada de migraciones a
  aplicar**, en orden. El typecheck/build debe pasar igual aunque la migración no
  esté aplicada.
- **Nunca** migraciones destructivas (DROP/DELETE/alterar tipos que pierdan
  datos).

## Guardarraíles (detente y pregúntame antes de)
- Borrar o perder datos; `git reset --hard`, `git push --force`, reescribir
  historia; borrar archivos en masa; tocar/exponer secretos (`.env*`) o aflojar
  RLS/seguridad; cualquier cosa irreversible que no se deshaga con `git revert`.
- Todo lo demás (código, archivos nuevos, migraciones aditivas, deps normales):
  adelante.

## Decisiones de arquitectura
Si algo es ambiguo, elige la opción más estándar y mantenible, **documenta la
decisión en `docs/`** (un párrafo) y sigue. La reviso por los commits.

## Contexto de lo que YA existe (no lo rehagas)
Etapas 1-4 del armador, antropometría (pliegues, Σ6, Holway, ICC/ICT, ISAK),
hardening del Plan Generator, Daily Coach cableado, landing reposicionado, slug
amistoso, PDF premium + branding (migración 0010). El backlog de abajo es **todo
nuevo**.

---

## BACKLOG

### Bloque A — Pulido y robustez (rápido, sin grandes decisiones)
1. **Editar plan post-generación:** UI para agregar/quitar/editar items de una
   comida y ajustar gramos en un plan ya guardado (hoy es "tomar o tirar"). Server
   actions + revalidate.
2. **Plantillas de plan:** UI para guardar un plan existente como `plan_template`,
   listarlas, y "generar plan desde plantilla X". La tabla `plan_templates` ya
   existe — úsala.
3. **Duplicar plan / nueva versión:** botón para clonar un plan (nuevo ciclo) con
   sus comidas e items.
4. **Estados de carga y vacíos:** skeletons y empty states consistentes en
   pacientes, planes, citas, alimentos, packs.
5. **Errores amistosos en todos los formularios:** aplicar el patrón del slug
   (mensajes claros, no errores crudos de Postgres) a pacientes, alimentos, packs
   y citas.

### Bloque B — Adherencia y motor adaptativo (tu diferenciador)
6. **Panel de adherencia en la ficha del paciente:** mostrar los `meal_logs`,
   `weight_logged` (de `measurements` con `source='daily_coach'`) y un gráfico de
   tendencia de peso. Datos que ya llegan del Daily Coach.
7. **Resumen de adherencia:** % de comidas registradas, racha, último registro —
   derivado de `meal_logs`.
8. **Bandeja de alertas del nutri:** inbox que liste `agent_actions` tipo
   `alert_clinical` / `alert_tca` / `alert_suplemento_prohibido` /
   `alert_plan_change_request`, con marcar-como-visto (migración aditiva si hace
   falta un campo `seen_at`).
9. **Motor adaptativo v1:** con la tendencia de peso + ingesta registrada, estimar
   el gasto real y **sugerir** un ajuste de calorías (estilo MacroFactor). Es una
   sugerencia para el nutri, NO automática. Documenta el método en `docs/`.

### Bloque C — Enriquecer el plan clínico (desde el entregable de referencia)
> Referencia visual: `docs/reference/Plan_alimentario_Milagros_Giglio.pdf`.
10. **Día entreno / día descanso:** permitir dos variantes de macros/comidas en un
    plan. Migración aditiva + UI + reflejarlo en el PDF.
11. **Horarios por comida:** rango horario opcional por `meal` (migración aditiva
    + UI + PDF).
12. **Indicaciones clínicas por plan:** secciones editables (horarios, reglas no
    negociables, digestión, hidratación, consulta) que salgan en el PDF. Migración
    aditiva (p. ej. `meal_plans.clinical_notes` jsonb) + UI + PDF.
13. **Alternativas de intercambio por slot:** revisar el modelo de `meal_items` y
    asegurar que un slot pueda tener varias alternativas que el PDF renderice como
    "X o Y o Z".

### Bloque D — Agentes IA restantes (siguen el patrón de `plan-generator.ts`)
14. **Onboarding agent:** implementar (anamnesis / primer contacto). Stub → real.
15. **Progress analyst:** implementar — resume progreso del paciente con mediciones
    + adherencia.
16. **Recipe assistant:** implementar — sugiere recetas/variantes para las comidas
    del plan.

### Bloque E — Antropometría avanzada
17. **Tablas de referencia Holway por edad y sexo:** migración seed + percentiles
    precisos (hoy es aproximado).
18. **Diámetros óseos + somatotipo (Heath-Carter):** migración aditiva + cálculo +
    UI.

### Bloque F — Calidad e infraestructura (alto valor, bajo riesgo)
19. **Tests unitarios de cálculos puros** con Vitest: TMB, macros, Σ6, percentiles
    Holway, ICC/ICT, rotación de proteínas de la lista de compras. Configura Vitest
    si no está.
20. **Tests de las Server Actions clave** (mock de Supabase): crear paciente,
    generar plan, guardar medición.
21. **Validación de RLS con dos profesionales:** script o test que confirme que un
    profesional no ve los datos del otro; documenta el resultado en `docs/`.
22. **SEO y accesibilidad:** meta tags (title/description/OpenGraph) del landing y
    de la página pública `/n/[slug]`; labels/aria en formularios.

### Bloque G — Limpieza
23. **Ordenar la raíz:** mueve los `PROMPT-*.md` de la raíz a `docs/internal/`
    (no los borres). Commit aparte.

---

Empieza por la tarea 1 y avanza hasta donde llegues. Al final dame:
- **Resumen general** de lo hecho.
- **Lista de commits** (hash + título).
- **Lista de migraciones a aplicar** en Supabase, en orden.
- Lo que quedó pendiente o ambiguo.

=== FIN ===
