# Health-check de persistencia

Endpoint de diagnóstico para verificar que el trigger `handle_new_user` está
creando un `professionals` por cada `auth.users`, y para ver el pulso de datos
(pacientes, planes, consultas, pagos).

## Endpoint

```
GET /api/admin/health-check
Authorization: Bearer <ADMIN_HEALTH_TOKEN>
```

(o `GET /api/admin/health-check?token=<ADMIN_HEALTH_TOKEN>`)

Requiere dos variables de entorno en el servidor (no `NEXT_PUBLIC_`):

```
ADMIN_HEALTH_TOKEN=<un secreto largo y aleatorio>
SUPABASE_SECRET_KEY=<service role key>
```

Si falta `ADMIN_HEALTH_TOKEN` → 503. Token incorrecto → 401.

## Respuesta

```json
{
  "checked_at": "2026-06-21T12:00:00.000Z",
  "auth_users": 12,
  "professionals": 12,
  "orphan_professionals": 0,
  "patients": 48,
  "plans": 30,
  "consultations": 21,
  "payments": 19,
  "healthy": true
}
```

- `orphan_professionals` = `auth_users − professionals`. Debe ser **0**.
  Si es > 0, hay usuarios sin perfil: el trigger falló o se creó el usuario
  antes de aplicar 0002/0034.

## Cómo correrlo

Local:

```bash
curl -s -H "Authorization: Bearer $ADMIN_HEALTH_TOKEN" \
  http://localhost:3000/api/admin/health-check | jq
```

Producción: igual, contra el dominio de Vercel.

## Reparar huérfanos

La migración `0034_fix_professionals_trigger.sql` expone una función de
backfill. En Supabase → SQL Editor:

```sql
select public.backfill_missing_professionals();  -- devuelve cuántos creó
```

El trigger endurecido en 0034 además ya **no aborta el signup** si el insert
del perfil fallara: captura la excepción, la loggea como warning y el backfill
recupera el perfil después.
