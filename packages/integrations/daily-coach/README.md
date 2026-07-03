# Integración con Daily Coach

El **Daily Coach** es el agente conversacional por WhatsApp que atiende a los
pacientes. Es un **servicio externo independiente** (otro repo, otro deploy):
Python 3 + FastAPI + Twilio WhatsApp + Anthropic Claude. **No se reimplementa
aquí.**

Este paquete (`@plataforma-nutri/integrations-daily-coach`) contiene:

- El **cliente HTTP** (`DailyCoachClient`) que la Plataforma usa para mandarle
  órdenes al DC.
- Los **tipos compartidos** del contrato (request/response de cada endpoint y
  de cada tipo de evento).
- El helper `verifyServiceToken` (validación del header de auth).

Los **endpoints HTTP** que la Plataforma expone para que el DC los consuma
viven en `apps/web/app/api/`:

- `GET /api/patients/by-phone/[phone]/route.ts`
- `POST /api/events/route.ts`

---

## Arquitectura

```
┌──────────────────────────────┐                ┌──────────────────────────────┐
│  Plataforma Nutri (Next.js)  │                │  Daily Coach (FastAPI/Py)    │
│  apps/web                    │                │  repo aparte                 │
│                              │                │                              │
│  Expone para el DC:          │  ← X-Service-  │  Cliente del lado DC         │
│  ─ GET /api/patients/by-phone│    Token →     │  (ver examples/python_client │
│  ─ POST /api/events          │                │   .py de este paquete)       │
│                              │                │                              │
│  DailyCoachClient            │  X-Service-    │  Expone para la Plataforma:  │
│  (este paquete) llama a:     │  Token →       │  ─ POST /coach/send-message  │
│  ─ POST /coach/send-message  │                │  ─ POST /coach/reload-patient│
│  ─ POST /coach/reload-patient│                │      /{patient_id}           │
│  ─ POST /coach/send-plan     │                │  ─ POST /coach/send-plan     │
│                              │                │      /{patient_id}           │
└──────────────────────────────┘                └──────────────────────────────┘
```

Ambos lados usan **el mismo token compartido** en el header
`X-Service-Token`. Variable de entorno: `DAILY_COACH_SERVICE_TOKEN`.

---

## Variables de entorno (Plataforma Nutri)

```bash
DAILY_COACH_BASE_URL=https://coach.example.com
DAILY_COACH_SERVICE_TOKEN=un_token_largo_y_aleatorio
```

`DAILY_COACH_BASE_URL` solo lo necesita la Plataforma para llamar al DC.
`DAILY_COACH_SERVICE_TOKEN` lo necesitan ambos lados, idéntico, en sus
respectivos `.env`. Cuando rotes el token, hay que actualizarlo en
ambos repos al mismo tiempo.

---

## Endpoints expuestos por la Plataforma (DC → Plataforma)

### `GET /api/patients/by-phone/{phone_e164}`

Devuelve la ficha completa del paciente identificado por su número de
WhatsApp en formato E.164 (`+51999999999`). El `+` puede ir URL-encodeado
o no — la Plataforma normaliza ambos.

**Headers:**
```
X-Service-Token: <DAILY_COACH_SERVICE_TOKEN>
```

**200 OK** — respuesta tipo `PatientCardResponse` (ver `src/types.ts`):

```json
{
  "patient": {
    "id": "uuid",
    "full_name": "...",
    "whatsapp_number": "+51999999999",
    "goal": "lose_weight",
    "process_stage": "first_plan",
    "initial_weight_kg": 80.5,
    "height_cm": 170,
    "target_weight_kg": 72,
    ...
  },
  "restrictions": {
    "allergies": "frutos secos",
    "medical_conditions": "...",
    "medications": null,
    "lesions": "rodilla derecha post cirugía 2024",
    "food_preferences": "...",
    "food_dislikes": "..."
  },
  "supplements": {
    "authorized": "creatina 5g/día, vitamina D 1000 UI",
    "prohibited": "termogénicos, pre-entrenos con estimulantes"
  },
  "notes": "...",
  "plan": {
    "id": "uuid",
    "title": "Plan de mantenimiento - 2200 kcal",
    "total_calories": 2200,
    "meals": [ { "meal_type": "breakfast", "name": "...", "items": [...] }, ... ]
  },
  "professional": {
    "id": "uuid",
    "full_name": "María García",
    "whatsapp_number": "+51988888888",
    "specialty": "nutricionista"
  }
}
```

**404 Not Found** — `{ "error": "patient_not_found", "phone": "+51..." }`.
El DC debe responder al paciente "no estás registrado" y no operar.

**Otros errores:** `400 invalid_phone`, `401 unauthorized`, `403 forbidden`,
`500 database_error`.

### `POST /api/events`

El DC emite un evento. La Plataforma lo persiste en la tabla
correspondiente según el `type`.

**Headers:**
```
X-Service-Token: <DAILY_COACH_SERVICE_TOKEN>
Content-Type: application/json
```

**Body** — tipo `DailyCoachEvent` (ver `src/types.ts`):

```json
{
  "event_id": "uuid-generado-por-el-cliente",
  "type": "conversation_message",
  "patient_id": "uuid-del-paciente",
  "occurred_at": "2026-05-25T14:30:00Z",
  "data": { "role": "user", "content": "tengo hambre" }
}
```

**Tipos de evento aceptados y a qué tabla escriben:**

| `type` | Escribe en | Notas |
|---|---|---|
| `conversation_message` | `agent_messages` (crea `agent_conversations` con `agent_type='daily_coach_external'` y `channel='whatsapp'` si no hay activa) | `data.role` ∈ `{user, assistant}`; `data.content` obligatorio |
| `meal_logged` | `meal_logs` con `source='daily_coach'` | `data.meal_type` ∈ `{breakfast, morning_snack, lunch, afternoon_snack, dinner, evening_snack}` |
| `weight_logged` | `measurements` con `source='daily_coach'` | `data.weight_kg > 0` obligatorio |
| `alert_clinical` | `agent_actions` con `action_type='alert_clinical'` | Para revisión del nutri |
| `alert_tca` | `agent_actions` con `action_type='alert_tca'` | Escalada crítica |
| `alert_suplemento_prohibido` | `agent_actions` con `action_type='alert_suplemento_prohibido'` | |
| `alert_plan_change_request` | `agent_actions` con `action_type='alert_plan_change_request'` | |

**200 OK:**
```json
{ "ok": true, "persisted": { "table": "agent_messages", "id": "uuid", "conversation_id": "uuid" } }
```

**Errores:** `400` (json inválido, type inválido, patient_id faltante,
weight inválido, content vacío), `401`, `403`, `404 patient_not_found`,
`500 internal_error`.

> **Idempotencia:** hoy el endpoint no deduplica por `event_id`. Si el DC
> reintenta tras timeout, el evento se persiste dos veces. Si la dedup
> empieza a ser crítica, agregar tabla `daily_coach_event_ledger` y check
> de `event_id` único.

---

## Endpoints expuestos por el Daily Coach (Plataforma → DC)

La Plataforma los consume vía `DailyCoachClient`:

```ts
import { DailyCoachClient } from "@plataforma-nutri/integrations-daily-coach";

const dc = DailyCoachClient.fromEnv();

// Mensaje proactivo
await dc.sendMessage({
  patient_id: "uuid",
  message_text: "Hola Juan, recordá pesarte mañana en ayunas",
});

// El nutri editó la ficha; DC debe invalidar caché y releer
await dc.reloadPatient({ patient_id: "uuid" });

// El nutri asignó un plan nuevo; DC se lo manda al paciente
await dc.sendPlan({
  patient_id: "uuid",
  plan_pdf_url: "https://plataforma.com/api/plans/<id>/pdf",
});
```

Todas las llamadas mandan `X-Service-Token: <DAILY_COACH_SERVICE_TOKEN>` y
`Content-Type: application/json`. Si el DC responde no-2xx,
`DailyCoachClient` tira `Error` con el status y los primeros 500 chars del
body.

**Contratos:** ver `SendMessageRequest`, `ReloadPatientRequest` y
`SendPlanRequest` en `src/types.ts`.

---

## Cliente Python de referencia

Para el repo del Daily Coach, hay un cliente Python self-contained en
[`examples/python_client.py`](./examples/python_client.py) que muestra
cómo llamar a los dos endpoints que expone la Plataforma. Copialo o
adaptalo al stack que uses (httpx, requests, etc.).

---

## Convenciones de seguridad

- `DAILY_COACH_SERVICE_TOKEN` NO lleva prefijo `NEXT_PUBLIC_`. Solo
  servidor.
- Los endpoints `/api/events` y `/api/patients/by-phone/*` usan la
  **service-role key** de Supabase (`SUPABASE_SECRET_KEY`) para bypassear
  RLS porque el DC actúa "como sistema", no como un usuario logueado.
  Por eso solo deben ser accesibles vía token de servicio.
- Comparación constant-time del token en
  `apps/web/lib/daily-coach/auth.ts` para no filtrar el largo del token
  por timing.

---

## Estado de implementación

| Componente | Estado |
|---|---|
| `DailyCoachClient` (Plataforma → DC) | Implementado |
| `verifyServiceToken` | Implementado |
| Tipos del contrato | Implementados |
| `GET /api/patients/by-phone/{phone}` | Implementado |
| `POST /api/events` | Implementado, sin dedup por `event_id` todavía |
| Migración `0007` con campos del paciente | Lista para aplicar |
| Cliente Python de referencia | Implementado |
| Wiring desde Server Actions del dashboard al `DailyCoachClient` | **Pendiente** (cuándo y dónde llamar `sendPlan` / `reloadPatient` / `sendMessage` desde la UI) |
