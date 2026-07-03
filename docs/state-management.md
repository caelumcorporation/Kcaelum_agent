# Estado de la aplicación — dónde vive cada cosa

Este repo es una webapp SSR sobre Postgres. **No hay estado global en
memoria.** Saberlo evita confusiones tipo "¿por qué no se actualizó el
componente cuando cambié la fila?".

---

## 1. Postgres (Supabase) — fuente de verdad

**Dónde:** las 20 tablas en `public.*` del proyecto Supabase. Esquema en
`supabase/migrations/`.

**Qué guarda:** todo lo que importa.

- `professionals` (perfil del dueño de la cuenta, suscripción,
  `public_slug`).
- `patients` (ficha clínica).
- `measurements` (peso, % grasa, perímetros).
- `meal_plans` + `meals` + `meal_items` (planes alimenticios).
- `foods` (catálogo público + propios) + `household_measures`.
- `appointments` + `professional_availability` (citas y horarios).
- `packages` + `package_purchases` (oferta comercial).
- `agent_conversations` + `agent_messages` + `agent_actions` (interacción
  con agentes IA, incluido el `daily_coach_external`).
- `whatsapp_messages` (registro de todo lo enviado/recibido).
- `meal_logs` (lo que el paciente reporta haber comido).
- `subscriptions`, `plan_templates`, `patient_tags`.

**Cómo se crea/modifica:**

- Server Components leen con
  `supabase.from("tabla").select(...)`. RLS aplica `auth.uid()`
  automáticamente.
- Server Actions hacen `insert/update/delete` y suelen llamar
  `revalidatePath(...)` antes de `redirect(...)` para invalidar el
  cache de Next.
- Triggers (`set_updated_at`, `update_patient_last_activity`,
  `handle_new_user`) mantienen campos derivados.

**Qué pasa al reiniciar el dev server:** **nada.** Los datos sobreviven.
Solo se borra el caché de Next y el proceso Node.

---

## 2. Cookies de sesión

**Dónde:** cookies httpOnly del navegador, manejadas por `@supabase/ssr`.

**Qué guardan:** el access token y el refresh token de Supabase Auth (los
nombres exactos los maneja la librería; nunca se leen a mano desde el
código).

**Cómo se crean/modifican:**

- En `signIn`: `supabase.auth.signInWithPassword()` setea las cookies
  sobre la respuesta del Server Action.
- En `signUp` (sin "Confirm email"): igual; con "Confirm email", las
  cookies se setean cuando el callback ejecuta
  `exchangeCodeForSession` o `verifyOtp`.
- En **cada request**, el middleware (`lib/supabase/middleware.ts`)
  llama `supabase.auth.getUser()`, lo cual refresca el access token si
  está por vencer. **Si quitas ese `await`, las cookies no se
  renuevan** y las sesiones expiran en pleno uso (hay un comentario en
  el código avisando).
- En `signOut`: `supabase.auth.signOut()` borra las cookies.

**Qué pasa al reiniciar el dev server:** las cookies viven en el
navegador, sobreviven. Si reinstalas el browser o borras cookies,
quedás sin sesión.

---

## 3. Server Components (RSC)

**Dónde:** archivos `*.tsx` en `apps/web/app/**` sin `"use client"`.

**Qué guardan:** **nada entre requests.** Cada render arma su propio
cliente Supabase desde el `cookieStore` del request y consulta de cero.

**Cómo funcionan:**

```ts
// Patrón típico
const cookieStore = await cookies();
const supabase = createClient(cookieStore);
const { data } = await supabase.from("patients").select(...);
return <div>{data.map(...)}</div>;
```

**Qué pasa al reiniciar:** se reconstruye el bundle al primer request
siguiente. Sin efectos sobre datos.

**Trampa frecuente:** un Server Component **no se vuelve a renderizar
sólo porque cambiaste una fila desde otra pestaña.** Para refrescar
hay que: navegar fuera y volver, o llamar `revalidatePath` desde una
Server Action en el mismo proceso.

---

## 4. Client Components

**Dónde:** archivos `*.tsx` con `"use client"`. Hoy es prácticamente solo
`apps/web/components/dashboard/sidebar-nav.tsx` (usa `usePathname`).

**Qué guardan:** estado local con `useState` / `useReducer`. Nada del
catálogo de Supabase está en client state en este momento — todas las
listas vienen de Server Components.

**Cómo funcionan:** usan `lib/supabase/client.ts` (browser client) si
hicieran falta llamadas en runtime. Hoy no se usa para llamadas; se
deja listo para cuando se agreguen suscripciones realtime, autocomplete,
etc.

**Qué pasa al reiniciar el dev server:** Next manda HMR; el componente
remonta y pierde su estado local.

---

## 5. Server Actions

**Dónde:** archivos con `"use server"` (uno por feature: `login/actions.ts`,
`patients/[id]/actions.ts`, etc.).

**Qué guardan:** nada entre invocaciones. Son funciones puras desde el
punto de vista del estado en memoria.

**Cómo comunican errores al usuario:**

```ts
if (!email || !password) {
  redirect(`/login?error=${encodeURIComponent("...")}`);
}
```

Convención uniforme: errores van como `?error=` en la URL; la página
los renderiza con `<p role="alert">` y se borran cuando el usuario
navega.

**Cómo invalidan caché de Next:** `revalidatePath("/dashboard/patients")`
antes del `redirect()` cuando hay mutación.

---

## 6. Variables de entorno

**Dónde:** `apps/web/.env.local` (gitignored). Plantilla en `.env.example`
en la raíz.

**Qué pasan:** se cargan **al boot** del proceso Node de Next. Cambios
requieren reiniciar `pnpm dev`. Las `NEXT_PUBLIC_*` se incrustan en el
bundle del cliente; las demás solo viven en el servidor.

**Qué pasa al reiniciar:** se vuelven a leer.

---

## 7. Cache de Next (`.next/`)

**Dónde:** `apps/web/.next/`.

**Qué guarda:** páginas RSC pre-renderizadas, chunks JS, output de
build incremental.

**Qué pasa al reiniciar:** Next decide qué invalidar; en general se
mantiene el caché incremental. Si algo se siente "atascado", `rm -rf
apps/web/.next` y volver a `pnpm dev`.

`revalidatePath()` y `revalidateTag()` (no usado aún) invalidan
selectivamente.

---

## Resumen de qué sobrevive a un reinicio del dev server

| Capa | Sobrevive a reinicio | Notas |
|---|---|---|
| Postgres (Supabase) | **Sí** | Fuente de verdad |
| Cookies del navegador | **Sí** | Sesión sigue activa |
| Server Components state | N/A | No tienen estado entre requests |
| Client Components state | **No** | HMR remonta |
| Variables de entorno | Se releen | Cambios sí requieren reinicio |
| Cache `.next/` | **Sí** | Borrar manualmente si hay problemas |

---

## Diferencia clave con un bot Python

En un proyecto tipo bot Twilio, el estado de conversación vive en
diccionarios en RAM. Reiniciar el proceso borra todo.

**Aquí no.** El "estado" es Postgres + cookies. Los Server Components son
funciones puras que toman cookies y devuelven HTML. Reiniciar el dev
server es seguro y no pierde datos del usuario.
