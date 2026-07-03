# Integraciones externas

Setup detallado de las integraciones que el repo conoce. Las que no están
implementadas hoy aparecen en una sección "(futuro)" al final con lo que
sabemos.

---

## Supabase (única integración activa hoy)

### 1. Crear el proyecto

1. Entrar a https://supabase.com → "New project".
2. **Región recomendada:** São Paulo (`sa-east-1`), la latencia desde Perú
   es la más baja del catálogo.
3. Anotar el password de la base de datos en un sitio seguro. **No pegarlo
   nunca en Claude Code, ni en código, ni en docs.**

### 2. Obtener las llaves

En `Project Settings → API`:

- **Project URL** → va a `NEXT_PUBLIC_SUPABASE_URL` en
  `apps/web/.env.local`.
- **Publishable key** (`sb_publishable_...`) → va a
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Esta llave **es pública**: viaja al
  bundle del cliente y es segura porque toda la autorización la hace RLS.
- **Secret key** (`sb_secret_...`, el reemplazo moderno de
  `service_role`) → va a `SUPABASE_SECRET_KEY`. **NUNCA** con prefijo
  `NEXT_PUBLIC_`, **NUNCA** en código de cliente. Hoy el código no la usa,
  pero queda reservada para futuras Edge Functions o jobs.

### 3. Configurar Authentication

En `Authentication → URL Configuration`:

- **Site URL:** `http://localhost:3000` (cambia a la URL real en
  producción).
- **Redirect URLs:** agregar dos líneas:
  - `http://localhost:3000`
  - `http://localhost:3000/auth/callback`

Sin esto, el link de confirmación de correo devuelve `?error=access_denied`
con `error_code=missing_code`.

En `Authentication → Sign In / Providers → Email`:

- **En dev:** apagar "Confirm email". El SMTP gratuito de Supabase tiene un
  rate limit muy bajo y bloquea las pruebas. Con esto desactivado, el signup
  crea la sesión inmediatamente.
- **En producción:** dejar "Confirm email" activado y configurar un SMTP
  propio. Resend está reservado en `.env.example` para esto.

### 4. Aplicar las migraciones

Abrir el `SQL Editor` del proyecto y ejecutar **en orden**:

```
supabase/migrations/0001_initial_schema.sql
supabase/migrations/0002_professionals_trigger.sql
supabase/migrations/0003_seed_peruvian_foods.sql
supabase/migrations/0004_public_professional_view.sql
supabase/migrations/0005_seed_more_peruvian_foods.sql
supabase/migrations/0006_appointments_and_availability.sql
```

Tras `0001` deberías ver 19 tablas en `Database → Tables`. Tras `0006`, 20
tablas más la view `professional_public_profiles`.

`schema.sql` en la raíz del repo es **legacy** y no debe aplicarse.

### 5. Verificación rápida

- Levantar `pnpm dev`, ir a `/signup`, crear una cuenta.
- En Supabase → `Authentication → Users` debe aparecer la nueva fila.
- En Supabase → `Database → Tables → professionals` debe aparecer la fila
  espejo creada por el trigger `handle_new_user`.
- En el dashboard, ir a `/dashboard/foods` y verificar que hay alimentos
  peruanos en el listado (sale de los seeds 0003 y 0005).

### Limitaciones del plan free

- Correo SMTP integrado: pocas decenas por hora; pensado para pruebas
  esporádicas, no para signup masivo.
- Pausa automática del proyecto tras 7 días sin actividad; reactivable con
  un click.
- Storage 1 GB, 500 MB DB, 2 GB egress/mes.

---

## Anthropic API (activa en Plan Generator)

### Setup

- Obtener API key en https://console.anthropic.com → API Keys.
- Pegarla en `apps/web/.env.local`:

  ```
  ANTHROPIC_API_KEY=sk-ant-...
  ```

- **Reiniciar `pnpm dev`** (las env vars solo se leen al boot).

### Comportamiento

- Con la key, el Server Action `generateAndSavePlan` llama al modelo
  `claude-sonnet-4-6` con `max_tokens: 4096`.
- Sin la key, cae al `buildStubPlan` local (Mifflin-St Jeor + reparto
  estándar) y la UI muestra un banner "Modo plantilla local" en
  `/dashboard/patients/[id]/plans/new`.
- El consumo de tokens se registra en `agent_actions.payload.tokens_used`.

### Particularidad

El prompt está en castellano neutro con 8 reglas inquebrantables (ver
`packages/agents/src/plan-generator.ts:37-49`). Mantener la regla 7 (JSON
puro sin texto antes ni después) si se edita; el parseo confía en eso.

---

## Vercel (planificada para deploy)

No desplegado todavía. Plan: la web va a Vercel, la base ya está en
Supabase. Ver `/docs/deployment.md`.

---

## (Futuro) WhatsApp Cloud API — Meta

- Variables reservadas en `.env.example`: `WHATSAPP_PHONE_NUMBER_ID`,
  `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
- Tabla `whatsapp_messages` ya existe (migración 0001) con `direction`,
  `from/to_number`, `message_type`, `whatsapp_message_id` (unique), `status`.
- No hay código de envío ni de webhook todavía. Lugar previsto:
  `apps/web/app/api/integrations/whatsapp/` para el webhook entrante;
  helpers de envío en `packages/integrations/whatsapp/` (paquete por crear).
- Cuotas: la API gratuita tiene 1000 conversaciones/mes; las plantillas
  iniciadas por el negocio sí cobran.
- Si cae: los mensajes salientes simplemente fallan y queda registro en
  `whatsapp_messages.status = 'failed'`. No bloquea el resto de la
  plataforma.

---

## (Futuro) Culqi + Yape — pagos en Perú

- Variables reservadas: `CULQI_SECRET_KEY` (server),
  `NEXT_PUBLIC_CULQI_PUBLIC_KEY` (token público para checkout).
- Tablas listas: `packages` (los packs que ofrece el profesional),
  `package_purchases` (`payment_method` admite `yape`, `plin`, `culqi_card`,
  `stripe`, `cash`, `transfer`; `payment_status`: `pending`, `paid`,
  `refunded`, `failed`).
- UI: el botón "Generar link de pago" en `/dashboard/packages` está
  deshabilitado con tooltip "Próximamente — necesita `CULQI_SECRET_KEY`".
- Patrón previsto: webhook de Culqi → Edge Function de Supabase →
  `UPDATE package_purchases SET payment_status = 'paid'`. **Los pagos se
  verifican siempre vía webhook**, nunca por callback del cliente.

---

## (Futuro) Stripe — suscripción internacional del profesional

- Variables reservadas: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- Tabla `subscriptions` ya existe con campos `stripe_subscription_id`,
  `current_period_start/end`, `cancel_at_period_end`. La tabla
  `professionals` también tiene `stripe_customer_id`.
- Webhook previsto en `apps/web/app/api/integrations/stripe/webhook/route.ts`.
- Para Perú/LATAM se prefiere Culqi por Yape/Plin; Stripe queda para
  clientes internacionales.

---

## (Futuro) Resend — emails transaccionales

- Variable reservada: `RESEND_API_KEY`.
- Casos de uso previstos: confirmación de cuenta (cuando se reactive
  "Confirm email" en producción), confirmación de cita reservada vía
  `/n/[slug]`, recordatorios.

---

## (Futuro) Claude — agentes adicionales

Tres agentes pendientes en `packages/agents/src/`:

- **`onboarding-agent`** (Fase 2). Canal: WhatsApp. Entrevista al paciente
  nuevo con ~40-50 preguntas y devuelve la ficha clínica. Modelo sugerido:
  Claude Haiku 4.5.
- **`progress-analyst`** (Fase 3). Canal: dashboard + email semanal.
  Analiza mediciones, detecta tendencias, sugiere ajustes al plan. Cron
  semanal (Edge Function).
- **`recipe-assistant`** (Fase 3). Canal: WhatsApp. Paciente manda foto de
  ingredientes y agente sugiere recetas que encajan en su plan. Modelo
  sugerido: Claude Haiku 4.5 con visión.

Todos comparten `ANTHROPIC_API_KEY`. Helpers comunes vivirán en
`packages/agents/src/shared/`.

---

## Daily Coach — servicio externo

**No se reimplementa en este repo.** Es un servicio aparte (Python 3 +
FastAPI + Twilio WhatsApp + Anthropic Claude) con el que la Plataforma se
comunica por HTTP en ambas direcciones.

### Variables

```
DAILY_COACH_BASE_URL=https://coach.example.com
DAILY_COACH_SERVICE_TOKEN=<token largo, idéntico en ambos repos>
SUPABASE_SECRET_KEY=<requerida; los endpoints bypassean RLS>
```

`DAILY_COACH_SERVICE_TOKEN` se usa en ambas direcciones en el header
`X-Service-Token`. Cuando se rota, hay que actualizarlo en ambos `.env` al
mismo tiempo.

### Endpoints que expone la Plataforma (consumidos por el DC)

- `GET /api/patients/by-phone/{phone_e164}` →
  `apps/web/app/api/patients/by-phone/[phone]/route.ts`. Devuelve la ficha
  del paciente (datos, plan vigente, restricciones, suplementos
  autorizados/prohibidos, lesiones, etapa, datos del profesional).
- `POST /api/events` → `apps/web/app/api/events/route.ts`. Recibe los 7
  tipos de evento del DC y los persiste:

  | `type` | Tabla destino | Identificador de origen |
  |---|---|---|
  | `conversation_message` | `agent_messages` (+ `agent_conversations`) | `agent_type='daily_coach_external'`, `channel='whatsapp'` |
  | `meal_logged` | `meal_logs` | `source='daily_coach'` |
  | `weight_logged` | `measurements` | `source='daily_coach'` |
  | `alert_clinical` | `agent_actions` | `action_type='alert_clinical'` |
  | `alert_tca` | `agent_actions` | `action_type='alert_tca'` |
  | `alert_suplemento_prohibido` | `agent_actions` | `action_type='alert_suplemento_prohibido'` |
  | `alert_plan_change_request` | `agent_actions` | `action_type='alert_plan_change_request'` |

Ambos endpoints validan `X-Service-Token` con comparación constant-time
(`apps/web/lib/daily-coach/auth.ts`) y usan el cliente Supabase con
service-role (`apps/web/lib/supabase/service.ts`) para bypassear RLS.

### Endpoints que expone el Daily Coach (consumidos por la Plataforma)

La Plataforma los consume vía `DailyCoachClient` de
`@plataforma-nutri/integrations-daily-coach`:

- `POST {BASE_URL}/coach/send-message` con `{ patient_id, message_text }` —
  mensaje proactivo del nutri.
- `POST {BASE_URL}/coach/reload-patient/{patient_id}` — invalida caché de la
  ficha en el DC.
- `POST {BASE_URL}/coach/send-plan/{patient_id}` con `{ plan_pdf_url }` o
  `{ plan_payload }` — notifica al paciente del plan nuevo.

El wiring desde la UI del dashboard (cuándo llamar `sendPlan` /
`reloadPatient` / `sendMessage` desde una Server Action) está **pendiente**.

### Estado de implementación

- Cliente `DailyCoachClient` y verificador de token: implementados.
- Tipos del contrato (`PatientCardResponse`, `DailyCoachEvent`): completos.
- Endpoints HTTP en la Plataforma: implementados.
- Migración `0007_daily_coach_fields.sql` (columnas `lesions`,
  `supplements_authorized/prohibited`, `process_stage` en `patients`):
  **debe aplicarse en Supabase** antes de probar el endpoint de ficha.
- Cliente Python de referencia para el repo del DC:
  `packages/integrations/daily-coach/examples/python_client.py`.
- Wiring desde el dashboard a `DailyCoachClient`: pendiente.

### Convención de URLs

Los endpoints están en `/api/patients/...` y `/api/events` (no en
`/api/integrations/daily-coach/...`) por pedido explícito del contrato.
Si en el futuro hay otra integración entrante, evaluar mover ambos a
`/api/integrations/daily-coach/...` para namespacing.
