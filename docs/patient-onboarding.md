# Onboarding asincrónico del paciente

Cuestionario que el paciente responde por un link compartible, antes (o en
lugar) de la primera consulta. A diferencia de Almendra (solo mobile), nuestra
vista pública es responsive **mobile + desktop**. Migración:
`0030_questionnaire_templates_and_responses.sql`.

## Modelo de datos

- **`questionnaire_templates`** — plantillas por profesional. `kind`:
  `first_consultation` | `follow_up` | `custom`. `sections` (jsonb): array de
  pasos `{ id, title, estimated_minutes, fields[] }`, cada field
  `{ key, label, type, options?, min?, max? }`. Types soportados por el wizard:
  `text`, `textarea`, `number`, `select`, `chips`, `radio_cards`/`radio`,
  `slider`.
- **`onboarding_responses`** — una respuesta por paciente+plantilla.
  `access_token` (credencial pública), `responses` (jsonb), `steps_completed`,
  `total_steps`, `status` (sent/in_progress/completed/expired).

### RPCs públicas (SECURITY DEFINER, grant a anon+authenticated)

- `get_onboarding_by_token(token)` — devuelve la respuesta + branding del nutri
  (`brand_name`, `logo_url`, `accent_color`, `display_font`, `full_name`) + las
  `sections` del template. La usa la vista pública sin auth.
- `save_onboarding_response(token, new_responses, new_steps)` — upsert con
  autoguardado; marca `completed` al alcanzar `total_steps`.

## Plantillas seed (vía trigger por profesional)

1. **Primera consulta** — 7 pasos (~12 min): datos personales · antecedentes
   médicos · hábitos y rutina · mediciones básicas · preferencias alimentarias
   · anamnesis 24h recall · objetivo y expectativas.
2. **Control / Seguimiento** — 4 pasos (~4 min): cómo te has sentido · peso +
   cintura · cumplimiento del plan · cambios o notas.

## Vistas

- **Nutri** — `app/(dashboard)/dashboard/patients/[id]/onboarding/page.tsx`:
  selecciona plantilla, genera el link
  (`/p/<public_slug>/onboarding/<accessToken>`), comparte por WhatsApp / Email /
  QR, y ve el progreso en vivo.
- **Paciente (pública, sin auth)** —
  `app/p/[slug]/onboarding/[accessToken]/page.tsx` + `OnboardingForm` (client):
  - Mobile (<768px): stack vertical, header sticky con progreso, footer fijo.
  - Desktop (≥768px): grid `260px / 1fr / 320px` (índice de pasos · formulario ·
    card del nutri + tips + privacidad).
  - Branding del nutri aplicado vía `<style>` (accent_color → `--accent`,
    display_font → `--font-display`).
  - Autoguardado debounced (~800ms).

## Reuso

El wizard hereda los labels de gender/goal de
`components/dashboard/patient-form.tsx`. Al completar, el RPC marca `completed`;
la precarga de datos en `patients` sin sobreescribir lo cargado manualmente
queda como mejora futura.

## QR

Como `qrcode.react` no está instalado, el QR se genera vía imagen
(`api.qrserver.com`). Si se instala el paquete más adelante, reemplazar el
`<img>` por el componente.
