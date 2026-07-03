# Checklist de variables de entorno

Todas las vars que la app usa, qué hacen y qué pasa si faltan. La plantilla
completa vive en `.env.example`. Copia a `apps/web/.env.local` (dev) y
configura las mismas en Vercel (prod).

> Regla de oro: nada secreto lleva prefijo `NEXT_PUBLIC_` (esas van al bundle).

---

## Obligatorias (sin esto no levanta bien)

| Variable | Qué hace | Si falta |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase | La app no conecta a la BD |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Key pública (sb_publishable_…) | Auth/queries fallan |
| `NEXT_PUBLIC_APP_URL` | URL base (redirects de auth, links) | Default `http://localhost:3000` |

---

## Server-only (features de servidor)

| Variable | Qué hace | Si falta |
|---|---|---|
| `SUPABASE_SECRET_KEY` | Service role (bypass RLS) para endpoints máquina-a-máquina, health-check, cron, export | `/api/events`, `/api/patients/by-phone`, health-check y cron devuelven 503 / no funcionan |
| `ANTHROPIC_API_KEY` | Plan Generator IA (claude-sonnet-4-6) | Cae a stub local (Mifflin-St Jeor); banner "modo plantilla" |
| `ADMIN_HEALTH_TOKEN` | Bearer del `/api/admin/health-check` | Endpoint devuelve 503 |
| `CRON_SECRET` | Auth del cron de recordatorios | Cron devuelve 503 |

---

## Email (Resend)

| Variable | Qué hace | Si falta |
|---|---|---|
| `RESEND_API_KEY` | Envío de emails de producto (invitaciones, recordatorios, plan) | Envíos caen a `console.warn`; la app no rompe |
| `RESEND_FROM_EMAIL` | Remitente (dominio verificado) | Default `KCAELUM <onboarding@resend.dev>` (solo dev) |

> Los emails de Auth (signup/recovery) se mandan vía SMTP custom configurado en
> Supabase apuntando a Resend, no por estas vars. Ver `docs/setup-resend.md`.

---

## Observabilidad (Sentry)

| Variable | Qué hace | Si falta |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | Activa captura de errores (cliente + servidor) | No inicializa; errores van a `console.error` |
| `SENTRY_AUTH_TOKEN` | Subida de sourcemaps (build) | Sin sourcemaps en Sentry (opcional) |
| `SENTRY_ORG` | Org de Sentry (sourcemaps) | idem |
| `SENTRY_PROJECT` | Proyecto de Sentry (sourcemaps) | idem |

> La subida de sourcemaps requiere envolver `next.config` con
> `withSentryConfig` (no configurado por defecto). La captura en runtime
> funciona solo con el DSN.

---

## Daily Coach (servicio externo)

| Variable | Qué hace | Si falta |
|---|---|---|
| `DAILY_COACH_BASE_URL` | URL del servicio externo | Llamadas al DC se omiten (fire-and-forget) |
| `DAILY_COACH_SERVICE_TOKEN` | Token compartido (header X-Service-Token) | Auth bidireccional con el DC falla |

---

## Reservadas (sin código que las use todavía)

`WHATSAPP_*`, `STRIPE_*`, `CULQI_*` — declaradas en `.env.example` para Fase 2/3.

> El módulo WhatsApp actual es **modo copy** (wa.me), no usa `WHATSAPP_*`.
