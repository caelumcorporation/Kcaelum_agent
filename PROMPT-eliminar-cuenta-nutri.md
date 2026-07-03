# Eliminar cuenta del nutricionista (modo autónomo turbo)

> **Cómo usar:**
> 1. Verifica árbol limpio + último push hecho.
> 2. Cierra cualquier CC activa (Ctrl+C × 2).
> 3. Re-lanza: `claude --dangerously-skip-permissions`.
> 4. Pega el contenido entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: ~30-45 min autónomo, 1 commit final.
>
> **Post-CC:**
> - Aplicar migración `0044_professional_account_deletion.sql` en Supabase.
> - Verificar variables Resend ya configuradas (de Lote 4).
> - Agregar entry al cron de Vercel (instrucciones al final).

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano neutro, sin voseo. Sigue `CLAUDE.md` y los patrones del sistema visual v8 (mira `docs/MASTER-DOCUMENT.md` si necesitas refresh).

## Misión

Implementar **eliminación de cuenta del nutricionista** con flujo profesional:
- Soft delete inmediato (queda en estado "scheduled_for_deletion").
- Grace period de 30 días con email cancelable.
- Hard delete vía cron al cumplir los 30 días.
- Export forzado de datos antes de proceder (compliance: Ley 29733 Perú + requisitos App Store/Google Play 2022).

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Confirma que el último commit es el del Lote 4 (`4c74166` o posterior). Árbol limpio.

## Reglas inquebrantables

- Cero credenciales en código.
- TypeScript estricto.
- Server Components por defecto.
- RLS en migraciones nuevas.
- Migraciones aditivas e idempotentes.
- Castellano neutro sin voseo en TODA la UI.
- **NO uses `supabase.auth.admin.deleteUser` desde el cliente** — solo desde el cron server-side con SERVICE_ROLE_KEY.

## Etapa 1 — Migración 0044

Crear `supabase/migrations/0044_professional_account_deletion.sql`:

```sql
-- =============================================================
-- 0044_professional_account_deletion
-- Soft-delete con grace period de 30 días para cuentas del nutri.
-- =============================================================

alter table public.professionals
  add column if not exists scheduled_deletion_at timestamptz,
  add column if not exists deletion_requested_at timestamptz,
  add column if not exists deletion_cancel_token text;

create index if not exists professionals_scheduled_deletion_idx
  on public.professionals (scheduled_deletion_at)
  where scheduled_deletion_at is not null;

-- RPC SECURITY DEFINER que el cron usa para hard delete.
-- Borra el row de professionals; las FK con on delete cascade
-- limpian patients, meal_plans, consultations, payments, etc.
-- También borra el auth.users correspondiente.
create or replace function public.execute_pending_account_deletions()
returns table(deleted_count int, deleted_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
  v_user_id uuid;
begin
  for v_user_id in
    select id from public.professionals
    where scheduled_deletion_at is not null
      and scheduled_deletion_at <= now()
  loop
    -- Audit log antes de borrar
    insert into public.audit_log (professional_id, action, entity_type, entity_id, metadata, created_at)
    values (v_user_id, 'hard_delete_executed', 'professional', v_user_id,
            jsonb_build_object('reason', 'scheduled_deletion'), now());

    -- Borrar el auth.users — el cascade limpia professionals + todo lo asociado
    delete from auth.users where id = v_user_id;
    v_count := v_count + 1;
  end loop;

  return query select v_count, now();
end;
$$;

revoke all on function public.execute_pending_account_deletions() from public, anon, authenticated;
-- Solo service_role puede ejecutar (el cron lo invoca con SUPABASE_SECRET_KEY).
```

## Etapa 2 — Server actions

Crear `apps/web/app/(dashboard)/dashboard/settings/security/deletion-actions.ts`:

```typescript
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";

import { createClient } from "@/lib/supabase/server";
import { sendAccountDeletionEmail } from "@/lib/email/resend";

const GRACE_DAYS = 30;

export async function requestAccountDeletion(formData: FormData) {
  const confirmEmail = String(formData.get("confirm_email") ?? "").trim().toLowerCase();
  const currentPassword = String(formData.get("current_password") ?? "");

  if (!confirmEmail || !currentPassword) {
    redirect("/dashboard/settings/security?error=Faltan+datos");
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Verificar que el email matchea
  if (user.email?.toLowerCase() !== confirmEmail) {
    redirect("/dashboard/settings/security?error=Email+no+coincide");
  }

  // Verificar contraseña actual (reauth)
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email!,
    password: currentPassword,
  });
  if (reauthError) {
    redirect("/dashboard/settings/security?error=Contrase%C3%B1a+incorrecta");
  }

  // Generar token cancelable + schedule
  const cancelToken = randomBytes(32).toString("hex");
  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + GRACE_DAYS);

  const { error: updateError } = await supabase
    .from("professionals")
    .update({
      scheduled_deletion_at: scheduledAt.toISOString(),
      deletion_requested_at: new Date().toISOString(),
      deletion_cancel_token: cancelToken,
    })
    .eq("id", user.id);

  if (updateError) {
    redirect("/dashboard/settings/security?error=No+pudimos+procesar");
  }

  // Audit log
  await supabase.from("audit_log").insert({
    professional_id: user.id,
    action: "deletion_requested",
    entity_type: "professional",
    entity_id: user.id,
    metadata: { scheduled_at: scheduledAt.toISOString() },
  });

  // Email con link cancelable
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const cancelUrl = `${siteUrl}/account/cancel-deletion?token=${cancelToken}`;
  await sendAccountDeletionEmail(user.email!, {
    scheduledAt: scheduledAt.toISOString(),
    cancelUrl,
  });

  // Cerrar sesión y mandar a página informativa
  await supabase.auth.signOut();
  redirect("/account/deletion-scheduled");
}

export async function cancelAccountDeletion(token: string) {
  if (!token) {
    return { ok: false as const, message: "Token inválido." };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("professionals")
    .update({
      scheduled_deletion_at: null,
      deletion_cancel_token: null,
      deletion_requested_at: null,
    })
    .eq("deletion_cancel_token", token)
    .not("scheduled_deletion_at", "is", null)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false as const, message: "Token inválido o expirado." };
  }

  await supabase.from("audit_log").insert({
    professional_id: data.id,
    action: "deletion_cancelled",
    entity_type: "professional",
    entity_id: data.id,
    metadata: {},
  });

  return { ok: true as const };
}
```

## Etapa 3 — UI en Settings → Seguridad

Editar `apps/web/app/(dashboard)/dashboard/settings/security/page.tsx`.

Al final de la página, agregar sección "Zona peligrosa" claramente separada del resto (border rojo sutil, no excesivo).

```tsx
<section className="mt-12 border border-red-300/40 rounded-xl p-6 bg-red-50/30">
  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-red-700 mb-3">
    Zona peligrosa
  </div>
  <h2 className="font-display text-2xl font-bold">Eliminar mi cuenta</h2>
  <p className="text-sm text-fg-muted mt-2 leading-relaxed">
    Eliminar tu cuenta es permanente. Tienes 30 días para cancelar después de
    iniciar el proceso. Te recomendamos descargar tus datos antes.
  </p>
  <div className="mt-6 flex gap-3">
    <Link
      href="/dashboard/settings/security/export-account"
      className="btn-secondary"
    >
      Descargar todos mis datos
    </Link>
    <button
      onClick={() => setShowDeleteModal(true)}
      className="btn-danger"
    >
      Eliminar mi cuenta
    </button>
  </div>
</section>
```

Modal de confirmación (componente client en `components/dashboard/delete-account-modal.tsx`):

- Eyebrow mono uppercase rojo "ELIMINAR CUENTA".
- Título grande Big Shoulders "¿Estás seguro?".
- Estadísticas del nutri (lee dinámicamente):
  - "X pacientes activos"
  - "Y planes creados"
  - "Z consultas registradas"
  - "S/ W facturado total"
- Texto: "Todo esto se eliminará permanentemente el [fecha +30d]. Después de esa fecha, NO se puede recuperar."
- 2 inputs:
  - "Escribe tu email para confirmar" (debe matchear `user.email`)
  - "Tu contraseña actual"
- Botón secundario "Cancelar".
- Botón rojo "Sí, programar eliminación".

Estilos:
- `btn-danger`: `bg-red-600 text-white hover:bg-red-700 px-4 py-2 rounded-lg font-medium text-sm`.
- El modal centra el aviso, NO usa el accent verde (esto es destructivo).

## Etapa 4 — Páginas públicas

### `apps/web/app/account/deletion-scheduled/page.tsx`

Página informativa post-request (sin auth):
- Header sin sidebar (layout minimal de auth).
- Eyebrow mono "ELIMINACIÓN PROGRAMADA".
- Big Shoulders: "Tu cuenta se eliminará pronto".
- Cuerpo: "Recibirás un email con un enlace para cancelar la eliminación. Tienes 30 días para cambiar de opinión. Después de esa fecha, todo se elimina permanentemente."
- Sin CTAs activas, solo "Volver al inicio".

### `apps/web/app/account/cancel-deletion/page.tsx`

Página pública (sin auth) que recibe `?token=XXX`:
- Server Component que llama `cancelAccountDeletion(token)`.
- Si OK: mensaje verde "Eliminación cancelada. Tu cuenta vuelve a estar activa." + CTA "Iniciar sesión".
- Si falla: mensaje "Token inválido o ya cancelado. Si necesitas ayuda, contáctanos."

## Etapa 5 — Email template Resend

Editar `apps/web/lib/email/resend.ts` (o crear módulo nuevo si está organizado en templates):

```typescript
export async function sendAccountDeletionEmail(
  to: string,
  data: { scheduledAt: string; cancelUrl: string },
) {
  if (!resendClient) {
    console.warn("[email] Resend no configurado, saltando envío");
    return;
  }
  const fmt = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  await resendClient.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to,
    subject: "Tu cuenta KCAELUM se eliminará en 30 días",
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#F5EFE4;color:#1A1714">
        <div style="font-family:monospace;font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#5C503F;margin-bottom:12px">ELIMINACIÓN PROGRAMADA</div>
        <h1 style="font-size:32px;margin:0 0 16px;letter-spacing:-0.02em">Tu cuenta se eliminará el ${fmt.format(new Date(data.scheduledAt))}</h1>
        <p style="font-size:15px;line-height:1.6;color:#5C503F">Recibimos tu solicitud de eliminar tu cuenta de KCAELUM Nutrición. Tienes 30 días para cancelar si fue un error.</p>
        <p style="margin:32px 0">
          <a href="${data.cancelUrl}" style="display:inline-block;padding:14px 28px;background:#1F4E3D;color:#F5EFE4;text-decoration:none;border-radius:8px;font-weight:600">Cancelar eliminación</a>
        </p>
        <p style="font-size:13px;color:#9A8F76;line-height:1.6">Después del ${fmt.format(new Date(data.scheduledAt))}, todos tus pacientes, planes, mediciones y datos se eliminarán permanentemente. Esta acción no se puede deshacer después de esa fecha.</p>
        <hr style="border:none;border-top:1px solid #E5DECE;margin:32px 0">
        <p style="font-size:11px;color:#9A8F76;font-family:monospace">KCAELUM · nutricion.kcaelum.com</p>
      </div>
    `,
  });
}
```

## Etapa 6 — Cron de hard delete

Crear `apps/web/app/api/cron/process-deletions/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("execute_pending_account_deletions");

  if (error) {
    console.error("[cron/process-deletions] error:", error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    deleted_count: data?.[0]?.deleted_count ?? 0,
    timestamp: data?.[0]?.deleted_at ?? new Date().toISOString(),
  });
}
```

Y actualizar `vercel.json` agregando el cron:

```json
{
  "crons": [
    { "path": "/api/cron/daily-reminders", "schedule": "0 12 * * *" },
    { "path": "/api/cron/process-deletions", "schedule": "0 3 * * *" }
  ]
}
```

(Si `vercel.json` no existe aún, créalo.)

## Etapa 7 — Login también muestra el banner si está pending deletion

Editar el login: si el usuario tiene `scheduled_deletion_at` seteado y logea, mostrar banner amarillo:

> "Tu cuenta está programada para eliminación el [fecha]. ¿Quieres cancelar? [Restaurar mi cuenta]"

Botón "Restaurar mi cuenta" llama una server action que usa el `deletion_cancel_token` automáticamente sin requerir el token del email.

## Etapa 8 — Tests (si hay test runner activo)

Si `pnpm --filter web test` corre tests existentes, agregar uno simple para `cancelAccountDeletion` con un token mock que verifique que devuelve `{ok: true}`. NO agregues si rompe el suite.

## Etapa 9 — Documentación

Actualizar `docs/setup-cron.md` con la nueva entrada de cron.

Crear `docs/account-deletion.md` documentando:
- Flujo completo del usuario.
- Cómo cancelar.
- Qué pasa con los datos.
- Disclaimer legal.

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde. **Un commit final**: `feat(account): eliminación de cuenta con 30d grace period + cancelación`.

## Reporte final

Al terminar, anota en el commit message:
- Migración a aplicar: `0044_professional_account_deletion.sql`
- Cron a registrar en Vercel: `/api/cron/process-deletions` (diario 3am)
- ENV vars requeridas: `CRON_SECRET`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL` (todas ya existen del Lote 4).

=== FIN ===

---

## 📋 Después del CC: setup en Supabase + Vercel

1. **Aplicar migración 0044**:
   - Supabase Dashboard → SQL Editor → pega el contenido de `supabase/migrations/0044_professional_account_deletion.sql` → Run.

2. **Verificar cron en Vercel**:
   - Vercel Dashboard → Settings → Crons → debería aparecer `/api/cron/process-deletions` automáticamente al deployarse el `vercel.json`.

3. **Test manual end-to-end**:
   - Crea una cuenta de prueba (`bruno+test-delete@kcaelum.com`).
   - Solicita eliminación.
   - Verifica que llega el email.
   - Click cancelar → cuenta vuelve.
   - Repite y deja vencer (cambiá manualmente `scheduled_deletion_at = now() - interval '1 day'` en SQL para forzar).
   - Llama el cron manualmente: `curl -H "Authorization: Bearer $CRON_SECRET" https://nutricion.kcaelum.com/api/cron/process-deletions`.
   - Verifica que la cuenta fue borrada (no aparece en `auth.users`).
