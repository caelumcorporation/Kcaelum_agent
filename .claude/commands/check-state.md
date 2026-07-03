---
description: Auditoría read-only del repo. Detecta TODOs no documentados, rutas/tablas nuevas sin reflejar en docs, e inconsistencias entre CLAUDE.md y el filesystem. No modifica nada.
---

# /check-state — Auditoría del estado del repo vs. docs

**Modo solo lectura.** No edites archivos. Reporta hallazgos.

## 1. TODOs en el código no reflejados en docs

Busca patrones en el código:

```
Grep "TODO|FIXME|XXX" en apps/ packages/ supabase/ (no node_modules, no .next)
```

Para cada hallazgo, comprueba si:
- aparece en `CLAUDE.md` §10 ("Limitaciones y TODOs"), o
- aparece en `docs/handoff-context.md` §5 ("Discutidos pero NO
  implementados") o §10 ("Próximos pasos").

Lista los que **no estén** en ninguna de esas secciones.

## 2. Rutas nuevas sin documentar

Lista los directorios actuales bajo:

- `apps/web/app/(dashboard)/dashboard/`
- `apps/web/app/api/`
- `apps/web/app/n/`
- `apps/web/app/(auth)/`
- `apps/web/app/auth/`

Compara contra la lista de rutas en `CLAUDE.md` §4 ("Estructura de
archivos") y en `docs/handoff-context.md` §2. Reporta:

- Rutas en el repo que no aparecen en docs.
- Rutas mencionadas en docs que no existen en el repo.

## 3. Tablas, RPCs o views nuevas sin documentar

Lista los archivos de `supabase/migrations/`. Por cada uno, extrae los
`create table`, `create function`, `create view` que define.

Compara contra:
- `CLAUDE.md` §4 (la sección de `supabase/migrations/`).
- `docs/architecture.md` §4 (modelo de datos).
- `docs/handoff-context.md` §2 (apartado "Base de datos").

Reporta diferencias.

## 4. Variables de entorno

Lista las variables definidas en `.env.example`. Compara contra:

- `CLAUDE.md` §6.
- Las menciones en `docs/integrations.md`.

Reporta:
- Vars en `.env.example` no mencionadas en docs.
- Vars mencionadas en docs que ya no existen en `.env.example`.
- Vars usadas en el código (`process.env.X`) que no estén en
  `.env.example`. Usa Grep para verificar.

## 5. Paquetes y workspaces

Lista los `package.json` de los workspaces (`apps/web`, `apps/mobile`,
`packages/types`, `packages/agents`,
`packages/integrations/daily-coach`). Verifica que `CLAUDE.md` §4 los
mencione todos con un resumen correcto.

## 6. Consistencia de la estructura

Verifica los puntos sensibles que se han discutido históricamente:

- `apps/web/app/(dashboard)/dashboard/*` — confirma que los nombres de
  las secciones del sidebar (`patients`, `plans`, `appointments`, `foods`,
  `packages`, `settings`) coinciden con las rutas reales.
- `pnpm.overrides` en `package.json` raíz — confirma que sigue fijando
  `@types/react` y `@types/react-dom` a las versiones documentadas.
- `next.config.ts` — confirma que `serverExternalPackages` sigue
  incluyendo `@react-pdf/renderer`.
- `middleware.ts` — confirma que `PROTECTED_PREFIXES` y
  `AUTH_ONLY_PREFIXES` siguen siendo los documentados.

## 7. Reporta

Estructura el reporte así:

```
=== /check-state — hallazgos ===

TODOs sin documentar (N):
  - <archivo:línea> "<texto>"
  ...

Rutas no documentadas (N):
  - <ruta>
  ...

Rutas documentadas que ya no existen (N):
  - <ruta>
  ...

Migraciones / tablas no documentadas (N):
  - <archivo> define <tabla|función|view>
  ...

Variables de entorno divergentes (N):
  - <var>: <descripción de la divergencia>
  ...

Otros (N):
  - ...

Sugerencia: si hay hallazgos, correr /update-docs para reconciliar.
```

Si no hay hallazgos en alguna sección, escribir "Nada que reportar".

## 8. Cosas que NO hacer

- **No modifiques ningún archivo.** Este comando es solo lectura.
- No infieras que algo está mal solo porque las docs no lo mencionan
  textualmente — verifica que el ítem sea relevante (un componente
  privado de UI no necesita estar en `CLAUDE.md`).
- No abras archivos en su totalidad si una porción basta; respeta el
  contexto.
