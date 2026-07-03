# Troubleshooting

Errores frecuentes y cómo resolverlos. Si encuentras uno nuevo, agrégalo.

---

## Cómo ver logs

- **Frontend / runtime del navegador:** abrir DevTools con `F12` → pestaña
  "Console". Los errores de hidratación, las fallas de RLS y los
  redirects fallidos suelen salir aquí.
- **Server Components, Server Actions, middleware, rutas `/api/*`:** la
  terminal donde corre `pnpm dev`. Cualquier `console.error` o excepción
  no manejada se imprime ahí, con stack trace que apunta al archivo de
  origen.
- **Postgres (RLS, triggers, RPCs):** Supabase → `Database → Logs` (filtrar
  por `Postgres logs`). Errores de policy aparecen como
  `permission denied for table ...`.
- **Auth (login, signup, callback):** Supabase → `Authentication → Logs`.

Regla: cuando una página "no carga", primero mirar la terminal y luego la
consola del navegador. El 80% de las veces ya hay un mensaje claro.

---

## `?error=access_denied&error_code=missing_code` al volver del email

Síntoma: al hacer click en el link de confirmación del correo, Supabase
redirige a `/login?error=access_denied&error_code=missing_code`.

Causa: las URLs no están autorizadas en Supabase.

Fix:

1. Supabase → `Authentication → URL Configuration`.
2. **Site URL:** `http://localhost:3000` (o tu dominio).
3. **Redirect URLs:** agregar dos líneas:
   - `http://localhost:3000`
   - `http://localhost:3000/auth/callback`
4. Guardar y volver a probar.

No es un bug de código.

---

## `email rate exceeded` al hacer signup

Síntoma: el endpoint de signup devuelve `email rate exceeded` o similar.

Causa: el SMTP gratuito de Supabase tiene un límite muy bajo por hora; al
probar varios signups seguidos se bloquea.

Fix en dev:

1. Supabase → `Authentication → Sign In / Providers → Email`.
2. Apagar "Confirm email" → Save.
3. Volver a probar: el signup ahora crea la sesión inmediatamente, sin
   correo.

Para producción, configurar un SMTP propio en `Authentication → SMTP
Settings`. Resend está reservado en `.env.example` como
`RESEND_API_KEY`.

---

## Typecheck rompe con conflictos de `@types/react` 18 vs 19

Síntoma: `pnpm typecheck` falla en `apps/web` con errores tipo
`Type 'ReactNode' is not assignable...` o referencias a `@types/react@18`.

Causa: Expo SDK 52 (en `apps/mobile`) jala `@types/react@18`, pero Next 15
necesita `@types/react@19`. Sin override, pnpm hoistea v18 y Next no
compila.

Fix: ya está aplicado en el `package.json` raíz:

```json
"pnpm": {
  "overrides": {
    "@types/react": "19.2.15",
    "@types/react-dom": "19.2.3"
  }
}
```

Si volviera a aparecer, verificar que el override sigue en su sitio y
correr `pnpm install` para regenerar el lockfile.

**No quitar este override.**

---

## "Se cuelga al ir a `/dashboard/patients`" (bug histórico)

Síntoma: el sidebar llevaba a pacientes y la app se congelaba.

Causa probable (en su momento): la ruta no existía y `typedRoutes` estaba
en `false`, así que el `<Link>` apuntaba a un 404 silencioso. O el
middleware hacía un loop de redirección.

Estado: probablemente resuelto por construcción. Las rutas
`/dashboard/patients`, `/dashboard/patients/new`,
`/dashboard/patients/[id]` (con sus sub-rutas) existen todas en el repo.
`typedRoutes: true` está activo en `next.config.ts`.

Si vuelve a aparecer:

1. Abrir DevTools → Network → revisar si hay redirects en bucle (la URL
   cambia repetidamente).
2. Si los hay, casi seguro es `middleware.ts`: revisar
   `PROTECTED_PREFIXES` y `AUTH_ONLY_PREFIXES` en
   `apps/web/lib/supabase/middleware.ts`.
3. En la terminal de `pnpm dev`, mirar si hay errores RLS o de RPC.

---

## Variables de entorno faltantes

Síntoma: la página de `/dashboard` rompe con un error opaco al consultar
Supabase, o el bundle del cliente lanza algo como
`Cannot read properties of undefined (reading 'auth')`.

Causa: faltan `NEXT_PUBLIC_SUPABASE_URL` o
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `apps/web/.env.local`. El código
usa `!` (non-null assertion) y peta en runtime.

Fix:

1. Copiar `.env.example` → `apps/web/.env.local`.
2. Rellenar al menos las dos variables de Supabase con los valores del
   proyecto.
3. **Reiniciar `pnpm dev`**: las env vars se cargan al boot, no en
   hot-reload.

Para diagnosticar: agregar temporalmente
`console.log(process.env.NEXT_PUBLIC_SUPABASE_URL)` en
`apps/web/lib/supabase/server.ts` y mirar la terminal.

---

## "No encontramos tu perfil en `professionals`"

Síntoma: el dashboard muestra un banner rojo "No encontramos tu perfil en
la tabla `professionals`. Ejecuta la migración 0002..."

Causa: tu usuario en `auth.users` existe (signup OK) pero no se creó la
fila espejo en `professionals`. Pasa cuando creaste el usuario antes de
aplicar la migración `0002_professionals_trigger.sql`.

Fix:

1. Aplicar `supabase/migrations/0002_professionals_trigger.sql` en el SQL
   Editor.
2. La migración ya incluye un **backfill** que crea las filas faltantes
   para users pre-existentes.
3. Recargar `/dashboard` — el banner debería desaparecer.

---

## `/n/<slug>` devuelve 404

Síntoma: la página pública del profesional no se encuentra.

Causas posibles:

1. **El profesional no tiene `public_slug`.** Fix: ir a `/dashboard/settings`
   y rellenar el campo "Slug público". Se normaliza a kebab-case sin
   diacríticos.
2. **La migración `0004_public_professional_view.sql` no se aplicó.** La RPC
   `find_professional_by_slug` no existe → fallo silencioso → 404. Aplicarla.
3. **El slug coincide con otro profesional** (constraint `unique` en BD).
   Si el guardado falló sin que lo notaras, el slug quedó vacío.

---

## "El horario seleccionado no está disponible" al reservar en `/n/<slug>`

Síntoma: al confirmar una reserva pública aparece este mensaje.

Causas posibles:

1. **El profesional no tiene disponibilidad configurada** para ese día de
   la semana. Fix: ir a `/dashboard/settings`, activar el día y guardar.
2. **El slot quedó fuera del rango horario.** Las RPCs validan que
   `slot_at + duration <= end_time` en `professional_availability`.
3. **Otra reserva pisó el slot** (race condition en booking público). Si
   pasa con frecuencia, considerar añadir un `UNIQUE INDEX
   (professional_id, scheduled_at)` parcial sobre `status IN
   ('scheduled','confirmed')`.

---

## El PDF del plan tarda mucho o devuelve 500

Síntoma: `/api/plans/<id>/pdf` queda colgado o devuelve error.

Causa probable: `@react-pdf/renderer` no está como external en el bundle
de servidor.

Fix: verificar que `apps/web/next.config.ts` contiene:

```ts
serverExternalPackages: ["@react-pdf/renderer"],
```

Si está bien y aun así rompe, revisar la terminal — un plan sin `meals`
o con datos corruptos puede hacer fallar el render.

---

## "Modo plantilla local" cuando esperabas un plan generado por IA

Síntoma: al generar un plan, la UI muestra un banner amarillo "Modo
plantilla local" y el plan resultante se llama "Plan inicial — N kcal".

Causa: `ANTHROPIC_API_KEY` no está definida.

Fix:

1. Obtener una API key en https://console.anthropic.com.
2. Agregar `ANTHROPIC_API_KEY=sk-ant-...` a `apps/web/.env.local`.
3. **Reiniciar `pnpm dev`.**
4. Volver a generar el plan; el banner debería desaparecer.

No es un bug — es el fallback intencional para no bloquear el desarrollo
sin la key.

---

## Migración falla con "function/table already exists"

Síntoma: al re-aplicar una migración, errores tipo `relation
"professional_availability" already exists` o similar.

Causa: las migraciones de schema (`0001`, `0006`) no son idempotentes — se
diseñaron para aplicarse una sola vez. Las seeds (`0003`, `0005`) sí lo
son (vía índice único parcial). La RPC de `0004` y `0006` sí (vía `drop
function if exists`).

Fix:

- **Para schema (0001, 0006):** si ya está aplicada y queres re-correr, hay
  que hacer DROP manual primero, o aplicar solo los `CREATE` que falten.
- **Para seeds (0003, 0005):** se pueden re-correr sin problema; las filas
  duplicadas se ignoran.
- **Mejor práctica:** crear una migración nueva (`0007_...`) para cambios
  incrementales en vez de re-correr una existente.

---

## El móvil no encuentra los paquetes del monorepo

Síntoma: al levantar Expo, errores tipo `Unable to resolve module
@plataforma-nutri/types`.

Causa: Metro por default no busca fuera de `apps/mobile/`. El
`metro.config.js` ya configura `watchFolders` al workspace root y
`nodeModulesPaths` a ambos niveles.

Fix:

1. Verificar que `apps/mobile/metro.config.js` no se editó.
2. Borrar `node_modules` raíz y `apps/mobile/node_modules`, correr
   `pnpm install` de nuevo.
3. Si persiste, `npx expo start -c` para limpiar caché de Metro.
