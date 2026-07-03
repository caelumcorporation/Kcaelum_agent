---
description: Onboarding al repo. Lee CLAUDE.md + handoff + docs, resume el estado del proyecto y pregunta qué quieres hacer.
---

# /onboard — Ponte al día con este repo

Sigue estos pasos en orden y no te saltes ninguno.

## 1. Lee la documentación base

En este orden, leyendo cada archivo entero:

1. `CLAUDE.md` (raíz)
2. `docs/handoff-context.md`
3. `docs/architecture.md`
4. `docs/state-management.md`
5. `docs/integrations.md`
6. `docs/troubleshooting.md`
7. `docs/deployment.md`
8. `docs/development-workflow.md`

Si alguno no existe, anótalo y continúa con los demás.

## 2. Verifica el estado real

Antes de hacer afirmaciones sobre el repo, comprueba:

- `git log --oneline -10` para ver los últimos commits y notar si hay
  trabajo reciente que las docs no reflejen.
- `git status` para detectar trabajo sin commitear.
- Lista `apps/web/app/(dashboard)/dashboard/` y `supabase/migrations/`
  para confirmar que las rutas y migraciones documentadas existen.

Si encuentras inconsistencias entre las docs y la realidad, anótalas.

## 3. Resume el proyecto al usuario

En no más de ~250 palabras, cubre:

- **Qué es Plataforma Nutri.**
- **Stack** (Next 15, Expo 52, Supabase, pnpm, Anthropic).
- **Estado actual:** qué funciona end-to-end, qué está stub.
- **Bugs/temas abiertos** según `/docs/handoff-context.md` §7 y §10.
- **Inconsistencias** que detectaste en el paso 2, si las hay.

## 4. Lista los TODOs pendientes

Extrae de `CLAUDE.md` §10 y `/docs/handoff-context.md` §10 la lista de
"próximos pasos pendientes". Preséntala como bullets con la prioridad
implícita por orden.

Si encuentras TODOs en el código (busca `// TODO`, `// FIXME` con Grep)
que no aparezcan en las docs, márcalos aparte como "TODOs del código no
documentados".

## 5. Pregunta qué quiere hacer el usuario

Ofrece estas opciones:

1. **Continuar una tarea pendiente** de la lista (di cuál).
2. **Entender un módulo específico** (auth, pacientes, planes IA,
   reservas públicas, móvil, agentes, integraciones).
3. **Agregar una feature nueva** (entonces sugiérele que primero pasen
   por un plan de implementación).
4. **Resolver un bug** (preguntar cuál; ofrecer `troubleshooting.md`).
5. **Actualizar la documentación** (`/update-docs`).

Espera la elección del usuario antes de actuar.

## 6. Cosas que NO hacer

- No empieces a modificar código sin haber preguntado qué hacer.
- No supongas que las docs están al día — verifica contra el repo.
- No leas archivos por placer; limítate a lo necesario para responder.
- No pidas la contraseña de la BD ni la `SUPABASE_SECRET_KEY`.
