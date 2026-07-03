# Lote 4 — Cerrar nutri al 100% (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que las 5 env vars (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`) están seteadas en `apps/web/.env.local` Y en Vercel.
> 2. Árbol limpio (commit/stash diff pendiente).
> 3. Cierra cualquier sesión activa de CC (Ctrl+C × 2).
> 4. Re-lanza con bypass: `claude --dangerously-skip-permissions`.
> 5. Pega todo lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 6. **Déjalo correr ~10 horas**. Solo para en operaciones destructivas o decisiones de producto.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano neutro, sin voseo. Sigue `CLAUDE.md` y los mockups en `docs/reference/`.

## ANTES DE CUALQUIER COSA — verifica estado

```
git log --oneline -10
git status -s
ls supabase/migrations/ | tail -10
```

Confirma que el lote rediseño v8 está commiteado (último commit del rediseño: `94f7a92 docs: reporte final rediseño v8`). Si hay diff, evalúa.

Confirma que las migraciones 0028-0033 están en `supabase/migrations/`. Si faltan, **detente** y reportar.

## Misión del Lote 4

Cerrar el lado del nutricionista al 100% para que la app sea **usable en producción real** sin sentir que falta algo crítico. 8 bloques (A-H), 30 etapas, 1 commit por etapa.

**Cero diseño nuevo** — el sistema visual v8 ya está locked. Solo aplicar lo existente a las pantallas nuevas que se creen.

## Reglas inquebrantables

1. Castellano neutro, sin voseo.
2. TypeScript estricto, cero `any`.
3. Server Components por defecto.
4. **RLS siempre** en tablas nuevas con policy por `professional_id`.
5. Migraciones idempotentes (`if not exists`, `drop function if exists`).
6. Reuso de componentes existentes — NO reinventes.
7. **Detente y pregunta antes de**: DROP/DELETE/RESET --hard, push --force, rm -rf masivo, tocar `.env*`, aflojar RLS, romper APIs existentes, cambiar fuentes del PDF (Times-Roman/Helvetica builtin del @react-pdf/renderer — historial de bugs).

---

## BLOQUE A — Auth + Datos (no negociable para producción)

### Etapa 1 — Recovery password email

**Páginas**:
- `app/(auth)/forgot-password/page.tsx` + `actions.ts`
- `app/(auth)/reset-password/page.tsx` + `actions.ts`
- Link "¿Olvidaste tu contraseña?" en `app/(auth)/login/page.tsx`

**Server action `requestPasswordReset(formData)`**:
```typescript
const supabase = createClient(cookieStore);
const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
});
redirect("/forgot-password?sent=1");
```
No reveles si el email existe (anti-enumeración).

**Server action `updatePassword(formData)`**:
- Validar password ≥8 chars.
- Validar match con confirm.
- `supabase.auth.updateUser({ password })`.
- Redirect a `/dashboard?welcome=password-updated`.

**Callback existente** (`app/auth/callback/route.ts`): verificar que soporta `?next=` query y redirecciona a esa ruta tras `exchangeCodeForSession`.

Commit: `feat(auth): password recovery completo (forgot + reset)`.

### Etapa 2 — Resend SMTP integration

Reemplaza el SMTP free de Supabase por Resend para todos los emails transaccionales (signup confirmation, password reset, invitaciones, recordatorios).

**Setup**:
- Instalar `resend` package.
- Crear `lib/email/resend.ts` con cliente singleton.
- Crear `lib/email/templates/` con templates HTML reutilizables (con branding KCAELUM cream + accent verde).

**Templates a crear**:
1. `welcome.tsx` — confirmación de signup nutri
2. `password-reset.tsx` — el del recovery
3. `patient-invite.tsx` — para invitación de paciente (etapa 8)
4. `appointment-reminder.tsx` — recordatorio 24h antes
5. `plan-delivery.tsx` — envío de plan al paciente

**En Supabase Dashboard** (documenta en `docs/setup-resend.md`):
- Authentication → SMTP Settings → custom → Resend SMTP credentials (host: `smtp.resend.com`, port: `465`, user: `resend`, password: API key).

**Server actions de envío**:
- `sendWelcomeEmail(to, name)`
- `sendPasswordResetEmail(to)` (esto lo dispara Supabase Auth nativo, solo asegurar SMTP custom configurado)
- `sendPatientInviteEmail(to, link, nutriName)`
- `sendAppointmentReminderEmail(to, appointment)`
- `sendPlanDeliveryEmail(to, plan)`

Si `RESEND_API_KEY` no está seteada, los emails caen a un log + warning (no rompen la app).

Commit: `feat(email): integración Resend + 5 templates KCAELUM`.

### Etapa 3 — Verificación email al signup (obligatoria)

Activar email confirmation en Supabase Auth Settings (documenta el setup en `docs/setup-resend.md` paso 2).

En `app/(auth)/signup/`:
- Después de signup exitoso, redirect a `app/auth/confirm-email/` con mensaje "Te enviamos un email a X. Confirma tu cuenta antes de loguearte."
- Si el usuario intenta loguearse sin confirmar, mostrar mensaje claro con CTA "Reenviar email de confirmación" (action que llama `supabase.auth.resend({ type: 'signup', email })`).

Commit: `feat(auth): verificación email obligatoria + reenvío`.

### Etapa 4 — Auditoría de persistencia + fix trigger

Investiga:
1. Lee `supabase/migrations/0002_professionals_trigger.sql` — verifica que el trigger `handle_new_user` está bien escrito.
2. Crea un endpoint protegido `app/api/admin/health-check/route.ts` que devuelve:
   - count de `auth.users` (vía RPC SECURITY DEFINER)
   - count de `professionals`
   - diff entre los dos
   - count de `patients`, `plans`, `consultations`, `payments`
3. Documenta en `docs/health-check.md` cómo correrlo.

Si el trigger tiene bugs (ej. condición de race, falla silenciosa), créa migración `0034_fix_professionals_trigger.sql` que:
- DROP TRIGGER + CREATE TRIGGER nuevo idempotente.
- Función backfill para crear `professionals` faltantes para `auth.users` huérfanos.

Commit: `fix(auth): trigger handle_new_user idempotente + backfill huérfanos`.

### Etapa 5 — Trigger SQL: aplicar respuestas onboarding → patients

Migración `0035_apply_onboarding_to_patient.sql`:

Función SECURITY DEFINER que se llama al marcar `onboarding_responses.status = 'completed'` (vía trigger AFTER UPDATE):
- Lee `onboarding_responses.responses` (jsonb).
- Mapea los campos a columnas de `patients`:
  - `responses.personal.birth_date` → `patients.birth_date` (solo si patients.birth_date IS NULL)
  - `responses.personal.gender` → `patients.gender` (idem)
  - `responses.medical.allergies` → `patients.allergies` (idem)
  - `responses.medical.medical_conditions` → `patients.medical_conditions` (idem)
  - `responses.medical.medications` → `patients.medications` (idem)
  - `responses.preferences.likes` → `patients.food_preferences` (idem)
  - `responses.preferences.dislikes` → `patients.food_dislikes` (idem)
  - `responses.goal` → `patients.goal` (idem)
- Si el paciente cargó peso/altura/cintura en el cuestionario, crear row en `measurements` con `source = 'patient_onboarding'`.
- **CLAVE: solo escribe si el campo está NULL en patients** — no sobreescribe lo cargado por el nutri.

En la UI: agregar en la ficha del paciente un badge "Onboarding completado el DD/MM" + link "Ver respuestas crudas" que abre modal con el JSON formateado.

Commit: `feat(onboarding): auto-aplicar respuestas al patient sin sobreescribir`.

### Etapa 6 — Backups Supabase + documentación

Crea `docs/backups.md` con:
1. Instrucciones para activar daily backups en Supabase Dashboard.
2. Script `scripts/backup-snapshot.sh` que usa `pg_dump` con `DATABASE_URL` y guarda en `./backups/<timestamp>.sql.gz`.
3. Instrucciones para subir el snapshot a Google Drive o S3 (manual al inicio).
4. Plan de restauración (cómo aplicar un snapshot si pasa algo).

NO ejecutes el script automáticamente — solo documentación + el script listo.

Commit: `docs(backups): instrucciones + script de snapshot`.

### Etapa 7 — Gating de migraciones aplicadas

Crea `lib/db/check-migrations.ts` con función `verifyRequiredColumns()` que al arrancar la app verifica:
- Que `professionals.accent_color` existe (migración 0028 aplicada).
- Que `consultations` table existe (migración 0032 aplicada).
- Que `payments` table existe (migración 0033 aplicada).
- (Etc., para las migraciones nuevas de este lote).

Si falta alguna, loggear warning detallado + (opcional) mostrar un banner en el dashboard "⚠️ Migración 003X pendiente — algunas features pueden no funcionar".

Commit: `feat(db): gating de migraciones aplicadas con warnings claros`.

---

## BLOQUE B — Comunicación WhatsApp (modo copy, sin Meta Business)

### Etapa 8 — Composer WhatsApp + URL scheme wa.me

Crea `lib/whatsapp/compose.ts` con helpers:
- `composeWhatsAppUrl(phone: string, message: string): string` → genera `https://wa.me/<phone>?text=<encoded>`.
- `applyTemplate(templateBody: string, vars: Record<string, string>): string` → reemplaza `{{nombre}}`, `{{nutri_name}}`, `{{plan_link}}`, etc.

Crea `components/whatsapp/quick-send-button.tsx` (client component):
- Botón verde WhatsApp + dropdown con las 5 plantillas del nutri.
- Click en plantilla → resuelve variables (lee patient + plan en contexto) → muestra preview en modal → 2 botones: "Copiar mensaje" y "Abrir WhatsApp".
- "Abrir WhatsApp" → `window.open(composeWhatsAppUrl(...))`.
- Log de envío en tabla `whatsapp_outbound_log` (migración 0036, ver siguiente etapa).

Commit: `feat(whatsapp): composer + URL scheme wa.me + quick-send-button`.

### Etapa 9 — Log de mensajes + recordatorios automáticos

Migración `0036_whatsapp_outbound_log.sql`:
```sql
create table if not exists whatsapp_outbound_log (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  patient_id uuid references patients(id),
  template_kind text,
  message_body text,
  sent_via text check (sent_via in ('copy','wa_url','api')),
  sent_at timestamptz default now()
);
```

En `app/(dashboard)/dashboard/appointments/` (o donde sean las citas):
- Server action `prepareDailyReminders()` que se corre con un cron — busca citas de mañana (24h adelante) y para cada una genera el mensaje pre-armado.
- En el dashboard home, agregar widget "Pendientes de hoy" con lista de mensajes a enviar — cada uno con botón "Copiar y abrir WhatsApp".

Cron via `app/api/cron/daily-reminders/route.ts` con auth por `CRON_SECRET` env var. Documenta el setup en `vercel.json` (`crons`) en `docs/setup-cron.md`.

Commit: `feat(whatsapp): log + recordatorios automáticos modo copy`.

### Etapa 10 — Botones "Enviar plan / link onboarding por WhatsApp"

- En la ficha del paciente, junto a "Enviar mensaje", agregar dropdown "Enviar por WhatsApp" con:
  - Enviar plan vigente (genera link al PDF/HTML del plan)
  - Enviar link de onboarding (si hay onboarding_responses pendiente)
  - Enviar recordatorio de próxima cita
  - Mensaje personalizado
- Cada opción usa el composer de etapa 8.

Commit: `feat(whatsapp): integración en ficha del paciente`.

---

## BLOQUE C — Workflow operativo (uso diario del nutri)

### Etapa 11 — Invitación de paciente con link (onboarding sin signup)

En el flujo "+ Nuevo paciente", agregar opción:
- "Crear ficha vacía y mandar onboarding al paciente"

Flow:
1. Nutri ingresa solo nombre + email + WhatsApp del paciente.
2. Server action crea row en `patients` + crea `onboarding_responses` con `access_token`.
3. Muestra modal con link copiable + 3 botones share (WhatsApp via wa.me, Email via Resend, Copiar).
4. Cuando el paciente termina el onboarding, el trigger de etapa 5 puebla `patients`.

(Por ahora el paciente NO se crea cuenta — eso es Fase 2.)

Commit: `feat(patients): crear con invitación de onboarding (sin signup)`.

### Etapa 12 — Vista global de adherencia

Nuevo screen `app/(dashboard)/dashboard/adherence/page.tsx`:
- Header v8 (eyebrow + h1 Big Shoulders "Adherencia").
- Filtros: rango de días (7d / 30d / 90d), goal, estado.
- Tabla con columnas: paciente, plan vigente, adherencia 7d, adherencia 30d, último registro, racha, alertas.
- Ordenable por cualquier columna, default por adherencia desc (los rezagados primero).
- Click en paciente → ficha.
- Badge rojo si adherencia <40% últimos 7d, amarillo 40-70%, verde >70%.
- Item nuevo en sidebar.

Reutilizar la lógica de adherencia ya existente en `lib/adherence/adaptive.ts`.

Commit: `feat(adherence): vista global con tabla y alertas`.

### Etapa 13 — Búsqueda, filtros, tags en lista de pacientes

Migración `0037_patient_tags.sql`:
```sql
create table if not exists patient_tags (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  color text default '#1F4E3D',
  created_at timestamptz default now()
);

create table if not exists patient_tag_assignments (
  patient_id uuid references patients(id) on delete cascade,
  tag_id uuid references patient_tags(id) on delete cascade,
  primary key (patient_id, tag_id)
);
```

En `app/(dashboard)/dashboard/patients/page.tsx`:
- Input de búsqueda (debounced) — busca por nombre, email, teléfono.
- Filtros: goal, estado (activo / archivado), tags.
- Chips de tags en cada row.
- Botón "Gestionar tags" → modal CRUD de tags del nutri.

En la ficha del paciente, sección para agregar/quitar tags.

Commit: `feat(patients): búsqueda, filtros, tags personalizables`.

### Etapa 14 — Archivado + soft-delete + audit log

Migración `0038_audit_log.sql`:
```sql
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  metadata jsonb,
  created_at timestamptz default now()
);
```

Agregar columna `patients.archived_at timestamptz` (migración 0039).

En el menú "..." de cada paciente:
- "Archivar" → marca `archived_at = now()`, no aparece en lista por default (filtro "estado: activo").
- "Restaurar" (desde lista de archivados) → `archived_at = null`.
- "Eliminar permanentemente" → DELETE (solo si está archivado >30d, con doble confirmación).

Cada acción sensible (archivar, eliminar, cambiar plan, cambiar precio) escribe row en `audit_log`.

Commit: `feat(patients): archivado, soft-delete, audit log`.

### Etapa 15 — Tab Notas funcional + timeline cronológico

Verificar el tab "Notas" de la ficha del paciente (debería existir desde etapa 6 del rediseño).

Implementar:
- Notas internas del nutri (textarea con timestamp + autor).
- Timeline cronológico que mezcla: notas, consultas (`consultations`), mediciones, planes creados/modificados, mensajes WhatsApp enviados (de `whatsapp_outbound_log`), pagos.
- Filtros del timeline: por tipo (notas / consultas / mediciones / etc.), por fecha.
- Búsqueda dentro del timeline.

Commit: `feat(patients): timeline cronológico unificado`.

---

## BLOQUE D — Calidad clínica + compliance

### Etapa 16 — Smoke tests plan-generator IA + PDF

Crear `scripts/smoke-test-plan-pdf.ts`:
- Mock de patient context completo.
- Llama `generatePlan` (con `ANTHROPIC_API_KEY` real) y verifica que devuelve estructura válida (no stub).
- Llama el endpoint `/api/plans/[planId]/pdf` y guarda el output en `tmp/test-plan.pdf`.
- Si Anthropic no responde o el PDF no se genera, documenta en `docs/known-issues.md`.

NO ejecutes el script automáticamente como parte del build — es manual para smoke test.

Commit: `chore(qa): smoke tests para plan-generator IA y PDF`.

### Etapa 17 — Disclaimer médico-legal en planes

En `apps/web/components/plan-pdf.tsx` agregar al final del PDF:
- Disclaimer obligatorio default (en español) sobre que el plan es orientativo, no reemplaza consulta médica, etc.
- Si `professionals.legal_disclaimer` está seteado, usa el del nutri.

En HTML compartible del plan (`app/plan/[token]/page.tsx`): mismo disclaimer.

Commit: `feat(legal): disclaimer médico-legal en planes (PDF + HTML)`.

### Etapa 18 — Export de datos del paciente (habeas data)

En la ficha del paciente, menú "..." → "Exportar todos los datos":
- Genera ZIP con:
  - `patient.json` (toda la info del paciente).
  - `measurements.json`.
  - `plans/*.json` y `plans/*.pdf`.
  - `consultations.json`.
  - `payments.json` (solo metadata, sin números de tarjeta).
  - `onboarding_responses.json`.
- Trigger download del ZIP.

Commit: `feat(patients): export completo de datos (habeas data)`.

### Etapa 19 — Páginas /terminos + /privacidad + checkbox signup

Crear `app/(public)/terminos/page.tsx` y `app/(public)/privacidad/page.tsx` con contenido base (placeholder claro en `docs/legal-pending.md` para que tú o un abogado los reescriban).

En `app/(auth)/signup/`:
- Checkbox obligatorio "Acepto los términos y la política de privacidad" (links a las páginas).
- Sin esto el form no submitea.

Commit: `feat(legal): páginas términos y privacidad + checkbox signup`.

---

## BLOQUE E — Infra + Configuración

### Etapa 20 — Sentry setup + logging

Instalar `@sentry/nextjs`, correr `npx @sentry/wizard@latest -i nextjs` (o setup manual si el wizard no aplica en bypass).

Crear:
- `sentry.client.config.ts`
- `sentry.server.config.ts`
- `sentry.edge.config.ts`

Wrappear Server Actions críticas con captura de errores. Loggear:
- Cualquier error 500 con stack trace.
- User id (sin email/datos sensibles).
- Ruta + acción.

Si Sentry env vars no están: log a console + no rompe.

Commit: `feat(observability): integración Sentry para errores producción`.

### Etapa 21 — Variables de entorno: checklist completa

Crear `docs/env-vars-checklist.md` con lista exhaustiva de TODAS las env vars que la app usa:
- Obligatorias (sin esto no levanta)
- Opcionales (features activadas/desactivadas según)
- De cada feature: qué hace si falta

Verificar `apps/web/.env.example` está completo.

Commit: `docs(env): checklist completo de variables`.

### Etapa 22 — Smoke test E2E manual checklist

Crear `docs/smoke-test-checklist.md` con checklist paso a paso de:
- Signup → confirmar email → login.
- Crear paciente con invitación → paciente completa onboarding → datos aplicados a ficha.
- Iniciar consulta virtual → llenar los 5 pasos → cobrar → próxima cita.
- Generar plan con IA → ver PDF → enviar por WhatsApp (copy).
- Ver finanzas del mes.
- Cambiar branding en settings (color, logo).
- Recovery password end-to-end.

Cada paso con: qué hacer / qué esperar / qué reportar si falla.

Commit: `docs(qa): checklist smoke test manual E2E`.

---

## BLOQUE F — Operación diaria del nutri

### Etapa 23 — Wizard de bienvenida + setup checklist

En primer login (detect by `professionals.onboarded_at IS NULL`):
- Mostrar wizard modal con 5 pasos:
  1. Completar perfil (nombre, CNP, foto).
  2. Subir logo.
  3. Configurar tu sede (al menos 1).
  4. Configurar tus tarifas.
  5. (Opcional) Crear primer paciente prueba.
- Cada paso "Saltar" o "Completar".
- Setea `onboarded_at = now()` al finalizar o saltar todo.

Migración `0040_professional_onboarding_flags.sql`:
```sql
alter table professionals add column if not exists onboarded_at timestamptz;
```

En el dashboard home, si onboarding incompleto, mostrar banner persistente "Tu cuenta está al X% configurada — completar".

Commit: `feat(onboarding): wizard de bienvenida + setup checklist`.

### Etapa 24 — Composer rápido + calculadora flotante

Botón flotante (FAB) en bottom-right del dashboard con menú:
- "Mensaje rápido a paciente" → modal con search de paciente + composer WhatsApp.
- "Calculadora rápida" → modal con inputs (peso, altura, edad, sexo, actividad) + outputs en vivo (IMC, GEB, GET, requerimientos proteína/grasa/carbos).

No persiste cálculos — solo herramienta de consulta rápida.

Commit: `feat(dashboard): FAB con mensaje rápido + calculadora flotante`.

### Etapa 25 — Dashboard home con métricas reales

Rehacer `app/(dashboard)/dashboard/page.tsx` reemplazando los stats estáticos con métricas reales del nutri:
- Pacientes activos (count de `patients where archived_at is null`).
- Próximas citas (próximas 7 días).
- Ingresos del mes (sum de `payments where paid_at >= start_of_month`).
- Adherencia promedio últimos 30d.
- Pacientes que necesitan atención (adherencia <40% O sin medición en >30d).
- Quick actions: + Nuevo paciente, + Nueva consulta, + Ver agenda.
- Widget "Pendientes de hoy" (mensajes de recordatorio a enviar).

Commit: `feat(dashboard): home con métricas reales y pendientes`.

### Etapa 26 — Búsqueda global (Cmd+K)

Componente `<CommandPalette />` con shortcut Cmd+K (o Ctrl+K):
- Busca pacientes por nombre/email/phone.
- Busca planes por título.
- Busca alimentos del catálogo.
- Acciones rápidas: "Nuevo paciente", "Ver agenda", "Ir a finanzas".

Usar `cmdk` package si es ligero, o implementar custom.

Commit: `feat(dashboard): búsqueda global Cmd+K`.

---

## BLOQUE G — Plan builder ampliado

### Etapa 27 — Templates de planes reutilizables

Migración `0041_plan_templates.sql`:
```sql
create table if not exists plan_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references professionals(id) on delete cascade,
  name text not null,
  description text,
  mode text,
  has_training_variant boolean default false,
  meals jsonb,
  athlete_modules jsonb,
  is_public boolean default false,
  created_at timestamptz default now()
);
```

En el plan builder:
- Botón "Guardar como template" en plan existente.
- Botón "Usar template" al crear plan nuevo → selector de templates del nutri.
- En Settings, nueva tab "Plantillas de plan" con CRUD.

Commit: `feat(plans): templates reutilizables entre pacientes`.

### Etapa 28 — Versionado de planes + lista compras agregada

- Verificar que al actualizar un plan, la versión anterior queda guardada (debería con la estructura actual).
- En la ficha del paciente, tab "Planes" — mostrar TODOS los planes históricos con fecha + versión + comparativa de macros.
- Click en plan histórico → vista read-only con opción "Restaurar como plan vigente".

- Lista de compras agregada del plan: nueva ruta `/dashboard/patients/[id]/plans/[planId]/shopping-list` con todos los alimentos del plan sumados por semana (cantidades agregadas).

Commit: `feat(plans): versionado histórico + lista de compras agregada`.

### Etapa 29 — Validación clínica + alertas

En el plan builder, al guardar un plan, validar:
- Proteína: 0.8-2.4 g/kg según goal (rango sano).
- Grasas: 20-35% del total.
- Carbos: complemento.
- Déficit/superávit kcal: no más de 25% del GET.
- Fibra: ≥25g.

Si alguna validación falla, mostrar alertas suaves (no bloquean guardar) con badge "⚠️ Revisar" + razón clara. El nutri puede ignorar (con click "Sé lo que hago") o ajustar.

Commit: `feat(plans): validaciones clínicas con alertas suaves`.

---

## BLOQUE H — Seguridad avanzada

### Etapa 30 — 2FA TOTP + sesiones activas + consentimiento + cierre

**2FA TOTP**:
- En Settings → Seguridad → "Activar autenticación de 2 factores".
- Flow: generar secreto + mostrar QR (con `otpauth://` URI) + verificar código antes de activar.
- Al login con 2FA activo, segundo paso de OTP.
- Backup codes (8 codes one-time-use).

Usar Supabase MFA nativo (`supabase.auth.mfa.enroll/challenge/verify`).

**Sesiones activas**:
- En Settings → Seguridad → "Sesiones activas".
- Lista con device fingerprint + IP + ubicación aproximada + última actividad.
- Botón "Cerrar sesión" en cada una (excepto la actual).

**Consentimiento informado del paciente**:
- En el primer paso del onboarding del paciente, checkbox + texto legal.
- Al aceptar, guardar en `patients.consent_accepted_at` + `patients.consent_text_version` + IP.
- Migración `0042_patient_consent.sql`.

**Pendientes del reporte CC** (encadenados aquí):
- Upload de logo/foto a Supabase Storage en lugar de URL en Settings → Mi marca.
- QR del onboarding con `qrcode.react` (instalar) en lugar de api.qrserver.com.

Commit: `feat(security): 2FA TOTP + sesiones activas + consentimiento paciente + uploads Storage`.

---

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web test
pnpm --filter web build
```

Todo debe pasar verde.

Lista las **migraciones nuevas** (deberían ser ~10):
- 0034_fix_professionals_trigger.sql
- 0035_apply_onboarding_to_patient.sql
- 0036_whatsapp_outbound_log.sql
- 0037_patient_tags.sql
- 0038_audit_log.sql
- 0039_patient_archived_at.sql
- 0040_professional_onboarding_flags.sql
- 0041_plan_templates.sql
- 0042_patient_consent.sql

## Reporte final

Escribe `docs/reports/lote4-cerrar-nutri-completo.md` con:
- Tabla de etapas + commits + status (✅/🟡/❌).
- Migraciones nuevas en orden de aplicación.
- Cambios en `.env.example`.
- Pendientes documentados como "🟡 Bloqueado por X".
- Próximos pasos para Fase 2 (paciente con cuenta propia, app móvil, etc.).

Commit final: `docs: reporte final Lote 4 cerrar nutri`.

=== FIN ===
