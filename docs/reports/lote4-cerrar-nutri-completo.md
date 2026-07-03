# Reporte final — Lote 4: Cerrar nutri al 100%

Cierre del lado del nutricionista para uso en producción real. 8 bloques, 30
etapas, 1 commit por etapa + fixes de verificación. **Verificación final verde**:
`pnpm typecheck` ✅ · `pnpm --filter web lint` ✅ (0 errores) ·
`pnpm --filter web test` ✅ (26 tests) · `pnpm --filter web build` ✅.

---

## Tabla de etapas

| # | Etapa | Commit | Status |
|---|---|---|---|
| 1 | Recovery password (forgot + reset) | `feat(auth): password recovery completo` | ✅ |
| 2 | Resend + 5 templates | `feat(email): integración Resend + 5 templates KCAELUM` | ✅ |
| 3 | Verificación email + reenvío | `feat(auth): verificación email obligatoria + reenvío` | ✅ |
| 4 | Health-check + trigger idempotente | `fix(auth): trigger handle_new_user idempotente + backfill` | ✅ |
| 5 | Trigger onboarding → patient | `feat(onboarding): auto-aplicar respuestas al patient` | ✅ |
| 6 | Backups (docs + script) | `docs(backups): instrucciones + script de snapshot` | ✅ |
| 7 | Gating de migraciones | `feat(db): gating de migraciones aplicadas con warnings` | ✅ |
| 8 | Composer WhatsApp wa.me | `feat(whatsapp): composer + URL scheme wa.me + quick-send` | ✅ |
| 9 | Log + recordatorios (cron) | `feat(whatsapp): log + recordatorios automáticos modo copy` | ✅ |
| 10 | WhatsApp en ficha | `feat(whatsapp): integración en ficha del paciente` | ✅ |
| 11 | Invitación de paciente | `feat(patients): crear con invitación de onboarding` | ✅ |
| 12 | Vista global de adherencia | `feat(adherence): vista global con tabla y alertas` | ✅ |
| 13 | Búsqueda, filtros, tags | `feat(patients): búsqueda, filtros, tags personalizables` | ✅ |
| 14 | Archivado + soft-delete + audit | `feat(patients): archivado, soft-delete, audit log` | ✅ |
| 15 | Timeline cronológico + notas | `feat(patients): timeline cronológico unificado` | ✅ |
| 16 | Smoke tests IA + PDF | `chore(qa): smoke tests para plan-generator IA y PDF` | ✅ |
| 17 | Disclaimer médico-legal | `feat(legal): disclaimer médico-legal en planes (PDF + HTML)` | ✅ |
| 18 | Export de datos (habeas data) | `feat(patients): export completo de datos (habeas data)` | ✅ |
| 19 | Términos + privacidad + checkbox | `feat(legal): páginas términos y privacidad + checkbox signup` | ✅ |
| 20 | Sentry | `feat(observability): integración Sentry para errores producción` | ✅ |
| 21 | Checklist env vars | `docs(env): checklist completo de variables` | ✅ |
| 22 | Smoke test E2E checklist | `docs(qa): checklist smoke test manual E2E` | ✅ |
| 23 | Wizard de bienvenida | `feat(onboarding): wizard de bienvenida + setup checklist` | ✅ |
| 24 | FAB + calculadora | `feat(dashboard): FAB con mensaje rápido + calculadora flotante` | ✅ |
| 25 | Dashboard home métricas reales | `feat(dashboard): home con métricas reales y pendientes` | ✅ |
| 26 | Búsqueda global Cmd+K | `feat(dashboard): búsqueda global Cmd+K` | ✅ |
| 27 | Templates de planes | `feat(plans): templates reutilizables entre pacientes` | ✅ 🟡 |
| 28 | Versionado + lista compras | `feat(plans): versionado histórico + lista de compras agregada` | ✅ |
| 29 | Validación clínica | `feat(plans): validaciones clínicas con alertas suaves` | ✅ |
| 30 | 2FA + sesiones + consent + Storage | `feat(security): 2FA TOTP + sesiones + consentimiento + uploads` | ✅ 🟡 |
| — | Fix build (use server export) | `fix(onboarding): inline consent version` | ✅ |

🟡 = entregado con matices documentados abajo.

---

## Migraciones nuevas (aplicar en orden en Supabase → SQL Editor)

```
0034_fix_professionals_trigger.sql     trigger handle_new_user exception-safe + backfill + admin_user_count
0035_apply_onboarding_to_patient.sql   trigger: respuestas onboarding → patients (sin sobreescribir) + medición
0036_whatsapp_outbound_log.sql         log de WhatsApp modo copy (+ RLS)
0037_patient_tags.sql                  patient_tag_catalog + patient_tag_assignments (+ RLS)
0038_audit_log.sql                     audit_log (+ RLS)
0039_patient_archived_at.sql           patients.archived_at
0040_professional_onboarding_flags.sql professionals.onboarded_at
0041_plan_templates.sql                extiende plan_templates (description/mode/has_training_variant/...)
0042_patient_consent.sql               patients.consent_* + RPC accept_patient_consent
0043_patient_notes.sql                 patient_notes (historial fechado, + RLS)
```

10 migraciones (0034–0043). Todas idempotentes.

> **Nota de conflictos resueltos**: `patient_tags` y `plan_templates` ya existían
> en 0001 con otro esquema. Para no romper nada: el catálogo de tags se creó como
> `patient_tag_catalog` (la tabla legacy `patient_tags` queda sin uso), y
> `plan_templates` se **extendió** con `ALTER` en vez de recrearse.

---

## Cambios en `.env.example`

Nuevas vars documentadas (ver `docs/env-vars-checklist.md`):

- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — emails (movidas a "activas")
- `ADMIN_HEALTH_TOKEN` — `/api/admin/health-check`
- `CRON_SECRET` — cron de recordatorios
- `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` — Sentry

Dependencias agregadas: `resend`, `@sentry/nextjs`, `qrcode.react`, `cmdk`, `jszip`.

---

## Configuración externa requerida (no es código)

- **Resend SMTP en Supabase** + activar "Confirm email". → `docs/setup-resend.md`
- **Bucket `branding` (público) en Storage** + policies. → `docs/setup-storage.md`
- **Cron en Vercel** (`apps/web/vercel.json` ya lo declara) + `CRON_SECRET`. → `docs/setup-cron.md`
- **2FA TOTP**: requiere habilitar **MFA** en Supabase → Authentication.
- **Backups**: activar daily backups (o usar `scripts/backup-snapshot.sh`). → `docs/backups.md`

---

## Pendientes documentados (🟡 Bloqueado por X)

- 🟡 **Backup codes del 2FA**: Supabase MFA nativo **no genera** códigos de
  respaldo. Implementarlos requiere almacenamiento propio (hash de N códigos
  one-time). El 2FA TOTP (enroll/verify/disable) sí quedó funcional.
- 🟡 **Sesiones activas por dispositivo (IP/ubicación)**: el SDK de Supabase no
  expone el listado de sesiones por usuario desde el cliente. Se entregó
  "Cerrar sesión en todos los dispositivos" (`signOut({ scope: 'global' })`).
  El detalle por dispositivo necesita una tabla de tracking propia.
- 🟡 **Templates de plan como tab de Settings**: el CRUD ya existe como página
  dedicada (`/dashboard/templates`, en el sidebar) con "guardar/usar plantilla".
  No se duplicó en Settings; 0041 extendió el esquema para variantes.
- 🟡 **Smoke test PDF del script**: `scripts/smoke-test-plan-pdf.ts` arma props
  de forma laxa (cast) — es manual, no corre en CI. Render real verificar a mano.
- 🟡 **Textos legales**: `/terminos` y `/privacidad` son borradores. Revisión
  por abogado pendiente. → `docs/legal-pending.md`
- 🟡 **Disparo de emails de producto**: el wiring de `sendWelcomeEmail` /
  `sendPlanDeliveryEmail` desde la UI es parcial (invitación de paciente y cron
  de recordatorios sí los usan); el resto queda como helpers listos.

---

## Próximos pasos para Fase 2

- **Paciente con cuenta propia**: hoy el paciente solo accede por link de
  onboarding/plan (token). Fase 2: signup de paciente + app móvil (Expo).
- **App móvil**: hoy solo splash. Reusar tipos de `@plataforma-nutri/types`.
- **Pagos reales**: Culqi/Yape/Stripe (hoy stubs + registro manual en `payments`).
- **WhatsApp Cloud API (Meta)**: hoy modo copy (wa.me). Fase 2: envío real +
  webhook (tabla `whatsapp_messages` ya existe).
- **Resto de agentes IA**: onboarding-agent, progress-analyst, recipe-assistant
  siguen como stubs.
- **Backup codes 2FA + tracking de sesiones** (ver pendientes).
- **RLS validado end-to-end con 2 cuentas**.
