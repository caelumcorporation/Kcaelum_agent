# Setup de cron (recordatorios diarios)

Los recordatorios de cita se envían con un **Vercel Cron Job** que pega a un
endpoint protegido.

## Componentes

- **Endpoint**: `app/api/cron/daily-reminders/route.ts` — busca citas con
  estado `scheduled`/`confirmed` en la ventana ~24h adelante y envía un email
  de recordatorio (vía Resend) a cada paciente con email.
- **Config**: `apps/web/vercel.json` declara el cron.
- **Widget WhatsApp** (modo copy): el home muestra "Pendientes de hoy" con los
  mensajes pre-armados para enviar manualmente por WhatsApp. Esto es
  independiente del cron de email.

## vercel.json

```json
{
  "crons": [
    { "path": "/api/cron/daily-reminders", "schedule": "0 13 * * *" },
    { "path": "/api/cron/process-deletions", "schedule": "0 3 * * *" }
  ]
}
```

`0 13 * * *` = 13:00 UTC ≈ 08:00 Perú (UTC-5). Ajusta el horario si quieres.

`0 3 * * *` = 03:00 UTC ≈ 22:00 Perú: ejecuta el **hard delete** de cuentas con
grace period vencido (ver `docs/account-deletion.md`). Comparte el mismo
`CRON_SECRET` y `SUPABASE_SECRET_KEY`.

> Vercel Cron evalúa el `schedule` en **UTC**.

## Variable de entorno

```
CRON_SECRET=<un secreto largo y aleatorio>
```

En Vercel: **Project Settings → Environment Variables → CRON_SECRET**. Vercel
incluye automáticamente `Authorization: Bearer $CRON_SECRET` al invocar el cron,
y el endpoint lo verifica. Sin `CRON_SECRET` → 503. Token incorrecto → 401.

También requiere `SUPABASE_SECRET_KEY` (service role, ya usado por Daily Coach)
y `RESEND_API_KEY` para que los emails salgan (si falta, el endpoint corre pero
los envíos caen a log).

## Probar manualmente

```bash
curl -s -H "Authorization: Bearer $CRON_SECRET" \
  https://tudominio.com/api/cron/daily-reminders | jq
# → { "checked": 3, "sent": 2, "skipped": 1 }
```

## Notas

- Plan Vercel Hobby: máximo 2 cron jobs y frecuencia diaria. Suficiente.
- El cron NO envía WhatsApp (no hay Cloud API en este modo); eso es manual
  desde el widget del dashboard.
