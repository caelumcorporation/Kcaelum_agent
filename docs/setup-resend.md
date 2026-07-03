# Setup Resend (emails transaccionales)

KCAELUM usa [Resend](https://resend.com) para todos los emails transaccionales.
Hay **dos caminos** que conviven:

1. **Emails de Auth de Supabase** (confirmación de signup, recovery de
   contraseña, invitación) → se envían vía el **SMTP custom** de Supabase
   apuntando a Resend. Supabase los dispara nativamente.
2. **Emails de producto** (invitación de paciente, recordatorio de cita, envío
   de plan) → se envían desde la app con el SDK de Resend
   (`apps/web/lib/email/`).

Si `RESEND_API_KEY` no está seteada, los envíos de producto caen a un
`console.warn` y **no rompen la app** (ver `lib/email/send.ts`).

---

## Paso 0 — Crear cuenta y dominio

1. Crear cuenta en https://resend.com.
2. **Domains → Add Domain**: agregar tu dominio (ej. `kcaelum.app`) y cargar
   los registros DNS (SPF, DKIM, opcional DMARC). Esperar verificación.
3. **API Keys → Create API Key** (permiso _Sending access_). Copiar el valor.

Variables de entorno (en `apps/web/.env.local` **y** en Vercel):

```
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
RESEND_FROM_EMAIL="KCAELUM <hola@tudominio.com>"
```

> En desarrollo, sin dominio verificado, Resend permite enviar desde
> `onboarding@resend.dev` solo a la dirección de tu cuenta. Es el default del
> código si no defines `RESEND_FROM_EMAIL`.

---

## Paso 1 — SMTP custom en Supabase (Auth emails)

Reemplaza el SMTP free de Supabase (rate-limited) por Resend.

1. Resend → **SMTP** (o usa las credenciales SMTP del panel): host
   `smtp.resend.com`, port `465`, user `resend`, password = tu `RESEND_API_KEY`.
2. Supabase Dashboard → **Authentication → Emails → SMTP Settings**:
   - Enable Custom SMTP: **ON**
   - Sender email: el mismo de `RESEND_FROM_EMAIL` (dominio verificado).
   - Sender name: `KCAELUM Nutrition`
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: `RESEND_API_KEY`
3. Guardar y enviar un test.

---

## Paso 2 — Activar verificación de email (obligatoria)

Supabase Dashboard → **Authentication → Sign In / Providers → Email**:

- **Confirm email: ON**

Con esto, el signup envía un correo de confirmación (vía Resend) y el usuario
debe confirmar antes de poder loguearse. El flujo de la app ya lo soporta:
`/auth/confirm-email` (pantalla post-signup) y el reenvío desde `/login`
(`supabase.auth.resend({ type: 'signup' })`).

URL Configuration (mismo panel):

```
Site URL:      https://tudominio.com        (o http://localhost:3000 en dev)
Redirect URLs: https://tudominio.com/auth/callback
               https://tudominio.com/auth/callback?next=/reset-password
```

---

## Paso 3 — Verificar

- Signup nuevo → llega correo de confirmación con branding.
- `/forgot-password` → llega correo de recovery → enlace abre `/reset-password`.
- Crear paciente con invitación → llega `patient-invite` (si configuraste
  `RESEND_FROM_EMAIL`).

Plantillas de producto en `apps/web/lib/email/templates/`:
`welcome`, `password-reset`, `patient-invite`, `appointment-reminder`,
`plan-delivery` — todas con branding KCAELUM (cream + accent verde).
