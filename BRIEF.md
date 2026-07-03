# BRIEF MAESTRO — KCAELUM NUTRITION (SaaS para Nutricionistas)

> Este es el documento de referencia principal. Léelo entero antes de empezar a codear cualquier cosa. Si trabajas con Claude Code, hazle leer este archivo primero.

---

## 0. Resumen en una línea

Un SaaS para nutricionistas y entrenadores de Latinoamérica que reemplaza a Almendra con **mejor UX, agentes de IA conectados, pagos por Yape/Culqi y WhatsApp como canal principal**.

---

## 1. Visión del producto

### El problema

Los nutricionistas y entrenadores latinoamericanos usan herramientas viejas, caras y feas (Almendra, archivos de Word, hojas de Excel). Tienen tres dolores principales:

1. **Crear un plan alimenticio toma horas.** Hay que calcular calorías, macros, intercambios, escribir manualmente todo.
2. **El seguimiento del paciente se pierde entre WhatsApp, email y la app del software.** Los pacientes no usan la app del paciente porque es pésima.
3. **Cobrar es manual.** El profesional manda Yape por aparte, anota a mano cuándo le pagaron, calcula sus ingresos a mano.

### La solución

Una plataforma donde:

- El profesional describe a su paciente en lenguaje natural y un **agente de IA** genera el plan en 30 segundos.
- Los planes se envían por **WhatsApp** con un botón.
- Los pacientes interactúan con **agentes de IA** que los acompañan diariamente (no con una app fea que no quieren abrir).
- El profesional vende packs y **cobra por Yape/Plin/Culqi/Stripe** directo desde la plataforma, automático.

### Posicionamiento

> "Tu consultorio nutricional con un equipo de IA. Tus pacientes hablan con tus agentes por WhatsApp. Tú decides, ellos ejecutan."

### Mercado objetivo

**Primario:** nutricionistas independientes en Perú (~3,000 colegiados activos según el Colegio de Nutricionistas del Perú). Edad 25-45 años, atienden 20-80 pacientes/mes, cobran entre S/80-150 por consulta.

**Secundario:** entrenadores personales y nutricionistas en otros países LATAM (Colombia, México, Chile, Argentina).

**Terciario:** clínicas y consultorios grupales (plan Teams).

---

## 2. Modelo de negocio

### Planes de suscripción

| Plan | Precio | Pacientes activos | Features clave |
|---|---|---|---|
| **Free** | S/0 | Hasta 3 | Lo básico para probar |
| **Starter** | **S/59/mes** | Hasta 15 | Todo lo del profesional individual + 1 agente IA |
| **Pro** | **S/99/mes** | Hasta 50 | Todos los agentes IA + WhatsApp ilimitado + página web personalizada |
| **Premium** | **S/149/mes** | Hasta 150 | Todo lo anterior + analítica avanzada + IA sin límites |
| **Teams** | Custom | Ilimitado | Para clínicas. Cotización personalizada |

Trial de 14 días con todas las features Pro. Pago por Stripe (USD) o Culqi (PEN).

### Por qué este pricing gana
- Almendra cobra ~$80 USD por 50 pacientes (≈ S/300). Nuestro Pro es **S/99 por 50 pacientes**: **3× más barato**.
- Plan Starter accesible para nutricionistas que recién arrancan (Almendra no tiene equivalente real).

### Modelo de comisión opcional
- Cuando el paciente paga al profesional vía nuestra plataforma (Yape/Culqi), cobramos **1% de comisión** (encima del fee del procesador).
- Solo aplica si el profesional decide usar nuestro sistema de cobro. Si cobra por fuera, no se le cobra nada.

---

## 3. Diferenciadores frente a Almendra

| Almendra | Nosotros |
|---|---|
| UI vieja, "antd dashboard 2018" | UI moderna estilo Linear/Notion/Cal.com |
| App del paciente mala (solo lectura) | App + WhatsApp donde el paciente registra todo, sube fotos, conversa |
| IA limitada a $10 de créditos en Pro | 5 agentes IA especializados, ilimitados en Pro y Premium |
| Recordatorios principalmente por email | WhatsApp-first desde el día uno |
| Sin integración de pagos | Yape, Plin, Culqi, Izipay, Stripe, PayPal nativos |
| Base de datos genérica internacional | Base de datos curada de alimentos peruanos (papa amarilla, tarwi, ceviche, lomo saltado, chicha morada, etc.) |
| Precio en USD subió a $80+ | Precio en soles, S/59-149/mes |
| Onboarding débil | Onboarding con agente IA que importa pacientes desde Excel y configura packs |

---

## 4. Los 4 agentes de IA + Daily Coach externo

Construidos con la API de Anthropic (Claude Sonnet/Haiku según la complejidad).

### Agente 1 — Onboarding Agent
- **Para quién:** paciente nuevo.
- **Canal:** WhatsApp.
- **Qué hace:** entrevista al paciente con ~40-50 preguntas estructuradas (datos físicos, hábitos, objetivo, restricciones, historial médico, alergias, preferencias alimentarias).
- **Resultado:** ficha clínica completa lista para el profesional antes de la primera cita.
- **Activación:** automática cuando el profesional registra un nuevo paciente.

### Agente 2 — Plan Generator
- **Para quién:** profesional.
- **Canal:** dashboard web.
- **Qué hace:** recibe la ficha del paciente + objetivo + restricciones y genera el plan alimenticio completo en 30 segundos. Usa la base de datos de alimentos peruanos. Devuelve plan editable con calorías, macros y porciones.
- **Activación:** botón "Generar plan con IA" en la ficha del paciente.

### Agente 3 — Progress Analyst
- **Para quién:** profesional.
- **Canal:** dashboard + email semanal.
- **Qué hace:** cada semana analiza las mediciones del paciente (peso, circunferencias, cumplimiento), detecta tendencias y le sugiere al profesional ajustes específicos al plan ("Pedro bajó 0.3kg en 2 semanas, va lento. Sugiero bajar 100kcal de la cena o aumentar 15min de actividad").
- **Activación:** automática cada lunes para todos los pacientes activos.

### Agente 4 — Recipe Assistant
- **Para quién:** paciente.
- **Canal:** WhatsApp.
- **Qué hace:** el paciente manda foto de lo que tiene en la nevera o lista de ingredientes y el agente sugiere 3 recetas que encajan en su plan del día. Recibe foto del plato terminado para validar.
- **Activación:** el paciente lo invoca con "/recetas" en WhatsApp.

### Integración externa — Daily Coach (ya desarrollado por nosotros)
- **Para quién:** paciente.
- **Canal:** WhatsApp.
- **Qué hace:** acompaña al paciente cada día (registro de comidas, dudas, motivación, alertas al profesional).
- **Estado:** **ya construido como producto/servicio aparte.** No se reimplementa en esta plataforma.
- **Cómo se conecta:**
  - La plataforma expone un endpoint interno (`POST /api/integrations/daily-coach/sync`) que envía el contexto del paciente al Daily Coach: ficha clínica, plan vigente, últimas mediciones, restricciones.
  - El Daily Coach reporta de vuelta vía webhook a `POST /api/integrations/daily-coach/events` con eventos tipo `meal_logged`, `alert_raised`, `question_answered`, `measurement_reported`.
  - Esos eventos caen en las tablas `meal_logs`, `agent_actions` y `measurements` de esta plataforma con `source = 'daily_coach'`.
  - El profesional ve toda la actividad del Daily Coach en el timeline del paciente, como si fuera un agente más.
- **Autenticación entre sistemas:** API key compartida + firma HMAC en cada request.
- **Documentar todo en:** `packages/integrations/daily-coach/README.md`.

---

## 5. Roadmap por fases

### Fase 0 — Pre-código (1 semana)
- [ ] Validar con 5 nutricionistas peruanos en llamadas de 15 min.
- [ ] Reservar nombre y dominio.
- [ ] Crear cuentas: Supabase, Vercel, GitHub, Anthropic API, Twilio (WhatsApp), Culqi.
- [ ] Definir identidad visual mínima (paleta, logo placeholder, tipografía).

### Fase 1 — MVP (6-8 semanas)
**Objetivo:** que un nutricionista pueda usarlo de extremo a extremo con sus pacientes reales.

Features incluidas:
1. Landing pública + signup + login (Supabase Auth).
2. Dashboard del profesional.
3. CRUD de pacientes con ficha clínica.
4. **Agente 2 (Plan Generator)** funcionando.
5. Base de datos de alimentos peruanos (300 alimentos curados manualmente al inicio).
6. **Envío de plan por WhatsApp** (botón que genera PDF y abre WhatsApp con link/adjunto).
7. Packs de venta + link de cobro por **Culqi** (Yape/Plin via Culqi).
8. Reservas online (link público del profesional para que el paciente reserve cita).
9. Trial de 14 días + suscripción mensual con Stripe.

### Fase 2 — App del paciente + integración Daily Coach (2 meses)
- App móvil Expo del paciente, **buena** (donde Almendra es débil).
- **Agente 1 (Onboarding)** por WhatsApp.
- **Integración con el Daily Coach externo:** webhooks bidireccionales, sincronización de contexto, registro de eventos en la plataforma.
- Registro de cumplimiento del paciente (qué comió, fotos, peso diario) desde la app y desde el Daily Coach.
- Notificaciones push y por WhatsApp.

### Fase 3 — Inteligencia y retención (1-2 meses)
- **Agente 3 (Progress Analyst)** con reporte semanal.
- **Agente 4 (Recipe Assistant)**.
- Estadísticas del negocio.
- Módulo de recuperación de pacientes inactivos.
- Plantillas reutilizables de planes.

### Fase 4 — Escalar y monetizar (continuo)
- Plan Teams para clínicas.
- Página web personalizada del profesional.
- Comunidad de recetas compartidas entre profesionales.
- Rutinas de entrenamiento.
- Integración Stripe / PayPal para profesionales fuera de Perú.

---

## 6. Stack tecnológico

| Capa | Tecnología | Justificación |
|---|---|---|
| **Frontend web** | Next.js 15 + TypeScript + Tailwind + shadcn/ui | Estándar moderno, Claude Code lo domina, deploy gratis en Vercel |
| **App móvil** | Expo (React Native) + TypeScript | Mismo lenguaje, una app para iOS y Android, file-based routing |
| **Backend + DB** | Supabase (Postgres + Auth + Storage + Realtime + Edge Functions) | Reemplaza Firebase con Postgres real. RLS para seguridad |
| **IA / Agentes** | Anthropic API (Claude Sonnet 4.6 y Haiku 4.5) | Sonnet para planes y análisis complejos, Haiku para coach diario rápido |
| **WhatsApp** | WhatsApp Cloud API (Meta) + Twilio como fallback | Mensajes salientes y entrantes, plantillas aprobadas |
| **Pagos LATAM** | Culqi (Perú: Yape, Plin, tarjeta) | Mejor procesador peruano |
| **Pagos internacional** | Stripe | Para profesionales fuera de Perú |
| **Emails transaccionales** | Resend | Recibos, recordatorios, alertas |
| **PDFs** | react-pdf | Para exportar planes nutricionales |
| **Hosting** | Vercel (web) | Gratis hasta tener tráfico real |
| **Repositorio** | GitHub | Versionado y CI |

---

## 7. Estructura del monorepo

```
plataforma-nutri/
├── apps/
│   ├── web/                      # Next.js — landing + panel del profesional
│   │   ├── app/
│   │   │   ├── (public)/         # landing, pricing, legal
│   │   │   ├── (auth)/           # login, signup
│   │   │   ├── (dashboard)/      # panel del profesional
│   │   │   │   ├── patients/
│   │   │   │   ├── plans/
│   │   │   │   ├── appointments/
│   │   │   │   ├── packages/     # packs de venta
│   │   │   │   ├── billing/      # suscripción del profesional
│   │   │   │   ├── stats/
│   │   │   │   ├── settings/
│   │   │   │   └── agents/       # configuración de los agentes IA
│   │   │   ├── (public-booking)/ # /n/[slug] — reserva pública del profesional
│   │   │   └── api/
│   │   │       ├── agents/       # endpoints para invocar agentes
│   │   │       ├── stripe/       # webhooks
│   │   │       ├── culqi/        # webhooks
│   │   │       └── whatsapp/     # webhook entrante
│   │   ├── components/
│   │   ├── lib/
│   │   └── public/
│   └── mobile/                   # Expo — app del paciente
│       ├── app/
│       │   ├── (auth)/
│       │   └── (tabs)/
│       │       ├── plan.tsx
│       │       ├── progress.tsx
│       │       ├── chat.tsx      # chat con su Daily Coach
│       │       └── profile.tsx
│       └── lib/
├── packages/
│   ├── types/                    # tipos TS compartidos (auto-generados desde Supabase)
│   ├── agents/                   # lógica de los 4 agentes (compartida)
│   │   ├── onboarding-agent.ts
│   │   ├── plan-generator.ts
│   │   ├── progress-analyst.ts
│   │   ├── recipe-assistant.ts
│   │   └── shared/               # prompts, herramientas comunes
│   ├── integrations/             # integraciones con servicios externos
│   │   └── daily-coach/          # cliente + webhooks del Daily Coach existente
│   │       ├── client.ts         # llamadas salientes (sync de contexto)
│   │       ├── webhook.ts        # validación y parseo de eventos entrantes
│   │       ├── types.ts          # contratos compartidos
│   │       └── README.md         # documentación de la integración
│   └── ui/                       # componentes compartidos (opcional)
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql
│   │   ├── 0002_rls_policies.sql
│   │   └── 0003_seed_peruvian_foods.sql
│   ├── functions/                # Edge Functions
│   │   ├── stripe-webhook/
│   │   ├── culqi-webhook/
│   │   ├── whatsapp-inbound/
│   │   ├── daily-coach-webhook/  # eventos entrantes del Daily Coach externo
│   │   └── weekly-progress-report/
│   └── seed.sql
├── .env.example
├── pnpm-workspace.yaml
├── package.json
├── BRIEF.md                      # este documento
└── README.md
```

---

## 8. Esquema de base de datos (resumen)

Tablas principales:

- `professionals` — el nutricionista (extiende `auth.users`).
- `patients` — los clientes del profesional. Puede tener `auth_user_id` ligado para acceder a la app.
- `measurements` — mediciones del paciente a lo largo del tiempo.
- `foods` — catálogo de alimentos (públicos + creados por el profesional). Incluye categoría peruana.
- `household_measures` — equivalencias caseras (1 cucharada de avena = 12g).
- `meal_plans` — planes alimenticios asignados a un paciente.
- `meals` — comidas dentro de un plan.
- `plan_templates` — plantillas reutilizables de planes.
- `appointments` — citas.
- `packages` — packs de venta del profesional.
- `package_purchases` — compras de packs por paciente.
- `agent_conversations` — historial de conversaciones con los agentes IA.
- `agent_actions` — acciones que los agentes tomaron o sugirieron.
- `whatsapp_messages` — mensajes enviados/recibidos por WhatsApp.
- `patient_tags` — etiquetas para segmentar pacientes.
- `subscriptions` — estado de la suscripción del profesional.

El archivo `schema.sql` tiene el SQL completo con todos los índices, triggers y políticas RLS.

---

## 9. Variables de entorno

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Anthropic
ANTHROPIC_API_KEY=

# WhatsApp Cloud API
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=

# Stripe (suscripciones del profesional)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Culqi (cobros de pacientes en Perú)
CULQI_SECRET_KEY=
NEXT_PUBLIC_CULQI_PUBLIC_KEY=

# Resend (emails)
RESEND_API_KEY=

# Daily Coach (servicio externo ya desarrollado)
DAILY_COACH_BASE_URL=
DAILY_COACH_API_KEY=
DAILY_COACH_WEBHOOK_SECRET=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 10. Reglas de código y arquitectura

1. **TypeScript estricto** en web y móvil. Sin `any` excepto casos justificados.
2. **Server Components por default** en Next.js. Solo `"use client"` cuando hay interactividad.
3. **RLS activado en TODAS las tablas.** Nunca confiar solo en el frontend.
4. **Los agentes IA viven en `packages/agents`** para que web y móvil los puedan usar.
5. **Prompts de los agentes versionados en el repo**, no hardcodeados sueltos.
6. **Pagos siempre verificados via webhook**, nunca solo confiando en el callback del cliente.
7. **Logs estructurados** en JSON para todo lo que toque dinero o salud del paciente.
8. **Datos médicos cifrados en reposo.** Supabase ya lo hace por default, pero documentar.
9. **i18n preparado desde el inicio**, aunque empecemos en español. Usar `next-intl`.
10. **No commitear secretos.** Usar `.env.local` (gitignored) y `.env.example` con keys placeholder.

---

## 11. Métricas de éxito

### Producto (Fase 1 → 3)
- Tiempo para generar un plan: **< 30 segundos** (vs 30-60 min manual).
- Adopción del plan por el paciente: **> 70%** del plan se sigue (medido por respuestas al Daily Coach).
- Reducción del churn de pacientes: pacientes activos por 60+ días aumenta 30%.

### Negocio (Mes 6 → 12)
- 100 profesionales pagantes en Perú al mes 6.
- 500 profesionales pagantes (incluyendo LATAM) al mes 12.
- MRR de S/30,000+ al mes 12.
- Churn mensual < 5%.

---

## 12. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| WhatsApp Cloud API se vuelve caro al escalar | Modelo de costo en el pricing; pasar a webhook tipo `wati` o `360dialog` si hace falta |
| Anthropic API se vuelve cara | Usar Claude Haiku para coaching diario y Sonnet solo para planes; cache de prompts |
| Almendra responde bajando precios | Diferenciador no es precio sino IA + WhatsApp + UX |
| Cumplimiento legal de datos médicos | Términos claros, política de privacidad, cifrado en reposo, no compartir con terceros |
| Adopción de la app del paciente baja | El paciente NO necesita la app — la usa por WhatsApp principalmente. La app es complemento |
| Soledad del founder técnico | Tener cofundador comercial validando con clientes en paralelo |

---

## 13. Próximos pasos concretos

1. **Validación con 5 nutricionistas** en llamadas (1 semana).
2. **Reservar nombre y dominio.**
3. **Crear cuentas** (Supabase, Vercel, GitHub, Anthropic).
4. **Pasar a Claude Code** con el primer prompt (ver `PRIMER-PROMPT.md`).
5. **Construir Fase 1** en sprints semanales.
