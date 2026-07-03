# Reporte — Mejoras UX del form de paciente (Lote 2)

Mejoras de UX y validaciones del formulario de paciente: teléfono
internacional con bandera, validaciones inline en tiempo real, separación de
"crear" (mínimo) vs "editar" (completo) y campos clínicos/administrativos
nuevos. Castellano peruano neutro, TypeScript estricto, backend/RLS sin tocar.

Patrones reutilizables documentados en `docs/form-patterns.md`.

---

## Campos nuevos en el schema

Migración: `supabase/migrations/0061_patient_new_fields.sql` — todos los campos
son **nullable y aditivos** (`add column if not exists`), aplicados a
`public.patients`. Idempotente.

| Columna | Tipo | Check |
|---|---|---|
| `occupation` | `text` | — |
| `document_type` | `text` | `in ('dni','ce','passport','other')` |
| `document_number` | `text` | — |
| `insurance_type` | `text` | `in ('sis','essalud','eps','particular','none')` |
| `referral_source` | `text` | — |
| `emergency_contact_name` | `text` | — |
| `emergency_contact_phone` | `text` | — |
| `emergency_contact_relation` | `text` | — |
| `civil_status` | `text` | `in ('soltero','casado','conviviente','divorciado','viudo','otro')` |
| `preferred_language` | `text` | `default 'es'`, `in ('es','en','qu')` |

Además, índice parcial para dedup/búsqueda por documento:

```sql
create index if not exists idx_patients_document
  on public.patients(professional_id, document_type, document_number)
  where document_number is not null;
```

> **Nota de numeración:** el PROMPT original sugería `0051`, pero esa
> numeración ya estaba tomada. `0061` es el siguiente correlativo libre (el
> Lote Almendra LATAM reservó `0054`–`0060`), así que ambos lotes mergean sin
> colisión.

---

## Crear (mínimo) vs editar (completo)

La idea estructural del lote: al **crear** un paciente solo se pide lo mínimo
necesario para poder contactarlo y arrancar el onboarding; el resto se llena
después (cuestionario asincrónico o primera consulta).

- **Crear — mínimo:** nombre + WhatsApp + email + fecha de nacimiento +
  género. Nada de antropometría, salud, preferencias ni notas.
- **Modal post-creación "¿Cómo quieres continuar?"** con 3 opciones:
  enviar cuestionario por WhatsApp (recomendado), programar primera consulta,
  o completar la ficha ahora; más un "Saltar" hacia la ficha.
- **Editar — completo:** form con todos los campos (los previos + los nuevos
  de este lote), en `/dashboard/patients/[id]/edit`.

El componente de edición completa
(`apps/web/components/dashboard/patient-form.tsx`) ya integra los campos
nuevos, el `<PhoneInput />`, las validaciones inline y `useUnsavedChanges`.

---

## Validaciones aplicadas

Helpers de cliente en `apps/web/lib/`:

| Validación | Helper | Regla |
|---|---|---|
| Teléfono | `isPhoneValid` (`lib/phone.ts`) | E.164 vía `libphonenumber-js`. |
| Email | `isValidEmail` (`lib/validation.ts`) | Un solo `@` + punto en el dominio. |
| DNI | `isValidDocument('dni', v)` | 8 dígitos exactos. |
| Carné de extranjería | `isValidDocument('ce', v)` | 9 dígitos exactos. |
| Pasaporte | `isValidDocument('passport', v)` | 6 a 12 alfanuméricos. |
| Ayuda por documento | `documentHint(type)` | Texto del formato esperado bajo el input. |

Feedback visual: `border-destructive` + mensaje rojo `text-[11px]` en error;
"Válido" en verde en campos críticos. El documento vacío se considera válido
(es opcional).

---

## Primitivos reutilizables nuevos

Documentados en detalle en `docs/form-patterns.md`:

- `apps/web/components/ui/phone-input.tsx` — `<PhoneInput />` intl con bandera;
  emite E.164 en un input hidden (viaja en el `FormData` sin JS extra).
- `apps/web/lib/phone.ts` — `isPhoneValid`, `formatPhoneDisplay`.
- `apps/web/lib/validation.ts` — `isValidEmail`, `isValidDocument`,
  `documentHint`.
- `apps/web/lib/hooks/use-unsaved-changes.ts` — `useUnsavedChanges(hasChanges)`
  (aviso nativo de abandono con cambios sin guardar).
- Autoguardado de borrador en `localStorage` (patrón, key
  `kcaelum:patient-draft`, solo en el form de crear).

---

## Dependencias nuevas

Instaladas en `apps/web`:

- `react-international-phone` — UI del selector de país + input del teléfono.
- `libphonenumber-js` — parseo y validación E.164 detrás de `isPhoneValid`.

---

## Migración a aplicar

> ⚠️ Aplicar en Supabase → SQL Editor antes del deploy.

`supabase/migrations/0061_patient_new_fields.sql` — 10 columnas nuevas en
`patients` + índice parcial por documento. Aditiva e idempotente.

---

## Pendientes y recomendaciones

- **PhoneInput en settings del nutri:** aplicar el mismo `<PhoneInput />` a los
  forms de teléfono fuera del paciente (settings del profesional, cuestionario
  del paciente) quedó **fuera de este lote** para no chocar con otra rama que
  toca `settings/page.tsx`. Hacerlo en un lote posterior.
- **Bloque B.5 "estilo de vida"** del índice maestro sigue **sin
  implementar**.
- **`document_number` sin validación de obligatoriedad en backend:** las
  validaciones son solo de formato y de cliente; si se quiere garantizar
  unicidad de documento por profesional, falta un constraint/RPC. El índice
  `idx_patients_document` es no único (solo acelera dedup/búsqueda).
- **Smoke test sugerido tras aplicar la migración:** crear paciente con todos
  los campos, cambiar el país de la bandera y ver el prefijo cambiar, validar
  un DNI inválido (7 dígitos → error rojo), y probar el aviso de abandono con
  cambios sin guardar.
