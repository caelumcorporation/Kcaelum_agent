# Prompt para Claude Code — Botón "Enviar plan por WhatsApp" (vía Daily Coach)

> **Cómo usar:** pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===` en
> un **segundo terminal** con Claude Code. Está diseñado para NO chocar con la
> tarea de la calculadora que corre en el otro terminal.
>
> **Antes de correrlo:** asegúrate de haber **commiteado** lo que esté sin
> guardar, para partir de un estado limpio.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones del repo
(TypeScript estricto, Server Components por defecto, Tailwind + `components/ui`,
ver `CLAUDE.md`).

## ⚠️ Restricción de paralelismo (IMPORTANTE)

Otra instancia de Claude Code está trabajando **en paralelo** sobre estos
archivos. **NO los toques bajo ninguna circunstancia:**

- `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/actions.ts`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx`
- `packages/types/src/index.ts`
- `apps/web/components/dashboard/requirements-calculator.tsx` (si existe)

Si `pnpm typecheck` arroja errores **en esos archivos**, ignóralos: son de la
otra tarea, no tuya. Concéntrate en que **tus** archivos compilen.

## Objetivo

En la ficha del plan hay un botón "Enviar por WhatsApp" que hoy está
**desactivado** (`disabled`, con title "Próximamente"). Vamos a **activarlo** para
que envíe ese plan al paciente a través del Daily Coach, usando el cliente que ya
está cableado (`notifyDailyCoach` + `dc.sendPlan`).

Ya existe el helper `apps/web/lib/daily-coach/notify.ts` con:
```ts
export async function notifyDailyCoach(
  fn: (client: DailyCoachClient) => Promise<void>,
): Promise<void>
```
(hace no-op si el Daily Coach no está configurado y nunca lanza). **Reúsalo, no lo
modifiques.**

## Qué construir (solo estos 2 archivos)

### 1. NUEVO: `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/[planId]/actions.ts`

Server Action `sendPlanToPatient(patientId: string, planId: string)` que:

- Crea el cliente Supabase (patrón de los otros actions: `cookies()` +
  `createClient`), valida sesión con `getUser()` (si no hay, `redirect("/login")`).
- Carga el plan y arma un `plan_payload` de tipo `PlanPayload` (impórtalo de
  `@plataforma-nutri/integrations-daily-coach`). Consultas:
  - `meal_plans` → `id, title, description, total_calories` (where `id = planId`).
  - `meals` → `id, meal_type, name, description, calories, order_index`
    (where `meal_plan_id = planId`, order by `order_index`).
  - `meal_items` → `meal_id, quantity_g, household_measure, custom_name, foods(name)`
    (where `meal_id in [...]`).
- Mapea cada item a `{ food_name: foods?.name ?? custom_name ?? null, quantity_g, household_measure }`.
- Llama:
  ```ts
  await notifyDailyCoach((dc) => dc.sendPlan({ patient_id: patientId, plan_payload }));
  ```
- `revalidatePath` de la ficha del plan y `redirect` de vuelta con `?sent=1`
  (o `?error=<msg>` si el plan no existe).
- **Nunca** envuelvas `redirect()` en try/catch.

Sketch de referencia (ajústalo a los tipos reales):
```ts
"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { PlanPayload } from "@plataforma-nutri/integrations-daily-coach";
import { createClient } from "@/lib/supabase/server";
import { notifyDailyCoach } from "@/lib/daily-coach/notify";

export async function sendPlanToPatient(patientId: string, planId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id, title, description, total_calories")
    .eq("id", planId)
    .maybeSingle();
  if (!plan) {
    redirect(`/dashboard/patients/${patientId}/plans/${planId}?error=` +
      encodeURIComponent("No encontramos el plan."));
  }

  const { data: meals } = await supabase
    .from("meals")
    .select("id, meal_type, name, description, calories, order_index")
    .eq("meal_plan_id", planId)
    .order("order_index");

  const mealIds = (meals ?? []).map((m) => m.id);
  const { data: items } = mealIds.length
    ? await supabase
        .from("meal_items")
        .select("meal_id, quantity_g, household_measure, custom_name, foods(name)")
        .in("meal_id", mealIds)
    : { data: [] };

  const plan_payload: PlanPayload = {
    plan_id: plan.id,
    title: plan.title,
    description: plan.description,
    total_calories: plan.total_calories,
    meals: (meals ?? []).map((m) => ({
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      items: (items ?? [])
        .filter((it) => it.meal_id === m.id)
        .map((it) => ({
          food_name:
            (it.foods as { name?: string } | null)?.name ?? it.custom_name ?? null,
          quantity_g: it.quantity_g,
          household_measure: it.household_measure,
        })),
    })),
  };

  await notifyDailyCoach((dc) => dc.sendPlan({ patient_id: patientId, plan_payload }));

  revalidatePath(`/dashboard/patients/${patientId}/plans/${planId}`);
  redirect(`/dashboard/patients/${patientId}/plans/${planId}?sent=1`);
}
```

### 2. EDITAR: `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/[planId]/page.tsx`

- Agrega `searchParams` a la firma del page para leer `?sent` y `?error`:
  `searchParams: Promise<{ sent?: string; error?: string }>`.
- Trae el `whatsapp_number` del paciente (consulta simple a `patients`:
  `select("whatsapp_number, full_name").eq("id", id)`).
- Reemplaza el `<Button ... disabled ...>Enviar por WhatsApp</Button>` actual
  (el que dice title "Próximamente"):
  - Si el paciente **tiene** `whatsapp_number`: renderiza un `<form>` con un
    `action` server-side inline (mismo patrón que el `removeAction` que ya existe
    en este archivo) que llame `sendPlanToPatient(id, planId)`, con un
    `<Button type="submit" variant="outline" size="sm">` y el ícono
    `MessageCircle`.
  - Si **no** tiene `whatsapp_number`: deja el botón desactivado pero cambia el
    title a "Agrega el WhatsApp del paciente en su ficha para poder enviarlo".
- Muestra un aviso pequeño arriba: si `?sent=1`, un banner verde "Plan enviado al
  paciente por WhatsApp."; si `?error`, un banner rojo con el mensaje. Usa el
  estilo de los banners que ya hay en otras páginas.

## Lo que NO debes hacer

- No toques los archivos listados en la restricción de paralelismo.
- No modifiques `notify.ts` ni el paquete `daily-coach`.
- No cambies el esquema de la base.
- No envuelvas `redirect()` en try/catch.

## Verificación (antes de decir que terminaste)

1. `pnpm typecheck` pasa para **tus** archivos (ignora errores de los archivos de
   la otra tarea en paralelo, si los hubiera).
2. Con un paciente **con** `whatsapp_number`: el botón aparece activo; al enviarlo
   redirige con el banner "Plan enviado…" y no lanza error aunque el Daily Coach
   no esté configurado (el helper hace no-op).
3. Con un paciente **sin** `whatsapp_number`: el botón sigue desactivado con el
   nuevo tooltip.
4. Muéstrame el diff de los 2 archivos (el nuevo `actions.ts` y el `page.tsx`).

=== FIN ===
