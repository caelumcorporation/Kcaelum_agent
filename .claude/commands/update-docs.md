---
description: Detecta secciones desactualizadas en CLAUDE.md o /docs/ a partir del diff reciente y propone cambios concretos. Solo aplica tras confirmación del usuario.
---

# /update-docs — Reconciliar docs con el código

Tu trabajo es mantener `CLAUDE.md` y `/docs/*.md` sincronizados con la
realidad del repo. Sigue estos pasos en orden.

## 1. Detectar qué cambió desde la última actualización de docs

Encuentra el commit más reciente que tocó alguno de:
- `CLAUDE.md`
- `docs/handoff-context.md`
- `docs/architecture.md`
- `docs/integrations.md`
- `docs/deployment.md`
- `docs/troubleshooting.md`
- `docs/state-management.md`
- `docs/development-workflow.md`

Comandos sugeridos (PowerShell en Windows, ajustar a bash en otros OS):

```
git log -1 --format=%H -- CLAUDE.md docs/
```

Toma ese SHA y haz:

```
git diff <SHA>..HEAD --stat
git diff <SHA>..HEAD -- 'apps/**' 'packages/**' 'supabase/migrations/**' '.env.example' 'package.json' 'pnpm-workspace.yaml'
```

Si no encuentras ningún commit previo a docs, usa `git log --stat` para
ver toda la historia y trabaja sobre los últimos 20 commits.

## 2. Identificar qué secciones quedaron desactualizadas

Por cada cambio relevante en el diff, mapea a la sección de docs que lo
debería reflejar:

| Cambio | Doc afectado |
|---|---|
| Nueva tabla / columna / RPC en `supabase/migrations/` | `CLAUDE.md` §4 estructura, `/docs/architecture.md` §4 modelo de datos, `/docs/handoff-context.md` §2 |
| Nueva ruta en `apps/web/app/` | `CLAUDE.md` §4, `/docs/handoff-context.md` §2, `/docs/architecture.md` §1 si afecta flujo |
| Nueva variable de entorno | `CLAUDE.md` §6, `/docs/integrations.md`, `.env.example` |
| Nuevo paquete en `packages/` | `CLAUDE.md` §4, `/docs/handoff-context.md` §2 |
| Cambio de versión de stack (Next, Expo, Node) | `CLAUDE.md` §2 |
| Cambio en `next.config.ts` / `tailwind.config.ts` / `middleware.ts` | `CLAUDE.md` §4, `/docs/architecture.md` §5 |
| Cambio en `pnpm.overrides` | `/docs/troubleshooting.md`, `/docs/handoff-context.md` §7 |
| Nuevo agente en `packages/agents/` | `CLAUDE.md` §4 y §10, `/docs/handoff-context.md` §4-5, `/docs/integrations.md` |
| Resolución de un bug listado | `/docs/troubleshooting.md`, `/docs/handoff-context.md` §7 |

## 3. Proponer los cambios al usuario

Antes de tocar ningún archivo, presenta una lista clara:

```
Cambios propuestos:

CLAUDE.md
  - §4: agregar línea para apps/web/app/(dashboard)/dashboard/foo/
  - §6: agregar variable FOO_API_KEY como opcional

docs/handoff-context.md
  - §2: actualizar lista de rutas del dashboard
  - §7: marcar bug "X" como resuelto

docs/troubleshooting.md
  - Nueva sección: "Cuando FOO_API_KEY falta"
```

Para cada cambio, muestra el diff exacto (old → new) antes de aplicar.

## 4. Aplicar solo tras confirmación

Espera a que el usuario diga "sí", "aplicar", "ok", "dale" o equivalente.
**No apliques cambios sin confirmación explícita.**

## 5. Cosas que NO hacer

- No reescribas un doc entero si solo cambiaron 2 secciones.
- No inventes contenido que no esté en el código.
- No remuevas advertencias de seguridad (`SUPABASE_SECRET_KEY`,
  contraseña de la BD, etc.) ni cambies placeholders por valores reales.
- No actualices la fecha de "última revisión" salvo que el usuario lo
  pida.
- No commitees los cambios automáticamente — déjalos staged y avísale al
  usuario.
