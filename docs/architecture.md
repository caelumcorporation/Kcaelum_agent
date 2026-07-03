# Arquitectura

Cómo encaja todo. Lee `CLAUDE.md` primero para tener el mapa de archivos; este
documento explica el flujo de un request y el modelo de datos.

---

## 1. Flujo de un request en Next.js

Una visita a `/dashboard/patients/abc-123` pasa por estos pasos:

```
1. Navegador → GET /dashboard/patients/abc-123 con cookies de sesión
2. Next.js dispara middleware.ts (apps/web/middleware.ts)
3. middleware → updateSession() de lib/supabase/middleware.ts
   - crea un cliente Supabase server-side con las cookies del request
   - llama supabase.auth.getUser() (esto refresca las cookies si están por
     vencer; SIN este await no se renuevan)
   - si la ruta está en PROTECTED_PREFIXES y no hay user → redirect a /login
   - si la ruta está en AUTH_ONLY_PREFIXES y sí hay user → redirect a /dashboard
   - en otro caso, deja pasar la respuesta con las cookies actualizadas
4. Next.js resuelve la ruta: app/(dashboard)/layout.tsx envolviendo
   app/(dashboard)/dashboard/patients/[id]/page.tsx
5. El layout (dashboard) vuelve a llamar supabase.auth.getUser() y, si no hay
   user, hace redirect("/login") — capa de defensa por si el middleware fue
   bypaseado por matcher.
6. El layout también consulta SELECT en professionals para mostrar nombre y
   plan en el header.
7. El page Server Component instancia su propio cliente con
   createClient(cookieStore) y hace:
     SELECT * FROM patients WHERE id = $1
   RLS filtra: solo devuelve fila si patients.professional_id = auth.uid().
8. Si data es null → notFound() (renderiza app/not-found.tsx)
9. Se hace render del JSX a HTML streaming y se devuelve al navegador.
```

Punto clave: **no hay un servidor Node mantenido entre requests** que cachee
sesiones. Cada request reconstruye el cliente Supabase a partir de las
cookies. El estado vive en Postgres y en las cookies, nunca en RAM.

---

## 2. Flujo de signup paso a paso

```
1. Usuario llena form en /signup y hace submit
2. El form action ejecuta apps/web/app/(auth)/signup/actions.ts → signUp()
3. signUp valida:
   - email y password no vacíos → si no, redirect ?error=...
   - password.length >= 8
4. signUp lee headers().origin para construir emailRedirectTo
5. Llama supabase.auth.signUp({
     email, password,
     options: {
       emailRedirectTo: `${origin}/auth/callback`,
       data: { full_name }
     }
   })
6. Supabase Auth crea fila en auth.users con raw_user_meta_data.full_name
7. Trigger handle_new_user (migración 0002) corre con SECURITY DEFINER:
     INSERT INTO public.professionals (id, full_name)
     VALUES (NEW.id, coalesce(metadata.full_name, split_part(email, '@', 1)))
     ON CONFLICT (id) DO NOTHING
   El SECURITY DEFINER es necesario porque la RLS de professionals_insert_own
   exige auth.uid() = id, y en este momento no hay sesión todavía.
8. Si "Confirm email" está activo → Supabase envía correo de confirmación al
   user. signUp redirige a /auth/confirm-email?email=...
9. Si "Confirm email" está apagado → la sesión se crea inmediatamente; el
   user vuelve a /dashboard al siguiente click.
```

---

## 3. Flujo de login + auth callback

```
1. /login submit → signIn() (app/(auth)/login/actions.ts)
2. supabase.auth.signInWithPassword({ email, password })
   - en éxito, Supabase setea las cookies de sesión sobre la respuesta
3. redirect("/dashboard")
4. El navegador navega a /dashboard llevando las cookies recién puestas

Para el callback (link de email):
1. Usuario hace click en el link del correo de confirmación
2. Supabase redirige a $origin/auth/callback con uno de:
   a) ?code=xxx                     (flujo PKCE — el más común)
   b) ?token_hash=xxx&type=email    (flujo OTP — nueva email template)
3. apps/web/app/auth/callback/route.ts (GET handler) decide cuál es:
   - Si hay ?code → supabase.auth.exchangeCodeForSession(code)
     pone cookies; redirige a ?next (default /dashboard)
   - Si hay ?token_hash + ?type → supabase.auth.verifyOtp({ type, token_hash })
   - Si no hay ninguno pero hay user en las cookies (Supabase ya verificó
     server-side con su propio ConfirmationURL) → redirige al next
   - Si nada de eso → redirige a /login?error=No pudimos confirmar tu correo.
```

---

## 4. Modelo de datos a alto nivel

El esquema tiene **20 tablas** + 1 view + 3 RPCs públicas. Las relaciones
principales:

```
auth.users (Supabase)
   │ 1-1
   ▼
professionals  ◄─── public_slug ◄─── /n/[slug] (view + RPC)
   │ 1-N
   ▼
patients ─────┬─────► patient_tags
   │ 1-N       1-N
   ├──► measurements
   ├──► meal_plans ──► meals ──► meal_items ──► foods
   │                                              ▲
   │                                              │ N-1 (catálogo público
   │                                              │       o propio)
   ├──► appointments ◄── professional_availability (0..N por profesional)
   ├──► package_purchases ──► packages
   ├──► agent_conversations ──► agent_messages
   │                       └─► agent_actions
   ├──► whatsapp_messages
   └──► meal_logs

subscriptions ◄── 1-N ── professionals
plan_templates ◄── 1-N ── professionals
foods ◄── 0..N ── professionals (NULL = catálogo público)
household_measures ◄── 1-N ── foods
```

### Tablas por dominio

- **Identidad y suscripción:** `professionals`, `subscriptions`,
  `professional_availability`.
- **Pacientes y clínica:** `patients`, `patient_tags`, `measurements`.
- **Catálogo y planes:** `foods`, `household_measures`, `meal_plans`,
  `meals`, `meal_items`, `plan_templates`.
- **Operación:** `appointments`, `packages`, `package_purchases`.
- **IA y comunicación:** `agent_conversations`, `agent_messages`,
  `agent_actions`, `whatsapp_messages`, `meal_logs`.

### View y RPCs públicas

- `professional_public_profiles` (view, en `0004`) — filtra columnas seguras
  de `professionals`; `security_invoker = on`.
- `find_professional_by_slug(slug)` — `SECURITY DEFINER`, devuelve perfil
  público sin auth.
- `find_available_slots(p_slug, p_days_ahead)` — `SECURITY DEFINER`, calcula
  slots libres en zona `America/Lima` a partir de
  `professional_availability` menos las `appointments` en `('scheduled',
  'confirmed')` con `scheduled_at` igual al slot.
- `book_appointment_by_slug(p_slug, p_scheduled_at, p_guest_name,
  p_guest_email, p_guest_phone, p_notes)` — `SECURITY DEFINER`, valida nombre
  ≥ 2 chars, email con regex, slot dentro de disponibilidad, slot libre.
  Inserta `appointment` con `status='scheduled'`, `type='first_visit'`,
  `modality='in_person'`. `patient_id` queda `NULL` (es un "guest" hasta que
  el profesional lo convierte).

### Triggers

- `handle_new_user` (en `0002`) — crea fila en `professionals` cuando se
  inserta un user en `auth.users`. `SECURITY DEFINER` para bypassear la RLS
  durante el bootstrap.
- `set_updated_at` — actualiza `updated_at` en 6 tablas.
- `update_patient_last_activity` — refresca `patients.last_activity_at`
  cuando se insertan mediciones, citas o registros de comidas.

---

## 5. Decisiones de diseño

### Por qué SSR con `@supabase/ssr`

- **El middleware refresca cookies en cada request.** Sin esto, las sesiones
  expiran en pleno uso. La librería oficial `@supabase/ssr` resuelve el
  patrón cookies con el helper `createServerClient` que recibe `getAll` /
  `setAll`.
- **Server Components leen datos directamente.** Cero llamadas API
  intermedias; el código de Postgres → HTML es de unas 20 líneas. La RLS hace
  la autorización; el frontend no necesita repetirla.
- **Server Actions sustituyen al backend.** Mutaciones son funciones
  TypeScript con `"use server"`, no hay rutas REST que mantener.

### Por qué RLS

- **El frontend no decide qué datos puede ver el usuario.** Postgres lo
  decide a nivel de cada SELECT, usando `auth.uid()`. Si el código olvida un
  filtro `.eq("professional_id", user.id)`, la query devuelve solo lo del
  usuario igual.
- **Las RPCs `SECURITY DEFINER` son la excepción explícita.** Solo se usan
  cuando la página pública necesita acceder a datos sin auth, y cada RPC
  filtra lo mínimo necesario (`public_slug`, slot, etc.).
- **Riesgo:** si se olvida `enable row level security` en una tabla nueva,
  todo es visible. Convención: cada migración nueva DEBE incluir
  `alter table ... enable row level security` + al menos una policy.

### Por qué monorepo pnpm

- **Tipos compartidos entre web, móvil y agentes.** `PatientContext`,
  `FoodContext`, `PlanDraft` viven en `@plataforma-nutri/types` y se usan en
  los tres lugares sin duplicar.
- **Los agentes son librería, no servicio.** `planGenerator.generatePlan()`
  se importa directo desde la web (corre dentro del Server Action). Si más
  adelante se necesita aislarlo, se mueve a Edge Function sin reescribir.
- **El cliente del Daily Coach también es paquete**, así app web y app
  móvil pueden invocarlo con los mismos tipos.

### Por qué Next.js 15 App Router (y no Pages Router)

- **Server Components nativos.** El patrón de "consultar Postgres y
  renderizar" en una sola función es la razón de ser del App Router.
- **`typedRoutes: true` activado** en `next.config.ts` — los `Link href` se
  validan en compile time contra las rutas del filesystem. Esto detecta
  errores como el del bug histórico "se cuelga al ir a pacientes" antes de
  llegar a runtime.

### Por qué `serverExternalPackages: ["@react-pdf/renderer"]`

`@react-pdf/renderer` carga binarios y no se bundlea correctamente. Hay que
declararlo como externo de servidor para que Next no intente meterlo en el
chunk del servidor.
