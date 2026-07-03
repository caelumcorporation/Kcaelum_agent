# Development workflow

Cómo trabajar en este repo. Es para humanos y para Claude Code.

---

## Setup la primera vez

1. **Clonar** el repo.
2. **Instalar Node ≥ 20 y pnpm ≥ 9** (`npm install -g pnpm` si hace falta).
3. **`pnpm install`** desde la raíz — instala los workspaces.
4. **Crear `apps/web/.env.local`** copiando `.env.example` y rellenar las
   variables de Supabase (ver `/docs/integrations.md`).
5. **Aplicar las migraciones** en orden en el SQL Editor de Supabase.
6. **Configurar Supabase Auth** (Site URL + Redirect URLs).
7. **Levantar:** `pnpm dev` y abrir `http://localhost:3000`.
8. **Verificar:** crear cuenta, ver dashboard, ver alimentos peruanos en
   `/dashboard/foods`.

Si algo falla, ir a `/docs/troubleshooting.md`.

---

## Scripts de pnpm

Todos se corren desde la raíz:

| Script | Qué hace |
|---|---|
| `pnpm dev` | Next.js en `http://localhost:3000` (filter `@plataforma-nutri/web`). |
| `pnpm dev:mobile` | Expo dev server para `apps/mobile`. |
| `pnpm build` | Build en todos los workspaces (`pnpm -r build`). |
| `pnpm lint` | ESLint en todos los workspaces (`pnpm -r lint`). |
| `pnpm typecheck` | `tsc --noEmit` en todos los workspaces. |
| `pnpm clean` | Borra `node_modules`, `.next`, `.expo`, `dist` en todos. |

Scripts puntuales por workspace:

```bash
pnpm --filter @plataforma-nutri/web dev
pnpm --filter @plataforma-nutri/web typecheck
pnpm --filter @plataforma-nutri/mobile start
pnpm --filter @plataforma-nutri/agents typecheck
```

---

## Flujo de git

- **Rama por feature:** `git checkout -b feat/nombre-corto`.
- **`main`** es la rama estable; **`master`** existe pero es histórica
  (los PRs van contra `main`).
- **Commits frecuentes como puntos de guardado**, mensajes en castellano
  neutro, prefijo tipo Conventional Commits:
  - `feat: ...` nueva funcionalidad.
  - `fix: ...` bug fix.
  - `refactor: ...` cambio interno sin alterar comportamiento.
  - `docs: ...` solo docs.
  - `chore: ...` tooling, deps, configs.
- **Antes de un PR:**
  - `pnpm typecheck` en verde.
  - `pnpm lint` en verde.
  - Si tocaste schema, verificar que la migración aplica limpio sobre
    una BD recién inicializada.
  - Probar manualmente la feature en local (no hay tests automatizados
    todavía).
- **Mensajes de PR** describen el "por qué". El "qué" lo dice el diff.

---

## Cuándo correr `/update-docs`

El slash command `/update-docs` (en `.claude/commands/update-docs.md`)
revisa el diff contra el último commit que tocó `CLAUDE.md` o `/docs/` y
propone actualizaciones. Úsalo cuando:

- Agregaste/quitaste una tabla, columna o RPC en Supabase.
- Agregaste un workspace, un paquete, una integración externa.
- Cambiaste una variable de entorno (nombre o significado).
- Agregaste/quitaste una sección del dashboard.
- Resolviste un bug listado en `troubleshooting.md`.
- Cambiaste una convención (algo que dejó de ser cierto).

Como regla: si modificaste un archivo cuya descripción aparece textual en
`CLAUDE.md` o en `/docs/`, **correr `/update-docs`** antes de hacer push.

---

## Probar cambios localmente

**Antes de pushear:**

1. **Typecheck y lint:** `pnpm typecheck && pnpm lint`.
2. **Levantar la app:** `pnpm dev`.
3. **Recorrer el flujo afectado** en el navegador. La invocación
   `Invoke-WebRequest` o `curl` sirve para verificar que las rutas
   responden, pero no sustituye abrir la página y mirar el render.
4. **Si tocaste auth o RLS:** probar con dos cuentas distintas (signup en
   ventana incógnito) y verificar que una no ve datos de la otra.
5. **Si tocaste el Plan Generator:** probar con `ANTHROPIC_API_KEY`
   definida y sin ella (debe caer al stub local).
6. **Si tocaste el PDF:** abrir `/api/plans/<id>/pdf` y verificar que se
   descarga y renderiza bien.
7. **Si tocaste migraciones:** aplicar la nueva sobre un proyecto de
   prueba; verificar que no rompe las anteriores.

---

## Convenciones de código (resumen)

Ver `CLAUDE.md` §8 para el detalle. Lo esencial:

- TS estricto, sin `any`.
- Server Components por defecto; `"use client"` solo si hay
  interactividad.
- Server Actions: validan input, redirigen `?error=...` en fallo,
  `revalidatePath()` antes de `redirect()` en éxito.
- RLS en toda tabla nueva. Datos públicos detrás de RPC `SECURITY
  DEFINER`.
- UI en español castellano neutro.
- Migraciones: numeradas correlativas, idempotentes cuando seedean.

---

## Cómo trabajar con Claude Code en este repo

1. Clonar el repo, abrir el folder con Claude Code.
2. Pedir `/onboard` — Claude lee `CLAUDE.md` + `/docs/handoff-context.md`
   + el resto de `/docs/*.md`, te resume el estado y pregunta qué quieres
   hacer.
3. Si vas a hacer cambios grandes: pedirle un plan primero
   (`/plan ...` o agente Plan).
4. Después de cambios: pedir `/update-docs` para mantener la
   documentación al día.
5. Antes de un PR: pedir `/check-state` para detectar TODOs, rutas o
   tablas no documentadas.

---

## Cosas que NO hacer

- **No pegar secretos en chat ni en archivos.** Claude no necesita la
  `SUPABASE_SECRET_KEY` ni la password de la BD para ayudar.
- **No `git commit --amend`** sobre commits publicados; crear uno nuevo.
- **No editar `schema.sql`** esperando que tenga efecto en la BD; la
  fuente son las migraciones.
- **No quitar `pnpm.overrides`** sin entender por qué está (ver
  `troubleshooting.md`).
- **No deshabilitar RLS** "temporalmente para probar". Crear una policy
  específica o usar la `SUPABASE_SECRET_KEY` desde una Edge Function si
  hace falta saltarse la RLS.
- **No saltar la migración 0002** al crear un proyecto Supabase nuevo;
  sin ella, el signup no crea la fila en `professionals` y el dashboard
  muestra el banner de error.
