# Password Recovery — flujo completo

> **Cómo usar:**
> 1. Árbol limpio (commitea o stashea diff pendiente).
> 2. Lanza CC: `claude --dangerously-skip-permissions`.
> 3. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 4. Al terminar, configura las 2 cosas en Supabase Dashboard (instrucciones al final).

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano neutro, sin voseo. Sigue `CLAUDE.md`.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Confirma que el lote del rediseño v8 está commiteado (último commit debería ser
`docs: reporte final rediseño v8` o el del PROMPT). Si hay diff, evalúa.

## Misión

La app NO tiene flujo de recuperación de contraseña. Hoy si un nutri olvida su
clave, no la puede recuperar. Implementa el flujo completo usando Supabase
Auth nativo + sistema visual KCAELUM v8.

## Estado actual del repo (relevante)

- `app/(auth)/login/` — pantalla de login (server action).
- `app/(auth)/signup/` — pantalla de signup.
- `app/auth/callback/route.ts` — handler PKCE + OTP existente (probablemente
  ya maneja `type=recovery`, verificar).
- `app/auth/confirm-email/page.tsx` — pantalla "revisa tu correo".
- `lib/supabase/server.ts` y `lib/supabase/client.ts` — clientes existentes.

## Etapas

### Etapa 1 — Página `/forgot-password`

Crea `app/(auth)/forgot-password/page.tsx` y `actions.ts` (Server Component +
Server Action).

**UI** (sistema v8 cream):
- Eyebrow mono "Recuperación · KCAELUM".
- H1 Big Shoulders: "Recupera tu contraseña".
- Sub Inter Tight: "Te enviamos un enlace al correo para que crees una nueva."
- Form con 1 campo: email (required, type=email).
- Botón primary "Enviar enlace".
- Link secundario "← Volver a iniciar sesión" abajo.
- En éxito: state visual "Si existe una cuenta con ese correo, te enviamos
  un enlace. Revisa tu bandeja y la carpeta de spam." (NO confirmar que el
  email existe — anti enumeración).

**Server action** (`actions.ts`):
```typescript
"use server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/forgot-password?error=Ingresa+tu+correo");

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  // No revelamos si el email existe o no (security).
  redirect("/forgot-password?sent=1");
}
```

### Etapa 2 — Página `/reset-password`

Crea `app/(auth)/reset-password/page.tsx` y `actions.ts`.

Esta ruta se accede DESPUÉS de que el callback procesó el `type=recovery` y
estableció sesión temporal. Verifica al inicio del Server Component que hay
sesión (`supabase.auth.getUser()`) — si no, redirect a `/forgot-password`.

**UI** (sistema v8):
- Eyebrow mono "Nueva contraseña".
- H1 Big Shoulders: "Crea tu nueva contraseña".
- Sub: "Debe tener al menos 8 caracteres."
- Form con 2 campos:
  - "Nueva contraseña" (type=password, min 8).
  - "Confirma la contraseña" (type=password, min 8).
- Validación client side básica (ambas iguales) — pero ALSO server-side.
- Botón primary "Actualizar contraseña".
- En éxito: redirect a `/dashboard` con mensaje de bienvenida.

**Server action**:
```typescript
"use server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) {
    redirect("/reset-password?error=La+contraseña+debe+tener+al+menos+8+caracteres");
  }
  if (password !== confirm) {
    redirect("/reset-password?error=Las+contraseñas+no+coinciden");
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?error=Sesión+expirada,+pide+otro+enlace");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/dashboard?welcome=password-updated");
}
```

### Etapa 3 — Link "¿Olvidaste tu contraseña?" en login

Edita `app/(auth)/login/page.tsx`. Después del campo de contraseña (o debajo
del botón de submit, lo que sea más natural visualmente), agrega:

```tsx
<Link
  href="/forgot-password"
  className="text-xs text-fg-faint hover:text-accent transition-colors"
>
  ¿Olvidaste tu contraseña?
</Link>
```

Sigue el patrón visual del login actual (alineación, tipografía, color).

### Etapa 4 — Verificar callback handler

Lee `app/auth/callback/route.ts`. Confirma que maneja correctamente el caso
`type=recovery` o el query `next`. El flujo es:

1. Usuario click link en email → Supabase redirige a
   `<APP_URL>/auth/callback?code=...&next=/reset-password`.
2. Callback intercambia el code, establece la sesión temporal, y redirige al
   `next` (en este caso `/reset-password`).

Si el callback ya soporta `next`, no toques nada. Si no, agrégalo:

```typescript
const next = searchParams.get("next") ?? "/dashboard";
// ... después del exchangeCodeForSession exitoso:
return NextResponse.redirect(`${origin}${next}`);
```

### Etapa 5 — Manejo de errores en pantallas de error

Asegura que `forgot-password?error=...` y `?sent=1` y
`reset-password?error=...` se renderizan visualmente con el patrón del v8:
mensaje pill discreto arriba del form, color accent suave para éxito y
warning suave para error.

### Etapa 6 — Test manual mental + escribir docs

Documenta el flujo en `docs/auth-recovery.md` con:
- Diagrama del flujo (texto, no ASCII art elaborado).
- 2 cosas que el dueño del proyecto debe configurar en Supabase Dashboard
  (ver más abajo, copia esa lista).
- Caveats: rate limit del SMTP free de Supabase (algunos resets/hora).

Commit único: `feat(auth): password recovery completo (forgot + reset)`.

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Debe pasar todo verde.

## Lo que NO hagas

- No crees una tabla nueva. Supabase Auth maneja todo nativamente.
- No expongas si un email existe o no en `/forgot-password` (siempre el mismo
  mensaje "Si existe…").
- No uses NEXT_PUBLIC_ en nada relacionado con auth.
- No toques el callback existente más allá de soportar `next`.

=== FIN ===

---

## 📋 Después de que Claude Code termine — configuración en Supabase

Bruno: ve a tu proyecto de Supabase Dashboard y haz estas dos cosas:

### 1. Agregar redirect URL

**Authentication → URL Configuration → Redirect URLs**

Agrega (si no están):
- `https://nutricion.kcaelum.com/auth/callback`
- `https://nutricion.kcaelum.com/reset-password`
- `http://localhost:3000/auth/callback` (dev)
- `http://localhost:3000/reset-password` (dev)

### 2. (Opcional) Customizar email template

**Authentication → Email Templates → Reset Password**

Reemplaza el contenido por algo con tu marca KCAELUM:

```html
<h2>Recupera tu contraseña</h2>
<p>Hola,</p>
<p>Recibimos una solicitud para restablecer tu contraseña en KCAELUM Nutrición.</p>
<p>Haz click en el botón para crear una nueva contraseña. El enlace expira en 1 hora.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 24px;background:#1F4E3D;color:#F5EFE4;text-decoration:none;border-radius:8px;font-family:sans-serif;font-weight:600">Restablecer contraseña</a></p>
<p>Si no fuiste tú, ignora este correo — tu contraseña actual sigue siendo válida.</p>
<p style="color:#9A8F76;font-size:12px;margin-top:24px">KCAELUM · nutricion.kcaelum.com</p>
```

Importante: el botón usa `{{ .ConfirmationURL }}` — esa variable la inyecta Supabase con el link real (incluye el code y el redirect to `/reset-password`).

### 3. Smoke test end-to-end

1. Va a `nutricion.kcaelum.com/login`.
2. Click "¿Olvidaste tu contraseña?".
3. Ingresa tu email real.
4. Mira en tu bandeja (puede tardar 1-2 min). Si no llega, revisa spam.
5. Click el botón del email.
6. Te lleva a `/reset-password` con sesión temporal.
7. Pon nueva contraseña, confirma.
8. Te lleva al dashboard.

## ⚠️ Caveats producción

- **SMTP free de Supabase** tiene rate limit bajo (3-4 emails/hora por IP). Para producción, configura SMTP propio (Resend / SendGrid / Postmark) en Project Settings → Auth → SMTP Settings.
- **Link expira en 1 hora** por default. Configurable en Auth Settings.
- Si el usuario nunca confirmó su email original, el reset puede no funcionar — primero tiene que confirmar.
