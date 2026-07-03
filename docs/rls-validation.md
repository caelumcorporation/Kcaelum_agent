# Validación de RLS — checklist con dos profesionales

> Tarea L2-T21 del backlog. Confirmar que las políticas RLS aíslan
> efectivamente los datos por profesional, simulando dos cuentas.

## Matriz de aislamiento esperada (por tabla)

| Tabla | Política | Resultado esperado |
|---|---|---|
| `professionals` | `auth.uid() = id` | Cada nutri solo ve su propia fila |
| `patients` | `auth.uid() = professional_id` | Cada nutri solo ve sus pacientes |
| `patient_tags` | exists patient del profesional | Solo tags de pacientes propios |
| `measurements` | exists patient del profesional | Solo mediciones de pacientes propios |
| `meal_plans` | `auth.uid() = professional_id` | Solo planes propios |
| `meals` | exists plan del profesional | Solo meals de planes propios |
| `meal_items` | exists meal → plan del profesional | Solo items de planes propios |
| `plan_templates` | `auth.uid() = professional_id` | Solo templates propias |
| `appointments` | `auth.uid() = professional_id` | Solo citas propias |
| `foods` | `professional_id is null OR auth.uid() = professional_id` | Público + propios |
| `packages` | `auth.uid() = professional_id` | Solo packs propios |
| `package_purchases` | `auth.uid() = professional_id` | Solo compras de pacientes propios |
| `agent_conversations` | `auth.uid() = professional_id` | Solo conversaciones propias |
| `agent_actions` | `auth.uid() = professional_id` | Solo alertas propias |
| `whatsapp_messages` | `auth.uid() = professional_id` | Solo mensajes propios |
| `meal_logs` | exists patient del profesional | Solo logs de pacientes propios |
| `professional_availability` (0006) | `auth.uid() = professional_id` | Solo disponibilidad propia |
| `exchange_groups` (0008) | público | Todos ven los 7 grupos |
| `anthropometry_holway_reference` (0016) | público | Todos ven las tablas |

## Checklist manual

### Pre-requisitos
1. Tener migraciones 0001-0017 aplicadas.
2. Tener dos navegadores distintos (o uno normal + uno incógnito) para
   mantener 2 sesiones activas en paralelo.

### Setup
1. **Profesional A**: `signup` con `nutri-a@test.com`.
2. **Profesional B**: `signup` con `nutri-b@test.com`.
3. Como A: crear paciente `Juan A`, agregar 1 medición y 1 plan.
4. Como B: crear paciente `Juan B`, agregar 1 medición y 1 plan.

### Pruebas (cada una debe dar el resultado esperado)

| # | Acción | Resultado esperado |
|---|---|---|
| 1 | A entra a `/dashboard/patients` | Ve solo `Juan A`. NO ve `Juan B`. |
| 2 | A entra a `/dashboard/plans` | Ve solo el plan de `Juan A`. NO ve el de B. |
| 3 | A intenta URL `/dashboard/patients/<id-Juan-B>` | 404 (notFound porque la query devuelve null) |
| 4 | A intenta `/dashboard/templates` | NO ve plantillas de B (si las creó) |
| 5 | A entra a `/dashboard/appointments` | NO ve citas de pacientes de B |
| 6 | A entra a `/dashboard/inbox` | NO ve alertas con `professional_id` de B |
| 7 | A entra a `/dashboard/foods` | Ve catálogo público + propios. Los foods que B creó **no** aparecen. |
| 8 | A descarga PDF `/api/plans/<id-plan-B>/pdf` | Responde 404 (plan no visible para A) |
| 9 | A intenta `/dashboard/settings` y modifica perfil | Solo modifica su propia fila |

### Caso edge: integración Daily Coach
Las rutas `/api/patients/by-phone/{phone}` y `/api/events` usan
`SUPABASE_SECRET_KEY` (bypassan RLS). Eso es intencional — el DC actúa
como sistema, no como usuario. **El guard es el header
`X-Service-Token`**: sin ese token, devuelven 401/403. Validar:

| # | Acción | Resultado |
|---|---|---|
| DC-1 | GET `/api/patients/by-phone/+51900000000` sin header | 401 |
| DC-2 | GET con token mal | 403 |
| DC-3 | GET con token bien y teléfono de paciente de A | Devuelve la ficha |

## Resultado de la última validación

**Pendiente — no ejecutada por automatización**. Esta tarea requiere
correr el setup manual en un proyecto Supabase con 2 cuentas reales.
Cuando se ejecute, anotar acá la fecha y los hallazgos.

```
Fecha:
Quien ejecutó:
Pruebas que fallaron (lista):
Acciones tomadas (lista):
```

## Por qué no se automatizó (todavía)

- Requiere 2 cuentas reales en Supabase y un test runner que pueda
  mantener 2 sesiones de auth en paralelo (típicamente Playwright).
- Playwright no está instalado en el repo y agregarlo para una sola
  prueba no se justifica.
- La matriz esperada está bien acotada (8 tablas con la misma fórmula
  `auth.uid() = professional_id`); el riesgo de regresión está más en
  agregar tablas nuevas SIN policy que en romper las existentes.

## Regla para futuras tablas

Cada migración nueva que cree una tabla con datos del profesional debe
incluir:

```sql
alter table public.<tabla> enable row level security;
create policy "<tabla>_by_professional" on public.<tabla>
  for all using (auth.uid() = professional_id);
```

(O equivalente vía `exists` si la columna `professional_id` está
indirecta). Sin esto, los datos quedarían visibles para todos los
usuarios autenticados.
