# KCAELUM NUTRITION

SaaS para nutricionistas en Perú (y LATAM): pacientes, ficha clínica,
planes alimenticios generados por IA, citas con reserva online vía link
público, catálogo de alimentos peruanos y packs comerciales.
WhatsApp-first, pagos en soles (Yape/Plin/Culqi).

> **Marca.** El producto se llama **KCAELUM NUTRITION** (wordmark: "Kcaelum").
> Licencia: no definida (repo asumido privado mientras se decide).

---

## Quickstart

```bash
git clone <este-repo>
cd plataforma-nutri
pnpm install                                    # requiere Node 20+ y pnpm 9+
cp .env.example apps/web/.env.local             # rellenar Supabase URL + publishable key
# Aplicar las 6 migraciones en supabase/migrations/ en orden, en el SQL Editor de Supabase.
# Configurar Supabase Auth: Site URL y Redirect URLs (http://localhost:3000 y .../auth/callback).
pnpm dev                                        # http://localhost:3000
```

Setup detallado: ver [`CLAUDE.md`](./CLAUDE.md) §5 y
[`docs/integrations.md`](./docs/integrations.md).

---

## Documentación

- [`CLAUDE.md`](./CLAUDE.md) — guía rápida del repo (stack, estructura,
  cómo correr, convenciones).
- [`docs/handoff-context.md`](./docs/handoff-context.md) — contexto de
  cómo se construyó: decisiones, bugs históricos, próximos pasos.
- [`docs/architecture.md`](./docs/architecture.md) — flujo de request,
  auth, modelo de datos.
- [`docs/integrations.md`](./docs/integrations.md) — Supabase y futuras
  integraciones (WhatsApp, Culqi, Stripe, Resend, Daily Coach).
- [`docs/deployment.md`](./docs/deployment.md) — Vercel + Supabase
  cuando se decida desplegar.
- [`docs/troubleshooting.md`](./docs/troubleshooting.md) — errores
  frecuentes y cómo resolverlos.
- [`docs/state-management.md`](./docs/state-management.md) — dónde vive
  cada pieza de estado.
- [`docs/development-workflow.md`](./docs/development-workflow.md) —
  cómo trabajar en este repo en equipo.
- [`BRIEF.md`](./BRIEF.md) — visión completa del producto.

---

## Trabajando con Claude Code en este repo

1. Clona el repo y abre la carpeta con Claude Code.
2. Corre `/onboard` — Claude lee `CLAUDE.md`, el handoff y los docs
   modulares, te resume el estado y te pregunta qué quieres hacer.
3. Lee tú también [`docs/handoff-context.md`](./docs/handoff-context.md):
   contiene el "por qué" de las decisiones, que el código no te va a
   contar.
4. Tras cambios significativos, corre `/update-docs` para mantener la
   documentación sincronizada.
5. Antes de un PR, `/check-state` te lista TODOs, rutas o tablas que
   quedaron sin documentar.

Los tres slash commands viven en [`.claude/commands/`](./.claude/commands/).

---

## Stack rápido

Next.js 15 (App Router) + TS + Tailwind + shadcn/ui · Supabase
(Postgres + Auth + RLS + SSR) · Expo SDK 52 (móvil, en scaffold) ·
Anthropic SDK (Plan Generator IA) · pnpm workspaces.

Detalle de versiones y por qué cada cosa: `CLAUDE.md`.
