# Reporte — Lote Almendra LATAM

> Ejecutado el 2026-06-23 con orquestación en paralelo (5 sub-agentes en Ola 1
> + cableado de Settings y PayPal en Ola 2). Typecheck, lint (0 errores) y
> `pnpm --filter web build` en verde.

## Bloques implementados

| # | Bloque | Estado | Migración | Archivos clave |
|---|---|---|---|---|
| 1 | Bases de datos multi-país | ✅ | `0054_foods_multi_country.sql` | `components/dashboard/settings/food-databases-panel.tsx`, `settings/food-databases-actions.ts`, `api/foods/search/route.ts` (filtro por BD), `components/dashboard/foods-search.tsx` |
| 2 | Cuentas vinculadas (Google/Zoom/PayPal) | ✅ | `0055_professional_oauth_connections.sql` | `lib/oauth/{crypto,providers,google,zoom,paypal,persist}.ts`, `api/auth/{google,zoom,paypal}/{connect,callback}/route.ts`, `settings/oauth-actions.ts`, `components/dashboard/settings/linked-accounts-panel.tsx` |
| 3 | Métodos de % grasa configurables | ✅ | `0056_body_fat_method.sql` | `lib/anthropometry/body-fat.ts`, `components/dashboard/settings/body-fat-method-panel.tsx`, `settings/science-tools-actions.ts` |
| 4 | FFQ (frecuencia de consumo) | ✅ | `0058_ffq.sql` | `components/dashboard/settings/{ffq-panel,ffq-groups-manager}.tsx`, `settings/ffq-actions.ts`, `components/dashboard/patients/ffq-view.tsx`, `components/onboarding/ffq-step.tsx` |
| 5 | Antropometría 11+ pliegues (ISAK) | ✅ | `0057_isak_extra_skinfolds.sql` | `components/dashboard/anthropometry-fields.tsx` (3 pliegues persistidos + cálculo % grasa en vivo) |
| 6 | API Keys públicas | ✅ | `0059_professional_api_keys.sql` | `components/dashboard/settings/{api-keys-panel,api-keys-manager}.tsx`, `settings/api-keys-actions.ts`, `api/public/v1/patients/route.ts`, `docs/api-public.md` |
| 7 | Cobros PayPal | ✅ | `0060_paypal_payments.sql` (extiende `payments`) | `lib/payments/paypal.ts`, `consultations/actions.ts` (`createPayPalPayment`), `consultation-workspace.tsx` (botón paso 4), `api/webhooks/paypal/route.ts` |

Cableado de Settings: pestañas nuevas **Bases de alimentos**, **Herramientas
científicas** (% grasa + FFQ), **Claves API**; la pestaña **Apps vinculadas**
ahora usa `LinkedAccountsPanel` (OAuth real) en vez del selector estático.

## Migraciones nuevas (aplicar EN ORDEN en Supabase → SQL Editor)

1. `0054_foods_multi_country.sql`
2. `0055_professional_oauth_connections.sql`
3. `0056_body_fat_method.sql`
4. `0057_isak_extra_skinfolds.sql`
5. `0058_ffq.sql`
6. `0059_professional_api_keys.sql`
7. `0060_paypal_payments.sql`

Todas aditivas e idempotentes. Los paneles de Settings son **tolerantes**: si
una migración no está aplicada, muestran un aviso en vez de romper.

## Variables de entorno requeridas (Vercel + `.env.local`)

| Var | Para | Obligatoria |
|---|---|---|
| `OAUTH_ENCRYPTION_KEY` | Cifrado AES-256-GCM de tokens OAuth | Sí (B2) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth Google (+ Calendar para Lote 5) | Para vincular Google |
| `ZOOM_CLIENT_ID` / `ZOOM_CLIENT_SECRET` | OAuth Zoom | Para vincular Zoom |
| `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | API PayPal | Para cobros PayPal |
| `PAYPAL_ENV` | `sandbox` (default) o `live` | Opcional |
| `PAYPAL_WEBHOOK_ID` | Validación del webhook PayPal | Sí para activar webhook |
| `USDA_API_KEY` | Lazy-load de alimentos USDA | Opcional (pendiente) |

Redirect URIs a registrar en cada consola:
`$NEXT_PUBLIC_APP_URL/api/auth/<provider>/callback`.

## Pendientes (fuera de alcance de este lote)

- **Lazy-load de seeds** USDA/SMAE/INTA/ARGENFOODS/UCUENCA/TCAC: las BDs están
  registradas pero la importación on-demand de alimentos no está implementada.
- **Backfill `data_source='cenan-pe'`** en los ~220 alimentos peruanos
  existentes (hoy quedan `NULL` y siempre visibles).
- **Enganche del `FfqStep`** en el flujo de onboarding del paciente
  (`p/[slug]/onboarding/[accessToken]`): el componente y el RPC
  `get_ffq_groups_by_token` están listos; falta decidir el punto de inserción
  en la máquina de pasos de `onboarding-form.tsx`.
- **Refresh automático** de access_token OAuth al expirar (campos listos).
- **Merchant onboarding PayPal** (Commerce Platform) para enrutar el cobro a la
  cuenta del nutri vía `payee.merchant_id`; hoy el cobro usa client_credentials
  de la app.
- **Captura de firma del webhook PayPal** verificada vía API (implementada con
  fallback a secreto compartido `PAYPAL_WEBHOOK_ID`).
