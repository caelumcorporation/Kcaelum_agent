# Prompt maestro para Claude Code — Documentar el repo "Plataforma Nutri"

> **Cómo usar este archivo:**
> 1. Copia `handoff-context.md` a `/docs/handoff-context.md` dentro del repo.
> 2. Abre Claude Code en la carpeta del repo (`plataforma-nutri`).
> 3. Copia y pega TODO lo que está debajo de la línea `=== PEGAR DESDE AQUÍ ===`.
> 4. Claude Code trabajará en 7 pasos y se detendrá a pedir tu confirmación entre
>    cada uno. Tú llevas el timón: puedes corregirlo o redirigirlo cuando quieras.
>
> Este prompt está adaptado a NUESTRO stack: **monorepo pnpm con Next.js 15
> (App Router) + Expo + Supabase**, en TypeScript. No es un proyecto Python.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme siempre en **castellano neutro, sin voseo** (no uses "tenés",
"asegurate", etc.).

Necesito que prepares este repositorio para que sea totalmente autocontenido:
cualquier persona (yo desde otra máquina, o un compañero de equipo) debe poder
clonarlo, abrir Claude Code y entender el proyecto al 100% sin haber estado en las
conversaciones previas donde se construyó.

**CONTEXTO IMPORTANTE — léelo primero:**
Este repo es **Plataforma Nutri**, un SaaS para nutricionistas en Perú. Stack:
**monorepo pnpm** con `apps/web` (Next.js 15, App Router, TypeScript, Tailwind,
shadcn/ui), `apps/mobile` (Expo SDK 52 + expo-router) y `packages/*`. Backend en
**Supabase** (Postgres + Auth + RLS + SSR con `@supabase/ssr`).

Ya existe `/docs/handoff-context.md`, escrito a partir de las conversaciones donde
se construyó el proyecto. **Léelo completo ANTES de empezar el Paso 1** — contiene
las decisiones de diseño, bugs conocidos, próximos pasos y restricciones de
seguridad que no están en el código. Ese documento es tu fuente para todo el
contexto conversacional. **No lo pises**; si encuentras que algo del handoff ya no
coincide con el código, anótalo como inconsistencia y propón actualizarlo (pero no
lo modifiques sin mi confirmación).

Vamos a trabajar en **7 pasos**. **NO avances al siguiente sin que yo confirme.**

═══════════════════════════════════════════════════════════════════
PASO 1 — INVENTARIO Y DIAGNÓSTICO (no escribas archivos todavía)
═══════════════════════════════════════════════════════════════════
Lee `/docs/handoff-context.md` y luego TODO el repo: código fuente de `apps/web`,
`apps/mobile` y `packages/*`; `package.json` (raíz y de cada workspace),
`pnpm-workspace.yaml`, `tsconfig*.json`, configs (Next, Tailwind, Expo),
`.env.example` si existe, las migraciones en `supabase/migrations/`, y cualquier
`.md` presente.

Verifica si ya existen:
- `CLAUDE.md` en raíz
- Carpeta `.claude/` con `commands/` o `settings`
- Carpeta `/docs/` (ya debería tener `handoff-context.md`)
- `README.md`
- `.env.example`
- `.gitignore`

Reporta:
a) Qué encontraste de cada uno (existe / no existe / vacío / contenido aprox.).
b) Resumen de lo que entendiste del proyecto **leyendo el código**.
c) Resumen de lo que entiendes **del handoff-context.md**: decisiones tomadas,
   features discutidos, TODOs, bugs conocidos, próximos pasos.
d) **Inconsistencias entre el código y el handoff**, si las hay (rutas, nombres de
   archivo, features que el handoff da por hechos pero no están, etc.).

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 2 — VALIDAR Y ENRIQUECER /docs/handoff-context.md
═══════════════════════════════════════════════════════════════════
El handoff ya existe pero fue escrito **sin acceso al sistema de archivos**, así
que sus rutas y números de línea son aproximados. Tu trabajo en este paso es
**verificarlo contra el código real y proponer correcciones** (no reescribirlo
entero). Revisa que estas 12 secciones sean correctas y complétalas con datos
reales del repo:

1. Resumen ejecutivo.
2. Estado actual del código módulo por módulo (corrige rutas reales).
3. Decisiones de diseño (alternativas descartadas y por qué; si no hay motivo
   registrado, marca "Decisión no documentada — revisar").
4. Features implementados (qué hace, cómo, **archivos reales** involucrados, qué
   se probó y qué no).
5. Features discutidos pero NO implementados.
6. Validaciones y manejo de errores:
   6.a. Las que SÍ existen (con **archivo y línea real**).
   6.b. Las que FALTAN y son riesgo conocido. Revisa específicamente para NUESTRO
        stack: ¿qué pasa si faltan las variables de entorno de Supabase? ¿hay
        manejo de error visible en la UI cuando login/signup fallan? ¿las
        políticas RLS realmente aíslan los datos por profesional (probar con dos
        cuentas)? ¿se valida el formato del correo? ¿hay deduplicación/validación
        de datos al crear pacientes? ¿estados de carga y de error en la
        navegación? ¿el bug de "pacientes se cuelga" sigue presente? Lo que no
        puedas confirmar, márcalo "Por verificar".
7. Edge cases y bugs conocidos (incluido el de "pacientes se cuelga").
8. Estado de la aplicación: para cada lugar donde vive estado (Postgres/Supabase,
   cookies de sesión, Server Components, Client Components) — qué guarda, dónde se
   lee/escribe, y qué se pierde al reiniciar el dev server. (Recuerda: aquí el
   estado **no** vive en memoria RAM como en un bot Python; vive en Postgres y
   cookies).
9. Dependencias externas y particularidades (Supabase, Vercel; y los planificados
   WhatsApp Cloud API, Culqi/Yape, Claude API): config necesaria, límites/cuotas,
   qué pasa si caen. Incluye la particularidad del pin de `@types/react`.
10. Próximos pasos pendientes (priorizados).
11. Preguntas abiertas para el equipo.
12. Convenciones de código observadas.

REGLAS:
- No inventes. Si no está en el código ni en el handoff, no va o se marca "Por
  confirmar".
- Referencia el archivo real cuando la afirmación venga del código. Usa
  "(conversado)" cuando venga del handoff.
- Si hay contradicción entre handoff y código, márcala "INCONSISTENCIA DETECTADA:
  [descripción]".
- Muéstrame los cambios propuestos al handoff como diff **antes** de aplicarlos.

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 3 — CLAUDE.md (en raíz)
═══════════════════════════════════════════════════════════════════
Si ya existe `CLAUDE.md`, **NO lo pises**: léelo, fusiona lo útil con lo nuevo y
muéstrame el diff antes de aplicar. Si no existe, créalo desde cero.

Conciso, sin relleno (objetivo: menos de 300 líneas). Secciones:
- **Propósito:** qué es Plataforma Nutri y para quién.
- **Stack:** lenguajes, frameworks, integraciones y versiones (Next 15, Expo SDK
  52, Supabase, pnpm, etc.).
- **Arquitectura:** diagrama ASCII o mermaid del flujo:
  `Usuario (navegador / app móvil) → Next.js (middleware → Server Component) /
  Expo → Supabase (Auth + Postgres + RLS)`, y marca como "(futuro)" las ramas a
  WhatsApp Cloud API, Culqi/Yape y la API de Claude.
- **Estructura de archivos:** una línea por módulo/archivo clave de `apps/web`,
  `apps/mobile`, `packages/*` y `supabase/`.
- **Cómo correr en local:** `pnpm install`, crear `apps/web/.env.local` a partir
  de `.env.example`, `pnpm dev` (o el script real), aplicar migraciones de
  Supabase, y la configuración de Supabase Auth → URL Configuration (Site URL +
  Redirect URLs `http://localhost:3000` y `http://localhost:3000/auth/callback`).
- **Variables de entorno requeridas** (solo nombres, NUNCA valores).
- **Estado en runtime:** qué vive en Postgres, qué en cookies, qué se pierde al
  reiniciar (con referencia a `/docs/state-management.md`).
- **Convenciones del código.**
- **Cómo extender:** dónde se agregan pantallas nuevas, tablas/migraciones,
  componentes, y (a futuro) agentes de IA.
- **Limitaciones conocidas y TODOs.**
- **Referencias a `/docs/`** para profundizar.
- Una línea al inicio: "Si es tu primera vez en este repo, lee también
  `/docs/handoff-context.md` para entender el contexto en que se construyó".

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 4 — /docs/ MODULARES
═══════════════════════════════════════════════════════════════════
Crea estos archivos. Cada uno detallado, con **ejemplos reales del código** (no
inventados):

- `/docs/architecture.md`: flujo detallado de un request en Next.js (middleware →
  Server Component → Supabase), secuencia paso a paso de **signup** y de **login**
  (incluido el callback que intercambia `code` por sesión), el modelo de datos a
  alto nivel (las 19 tablas y cómo se relacionan), y decisiones de diseño (por qué
  SSR con `@supabase/ssr`, por qué RLS, por qué monorepo).
- `/docs/integrations.md`: setup de **Supabase** (crear proyecto, obtener URL +
  publishable key, configurar Auth → URL Configuration, aplicar migraciones,
  confirmación de correo y su límite de rate). Sección "(futuro)" para WhatsApp
  Cloud API, Culqi/Yape y la API de Claude (agentes). Deja claro qué llave es
  pública y cuál es secreta (`SUPABASE_SECRET_KEY`, solo servidor).
- `/docs/deployment.md`: estado actual (local con pnpm + Supabase en la nube) y
  opciones para producción (web en **Vercel**, base ya en Supabase, móvil con
  **EAS** de Expo) cuando se decida.
- `/docs/troubleshooting.md`: errores frecuentes y cómo resolverlos —
  `missing_code`/`access_denied` (config de URL en Supabase), `email rate
  exceeded` (límite de correo / desactivar confirmación en dev), conflicto
  `@types/react` v18 vs v19 (pin en `pnpm.overrides`), el bug de "pacientes se
  cuelga", variables de entorno faltantes, cómo ver los logs (consola del
  navegador con F12 y la terminal del `pnpm dev`), y qué buscar en cada caso.
- `/docs/state-management.md`: dónde vive cada pieza de estado (Postgres, cookies
  de sesión, clientes server/client de Supabase), cómo se crea/modifica y qué
  pasa al reiniciar el dev server.
- `/docs/development-workflow.md`: cómo trabajar en este repo en equipo — flujo de
  git, convenciones de commit, cuándo correr `/update-docs`, cómo probar cambios
  localmente antes de un PR, y los scripts de pnpm disponibles.

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 5 — SLASH COMMANDS (/.claude/commands/)
═══════════════════════════════════════════════════════════════════
Crea:

- `/.claude/commands/update-docs.md` — al invocar `/update-docs`, Claude debe:
  1. Hacer `git diff` contra el último commit que tocó `CLAUDE.md` o `/docs/`.
  2. Identificar qué secciones quedaron desactualizadas.
  3. Proponer cambios concretos.
  4. Aplicar solo tras mi confirmación.

- `/.claude/commands/onboard.md` — al invocar `/onboard`, Claude debe:
  1. Leer `CLAUDE.md` + `/docs/handoff-context.md` + todos los `/docs/*.md`.
  2. Hacer un resumen del proyecto al usuario.
  3. Preguntar qué quiere hacer (continuar tarea pendiente, entender un módulo,
     agregar feature, etc.).
  4. Listar los TODOs pendientes de `handoff-context.md` y `CLAUDE.md` como
     sugerencias.

- `/.claude/commands/check-state.md` — al invocar `/check-state`, Claude debe
  revisar (sin modificar nada):
  1. ¿Hay TODOs en el código sin reflejar en `CLAUDE.md`?
  2. ¿Hay componentes, rutas o tablas nuevas sin documentar?
  3. ¿La estructura de archivos descrita en `CLAUDE.md` coincide con la real?
  4. Reportar hallazgos.

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 6 — README.md, .env.example, .gitignore
═══════════════════════════════════════════════════════════════════
- **README.md** (para humanos en GitHub):
  - Qué es el proyecto en una frase.
  - Badges si aplica.
  - Quickstart en 4-5 pasos máximo (clonar, `pnpm install`, `.env.local`,
    migraciones, `pnpm dev`).
  - Link a `CLAUDE.md` y `/docs/` para profundizar.
  - Sección "Trabajando con Claude Code en este repo": clonar, abrir Claude Code,
    correr `/onboard`, leer `/docs/handoff-context.md`.
  - **PREGÚNTAME** el nombre final del producto y la licencia antes de escribirlo
    (hoy hay placeholder "Plataforma Nutri").

- **.env.example:** todas las variables detectadas en el código, con comentario de
  qué es cada una, **sin valores reales** (placeholders tipo `your_value_here`).
  Como mínimo: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  y `SUPABASE_SECRET_KEY` (marcada como solo-servidor, aún sin uso). Verifica el
  código por si hay más.

- **.gitignore:** si no existe, crea uno apropiado para un monorepo
  Node/Next/Expo. Si existe, verifica que cubra al menos: `node_modules/`,
  `.next/`, `.env`, `.env.local`, `.env*.local`, `.expo/`, `dist/`, `build/`,
  `*.log`, `.DS_Store`, `.turbo/`, `coverage/`, y opcionalmente `.vscode/` y
  `.idea/`.

Espera mi confirmación antes de seguir.

═══════════════════════════════════════════════════════════════════
PASO 7 — VERIFICACIÓN FINAL
═══════════════════════════════════════════════════════════════════
Sin escribir nada nuevo, reporta:
- Lista de todos los archivos creados/modificados con tamaño aproximado.
- Posibles inconsistencias entre los archivos generados.
- Cosas que NO pudiste documentar por falta de información (lista explícita de
  huecos).
- Recomendación de comandos git para commitear esto.

═══════════════════════════════════════════════════════════════════
REGLAS GLOBALES
═══════════════════════════════════════════════════════════════════
- Castellano neutro, técnico, sin floritura ni voseo.
- No inventes. Si no está en el código o en el handoff, no va, o se marca "Por
  confirmar".
- Los ejemplos de código siempre reales del proyecto.
- **Cero credenciales, tokens o secretos** en NINGÚN archivo. Usa placeholders.
  Nunca pongas la `SUPABASE_SECRET_KEY` ni la contraseña de la base en ningún
  archivo ni en el chat.
- Si encuentras algo que requiere mi decisión (nombre del producto, licencia,
  pricing real, etc.), pregúntame en el paso correspondiente en vez de asumir.

Empieza por el Paso 1.

=== FIN ===
