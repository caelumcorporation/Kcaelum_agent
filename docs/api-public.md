# API pública de KCAELUM

API REST de solo lectura para que cada nutricionista consuma sus propios datos
(p. ej. listar pacientes) desde sistemas externos, usando claves API que él
mismo genera y revoca desde el dashboard.

- **Base URL:** `https://<tu-dominio>` (en local `http://localhost:3000`).
- **Versión actual:** `v1`.
- **Formato:** JSON.

---

## Autenticación

Todas las llamadas requieren una clave API en el header `Authorization` con el
esquema `Bearer`:

```
Authorization: Bearer pk_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

La clave identifica al profesional dueño. Solo verás los datos de ese
profesional; el aislamiento por cuenta se aplica del lado del servidor.

Respuestas de error de autenticación → **HTTP 401**:

```json
{ "error": "unauthorized", "detail": "Clave API inválida." }
```

Casos que devuelven 401:

- Falta el header `Authorization`.
- La clave no existe.
- La clave expiró.
- La clave no tiene el permiso (`scope`) requerido.

> Por seguridad, los mensajes no distinguen entre "clave inexistente" y "clave
> incorrecta".

---

## Cómo crear y revocar claves

Desde el dashboard: **Configuración → Claves API**.

1. **Crear nueva clave:** ponle un nombre, elige permisos (`patients:read`) y,
   opcionalmente, una fecha de expiración.
2. Al crearla, la clave completa se muestra **una sola vez**. Cópiala en ese
   momento.
3. **Revocar:** elimina la clave desde la lista. Cualquier llamada con esa
   clave pasará a devolver 401 de inmediato.

### Nota de seguridad

- El valor en claro de la clave **se muestra una sola vez** al crearla y **no
  se puede recuperar** después. Si la pierdes, revócala y crea otra.
- En la base de datos solo se guarda el **hash SHA-256** de la clave (nunca el
  valor en claro). Se guarda además un prefijo visible (`pk_live_xxxx`) para
  poder identificar la clave en la lista.
- La clave nunca viaja por la URL ni se registra en logs. Trátala como un
  secreto: no la subas a repositorios ni la pegues en código cliente.

---

## Endpoints

### `GET /api/public/v1/patients`

Devuelve la lista de pacientes del profesional dueño de la clave.

**Permiso requerido:** `patients:read`.

#### Ejemplo de request

```bash
curl https://tu-dominio.com/api/public/v1/patients \
  -H "Authorization: Bearer pk_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
```

#### Ejemplo de respuesta (200)

```json
{
  "professional_id": "8f3c2b1a-...",
  "count": 2,
  "patients": [
    {
      "id": "a1b2c3d4-...",
      "full_name": "María García",
      "email": "maria@example.com",
      "phone": "999888777",
      "whatsapp_number": "+51999888777",
      "gender": "female",
      "goal": "lose_weight",
      "active": true,
      "last_activity_at": "2026-06-20T14:05:00.000Z",
      "created_at": "2026-05-01T09:00:00.000Z"
    },
    {
      "id": "e5f6g7h8-...",
      "full_name": "Juan Pérez",
      "email": null,
      "phone": null,
      "whatsapp_number": "+51987654321",
      "gender": "male",
      "goal": "gain_muscle",
      "active": true,
      "last_activity_at": "2026-06-22T18:30:00.000Z",
      "created_at": "2026-06-10T11:20:00.000Z"
    }
  ]
}
```

Cada llamada exitosa actualiza el campo `last_used_at` de la clave (visible en
el dashboard).

---

## Modelo de datos

Las claves viven en la tabla `professional_api_keys` (migración
`0059_professional_api_keys.sql`):

| Columna           | Descripción                                            |
| ----------------- | ------------------------------------------------------ |
| `name`            | Nombre legible que le da el nutri.                     |
| `key_hash`        | SHA-256 de la clave en claro (único). Nunca el valor.  |
| `prefix`          | Primeros ~12 chars visibles (`pk_live_xxxx`).          |
| `scopes`          | Permisos, p. ej. `{patients:read}`.                    |
| `last_used_at`    | Última vez que se usó la clave.                        |
| `expires_at`      | Fecha de expiración opcional.                          |
| `created_at`      | Fecha de creación.                                     |

RLS activo: cada profesional solo ve y administra sus propias claves
(`professional_id = auth.uid()`). El endpoint público valida la clave con el
cliente service-role para bypassear RLS de forma controlada y server-only.
