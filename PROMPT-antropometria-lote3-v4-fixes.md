# PROMPT — Antropometría Lote 3 · arreglos v4 (para Claude Code · TURBO)

> **Cómo usar (modo turbo):**
> 1. Árbol git limpio. Lotes anteriores pusheados a main.
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. Relanza: `claude --dangerously-skip-permissions`
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Estimado: 1-2h. Sin migraciones nuevas.
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits frecuentes.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en castellano neutro peruano, sin voseo, sin argentinismos.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

**Base visual:** `docs/reference/mockups/kcaelum-antropometria-lote3-v4.html`.
Estos cambios corrigen el mockup v3 ya implementado en main. NO cambian
fórmulas ni queries: tocan colores semánticos, tags, edición histórica y
sticky. Mantener sistema v8 (cream `#F5EFE4` + verde botánico `#1F4E3D`,
Big Shoulders / Inter Tight / Geist / Geist Mono).

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd && git branch --show-current && git log --oneline -10 && git status -s && pnpm typecheck
```

Tienes que estar en `main` con árbol limpio y typecheck verde.

Si ves commits que ya hicieron parte de este backlog
(`fix(antropometria-v4):`, `refactor(antropometria):`, `feat(higher-is-better):`),
continúa desde donde quedaste, no reinicies.

## MODO TURBO — sin pedir permiso salvo lo destructivo

### ✅ HAZ sin preguntar:
- Ediciones, refactors, división en sub-componentes.
- `git add <files>`, `git commit`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `grep`, `find`, `cat`, `head`, `tail`.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- DROP TABLE/COLUMN, TRUNCATE, DELETE FROM sin WHERE.
- Cambiar fórmulas en `lib/anthropometry/calculations.ts`,
  `body-fat.ts`, `muscle-mass.ts`, `somatotype.ts` (están validadas con
  referencias académicas).
- Cambiar queries de Supabase o server actions de antropometría.
- Tocar `apps/web/components/dashboard/consultations/*`,
  `apps/web/components/landing/*`, plan builder.
- Tocar `globals.css` para cambiar `--warn` (ver decisión zanjada abajo).

### Reglas de avance:
- Commit por bloque (`fix(antropometria-v4): bloque N - ...`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro siempre.

---

## ⚠️ Decisión previa — ámbar único (YA ZANJADA)

**Usar `#B08D2E`** (token `--warn` ya definido en
`apps/web/app/globals.css` líneas 33-34 y 83-84, con sus variantes
`--warn-tint` `rgba(176,141,46,.14)` y `--warn-ink` `#6b4d0f`).

El mockup v4 ya fue actualizado para usar `#B08D2E` (no `#B45309`). En
código: usar siempre `var(--warn)`, `var(--warn-tint)`, `var(--warn-ink)`,
nunca hardcodear hex.

**Fix bonus en este lote:** corregir
`apps/web/app/(dashboard)/dashboard/patients/[id]/reportes/compare/page.tsx`
líneas 232 y 329 que tienen `#B45309` hardcoded — reemplazar por la
constante o variable correspondiente (`'#B08D2E'` si es JS string para
SVG, o mejor: extraer a constante en un archivo de tokens).

---

## 1 · `lib/anthropometry/` — dirección clínica por indicador

Crear `apps/web/lib/anthropometry/indicator-meta.ts` con un mapa
exportado `INDICATOR_META` que defina por cada indicador:

- `label: string`
- `higherIsBetter: boolean | null`
  - `true` → subir es deseable (masa libre grasa, masa magra, masa muscular)
  - `false` → bajar es deseable (peso, % grasa, IMC, cintura, ICA, ICC, pliegues)
  - `null` → neutro (agua corporal, masa residual, peso ideal, talla, somatotipo)
- `unit?: string`

Es la **fuente de verdad** para colorear flechas y deltas en toda la app.

Indicadores a incluir como mínimo: `weight_kg`, `body_fat_percent`, `bmi`,
`height_cm`, `waist_cm`, `hip_cm`, `ica`, `icc`, `fat_mass_kg`,
`fat_free_mass_kg`, `lean_body_mass_kg`, `residual_mass_kg`,
`body_water_total_kg`, `ideal_weight_kg`, `somatotype`, los 9 pliegues
ISAK (`tricep_mm`, `bicep_mm`, `subscapular_mm`, `suprailiac_mm`,
`abdominal_mm`, `thigh_mm`, `axilar_medial_skinfold_mm`,
`muslo_medial_skinfold_mm`, `torax_skinfold_mm`).

---

## 2 · `antropometria-comparativa.tsx` — flechas por DESEABILIDAD

Hoy colorea por dirección numérica (▼ verde / ▲ rojo). Cambiar a:

```ts
function arrowState(
  delta: number,
  higherIsBetter: boolean | null,
): 'good' | 'bad' | 'neutral' {
  if (delta === 0 || higherIsBetter === null) return 'neutral';
  return (delta > 0) === higherIsBetter ? 'good' : 'bad';
}
```

- `good`    → `var(--ok)` (verde)
- `bad`     → `var(--err)` (rojo)
- `neutral` → `var(--ink-faint)` (gris)

La flecha (▲ / ▼ / ●) sigue siendo direccional, solo el COLOR cambia.

Clave: en **masa libre grasa / masa magra / masa muscular**, una **caída**
debe verse en **rojo** (alerta de pérdida muscular). Bug a corregir: en v3
"masa libre grasa" mostraba ▲ verde sobre un valor que bajaba.

Aplicar la misma lógica en:
- Tabla comparativa (cada celda con flecha)
- KPI "Tendencia 30D" del header
- Chart-meta de los detalles expandidos
- Cualquier otro lugar que muestre cambio entre 2 mediciones

---

## 3 · Tags clínicos — separar JUICIO de DESCRIPTOR

Solo llevan color de estado (`ok` / `warn` / `err`) los tags que son
clasificación clínica: `fitness`, `normal F`, `<80cm OK`, `saludable`,
`vigilancia`, `riesgo`, `obesidad I`.

Los **descriptores neutros** (porcentajes `50.8 %` / `20.9 %`, percentiles
`P50` / `P75`, categoría de somatotipo `Mesomorfo`, `−4% vs inicial`) NO
llevan color: variante neutra `background:var(--cream-soft);
color:var(--ink-muted); border:1px solid var(--border)`.

**Eliminar todo uso de `--info` (#1F6F7E, teal) en la tab Antropometría**
— viola la regla de acento único. Si la variable no se usa fuera de
antropometría, eliminarla del `globals.css`. Si se usa en otros
componentes, dejarla pero **no usarla aquí**.

---

## 4 · Edición histórica — un solo mecanismo

Quitar el modal confirm por celda. Dejar **solo** el toggle global
"🔒 Editar medidas pasadas":

- Al activar → "🔓 Bloquear medidas pasadas" con fondo ámbar
  (`var(--warn)`).
- Celdas antiguas desbloqueadas: borde ámbar (`var(--warn)`) + fondo
  `var(--warn-tint)` + edit directo.
- Click en celda histórica bloqueada (toggle off) → toast que invita a
  activar el toggle ("Activa 'Editar medidas pasadas' para modificar
  mediciones de más de 7 días"). NO mostrar modal.

El gesto consciente de activar el toggle ES la salvaguarda; el confirm
por celda era redundante y tenía la fecha hardcodeada.

Eliminar del código:
- Componente `<ConfirmEditDialog />` o equivalente si solo se usaba acá.
- Estado `pendingEdit`.
- Función `closeConfirm`.
- Lógica de detectar "días desde la medición" para mostrar confirm.

---

## 5 · `thead` sticky

En la tabla unificada de la tab Antropometría:

```css
.compare thead th {
  position: sticky;
  top: 0;
  background: #fff;
  z-index: 5;
}
```

Para que las fechas de columna queden visibles al scrollear la vista
Completa (28 filas de indicadores).

Verificar que el sticky funciona dentro del contenedor `.card` o donde
sea que esté la tabla, sin chocar con el sticky de tabs del perfil del
paciente (Lote v3 anterior).

---

## 6 · Charts de detalle — color = estado clínico, ámbar reservado

- El **área + línea** de la serie del SVG usa el color del estado
  clínico: verde (`var(--accent)`) si la tendencia es deseable,
  `var(--warn)` solo si hay vigilancia clínica explícita.
- El **ámbar** se reserva para la **línea de umbral horizontal** (ej.
  "25% Sobrepeso (F)", "0.85 vigilancia"), nunca para el trazo de la
  serie.
- En v3 el chart de % grasa pintaba la serie en ámbar aunque la tendencia
  era saludable → corregir a verde.

Determinar el color de la serie en base a `higherIsBetter` del indicador
y la dirección del Δ total del período mostrado.

---

## 7 · Pendientes del brief (NO se implementan en este lote)

Documentar como TODO en `docs/handoff-context.md` para próximo lote:

- **Mobile**: la tabla ancha no sobrevive. Patrón sugerido: cada
  indicador = card vertical, scroll horizontal solo en las columnas de
  fecha.
- **Talla / IMC**: agregar chevron + detalle (al menos IMC merece su
  escalera de rangos) para no romper el patrón de fila expandible.
- **Última columna**: `white-space:nowrap` para que valor + flecha + tag
  no envuelvan en anchos medios (ya aplicado en v4 — verificar que el
  código también lo tiene).

---

## Verificación final — criterio de "hecho"

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `grep -rE "#B45309|#1F6F7E|--info" apps/web/components/dashboard/antropometria/` devuelve 0 resultados.
5. `grep -rE "#B45309" apps/web/app/\(dashboard\)/dashboard/patients/\[id\]/reportes/compare/page.tsx` devuelve 0 resultados.
6. Flechas de masa magra / masa libre grasa en **rojo** cuando caen.
7. Un solo mecanismo de edición histórica (toggle global, sin modal
   confirm por celda).
8. `thead` no se mueve al scrollear la vista Completa.
9. Sin regresiones de fórmulas, queries ni server actions.
10. Manual: visitar perfil de Catalina o Lucio, vista Completa,
    scrollear → header de fechas queda visible. Editar masa libre de
    grasa hacia abajo (mentalmente) → la flecha debería ser roja.

## REPORTE FINAL

Al terminar, imprime un resumen con: tareas completadas (hash + commit),
tareas bloqueadas si las hubo, decisiones documentadas en handoff-context,
pendientes para próximo lote, y sugerencia de próximo paso.

=== FIN ===
