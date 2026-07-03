# Eliminación de cuenta del nutricionista

Flujo de eliminación de cuenta con **soft-delete + grace period de 30 días**,
diseñado para cumplir con la Ley 29733 (Perú) y los requisitos de App Store /
Google Play (2022): el usuario puede iniciar la eliminación, descargar sus
datos y cancelar dentro del plazo antes del borrado definitivo.

## Flujo del usuario

1. **Solicitud** — en `Configuración → Seguridad → Zona peligrosa`, el nutri:
   - (Recomendado) descarga todos sus datos vía `Descargar todos mis datos`
     (`GET /dashboard/settings/security/export-account` → JSON).
   - Pulsa `Eliminar mi cuenta`, ve el modal con sus estadísticas reales
     (pacientes activos, planes, consultas, total facturado) y la fecha de
     eliminación (+30 días).
   - Reautentica escribiendo su **email** y su **contraseña actual**.
   - Server action `requestAccountDeletion`: setea
     `scheduled_deletion_at = now()+30d`, genera `deletion_cancel_token`,
     registra en `audit_log` (`deletion_requested`), envía el email con el link
     de cancelación y cierra la sesión.
   - Aterriza en `/account/deletion-scheduled` (página pública informativa).

2. **Cancelación** — hay dos caminos, ambos dentro de los 30 días:
   - **Desde el email** (sin sesión): el link `/account/cancel-deletion?token=…`
     llama `cancelAccountDeletion(token)`, que invoca la RPC
     `cancel_account_deletion(p_token)` (`SECURITY DEFINER`, acotada al token
     porque sin sesión no aplican las policies RLS). Limpia los campos y
     registra `deletion_cancelled` (`via: email_token`).
   - **Logueado** (Etapa 7): al iniciar sesión, el dashboard muestra un banner
     ámbar con la fecha y `Restaurar mi cuenta`. El botón llama
     `restoreAccountDeletion`, que limpia los campos del propio row vía RLS
     `professionals_update_own` (no requiere el token del email).

3. **Hard delete** — el cron `GET /api/cron/process-deletions` (diario, 03:00
   UTC) corre con service-role e invoca la RPC
   `execute_pending_account_deletions()`. Para cada cuenta con
   `scheduled_deletion_at <= now()` borra el `auth.users`; las FK
   `on delete cascade` limpian `professionals` y todo lo asociado (patients,
   meal_plans, consultations, payments, etc.).

## Qué pasa con los datos

- Durante el grace period **no se borra nada**: la cuenta queda intacta y
  reactivable al instante.
- Tras el hard delete, **todo** lo del nutri se elimina permanentemente por
  cascade y **no es recuperable**.
- El `audit_log` del hard delete sobrevive al cascade: se guarda con
  `professional_id = NULL` y el id original en `entity_id` + `metadata`
  (porque `audit_log.professional_id` tiene FK `on delete cascade`).

## Esquema / migración

`supabase/migrations/0044_professional_account_deletion.sql`:

- Columnas en `professionals`: `scheduled_deletion_at`, `deletion_requested_at`,
  `deletion_cancel_token` (+ índices parciales).
- RPC `execute_pending_account_deletions()` — solo `service_role`.
- RPC `cancel_account_deletion(text)` — `anon` + `authenticated`.

## Variables de entorno

Todas ya existen (Lote 4): `CRON_SECRET`, `SUPABASE_SECRET_KEY`,
`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`.

## Probar end-to-end

```bash
# 1. Solicitar eliminación desde la UI con una cuenta de prueba.
# 2. Verificar el email (link de cancelación) y/o el banner al loguear.
# 3. Forzar el vencimiento en SQL:
#    update professionals set scheduled_deletion_at = now() - interval '1 day'
#    where id = '<uuid>';
# 4. Disparar el cron:
curl -s -H "Authorization: Bearer $CRON_SECRET" \
  https://nutricion.kcaelum.com/api/cron/process-deletions | jq
# → { "ok": true, "deleted_count": 1, "timestamp": "…" }
# 5. Confirmar que la cuenta ya no existe en auth.users.
```

## Disclaimer legal

La eliminación es **permanente** tras los 30 días. La plataforma conserva
únicamente el registro de auditoría anonimizado (sin datos personales del
nutri) por trazabilidad operativa. El usuario es responsable de exportar sus
datos antes de que venza el plazo.
