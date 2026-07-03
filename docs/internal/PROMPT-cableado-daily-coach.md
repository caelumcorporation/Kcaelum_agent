# Prompt para Claude Code — Cablear el Daily Coach desde el dashboard

> **Cómo usar:** abre Claude Code en este repo y pega todo lo que está debajo de
> `=== PEGAR DESDE AQUÍ ===`. Claude Code hará el cableado y se detendrá a
> mostrarte los cambios. Revisa los diffs antes de aprobar.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones del repo
(TypeScript estricto, cero `any`, Server Components/Actions, ver `CLAUDE.md`).

## Contexto

La integración Daily Coach ya tiene toda la plomería: los endpoints de entrada
(`/api/events`, `/api/patients/by-phone/[phone]`) y el cliente de salida
`DailyCoachClient` (en `@plataforma-nutri/integrations-daily-coach`) con los
métodos `sendMessage`, `reloadPatient` y `sendPlan`. **Lo que falta** es que el
dashboard llame a ese cliente. Hoy ningún Server Action lo usa. Tu tarea es
cablear esas 3 llamadas.

El `patient_id` que espera el Daily Coach es el **UUID del paciente en la
Plataforma** (el mismo `patients.id`), confirmado en `packages/integrations/daily-coach/src/types.ts`.

## Tarea 1 — Helper seguro (no debe romper el flujo del nutri)

Crea `apps/web/lib/daily-coach/notify.ts` (server-only). Exporta una función
`notifyDailyCoach(fn)` que:

1. Si falta `process.env.DAILY_COACH_BASE_URL` o `process.env.DAILY_COACH_SERVICE_TOKEN`,
   retorna sin hacer nada (no-op). Así el cableado queda inerte hasta que se
   configuren esas variables.
2. Si están, instancia `DailyCoachClient.fromEnv()` y ejecuta `await fn(client)`
   dentro de un `try/catch`.
3. Ante cualquier error: `console.error("[daily-coach]", error)` y **lo traga**
   (nunca relanza). La acción del nutricionista jamás debe fallar porque el Daily
   Coach esté caído o sin configurar.

Firma sugerida:
```ts
import { DailyCoachClient } from "@plataforma-nutri/integrations-daily-coach";

export async function notifyDailyCoach(
  fn: (client: DailyCoachClient) => Promise<void>,
): Promise<void> { /* ... */ }
```

## Tarea 2 — `reloadPatient` al editar un paciente

En `apps/web/app/(dashboard)/dashboard/patients/[id]/actions.ts`, función
`updatePatient`: después del update exitoso (después del bloque `if (error) {...}`
y **antes** de `revalidatePath`/`redirect`), agrega:

```ts
await notifyDailyCoach((dc) => dc.reloadPatient({ patient_id: patientId }));
```

Motivo: el nutri cambió la ficha; el Daily Coach debe invalidar su caché y
releerla en la próxima interacción con el paciente.

## Tarea 3 — `sendPlan` al crear un plan

En `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/actions.ts`, función
`generateAndSavePlan`: después de insertar `meals` e `meal_items` y registrar el
`agent_action`, y **antes** del `redirect` final, envía el plan al Daily Coach.

Arma un `plan_payload` de tipo `PlanPayload` (ver `types.ts`). Para tener el
`food_name` de cada item, re-consulta el plan recién guardado uniendo
`meal_items` con `foods(name)` (usa `custom_name` como fallback cuando no haya
`food_id`). Luego:

```ts
await notifyDailyCoach((dc) =>
  dc.sendPlan({ patient_id: patientId, plan_payload }),
);
```

Alternativa más simple (si prefieres): mandar
`plan_pdf_url: \`${process.env.NEXT_PUBLIC_APP_URL}/api/plans/${planId}/pdf\``.
**Pero ojo:** la ruta del PDF hoy exige la sesión del profesional, así que el
Daily Coach (que se autentica con service token) probablemente no podría
descargarla. Si eliges la URL, primero haz que ese endpoint acepte también el
service token. **Recomendado: usa `plan_payload`** para evitar el problema de
autenticación.

## Tarea 4 — `sendMessage` (acción nueva + UI)

1. En el mismo `patients/[id]/actions.ts`, agrega un Server Action:
   ```ts
   export async function sendMessageToPatient(patientId: string, formData: FormData) { ... }
   ```
   - Lee `message_text`; si viene vacío, `redirect` con `?error=...`.
   - `await notifyDailyCoach((dc) => dc.sendMessage({ patient_id: patientId, message_text }));`
   - `revalidatePath` del paciente y `redirect` de vuelta a la ficha con
     `?sent=1` (o `?error=...` si algo del formulario falla).

2. En la ficha del paciente `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`,
   agrega un formulario pequeño "Enviar mensaje por WhatsApp (vía Daily Coach)"
   con un `<textarea name="message_text">` y un botón de enviar, que postee a la
   acción (con `patientId` bindeado). **Muéstralo solo si el paciente tiene
   `whatsapp_number`.** Usa los componentes de UI existentes (Button, Textarea)
   para mantener el estilo.

## Cosas que NO debes romper

- **Nunca** envuelvas `redirect()` de Next dentro de un `try/catch`: lanza
  `NEXT_REDIRECT` a propósito. Las llamadas al Daily Coach van **antes** del
  redirect, y `notifyDailyCoach` nunca lanza, así que no hay conflicto.
- Las variables `DAILY_COACH_*` son **server-only**; nunca con prefijo
  `NEXT_PUBLIC_`. Los Server Actions corren en el servidor, así que pueden leerlas.
- No toques la lógica existente de Supabase ni los redirects de error que ya hay.

## Verificación (hazla antes de decirme que terminaste)

1. `pnpm typecheck` pasa sin errores.
2. Con las variables `DAILY_COACH_*` **sin configurar**: editar un paciente,
   crear un plan y (si se muestra) enviar un mensaje funcionan igual y **no**
   lanzan error (el helper hace no-op).
3. Confirma con grep que `notifyDailyCoach` se importa y se usa en los dos
   `actions.ts`.
4. Muéstrame un resumen de los diffs de cada archivo tocado.

=== FIN ===
