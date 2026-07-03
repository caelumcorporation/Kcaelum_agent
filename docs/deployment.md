# Deployment

Estado actual y opciones para cuando se decida pasar a producción.

---

## Estado actual

- **Local:** `pnpm dev` levanta la web en `http://localhost:3000`.
- **Supabase:** ya está en la nube (es la única forma; no hay Supabase
  local). Las migraciones se aplican manualmente en el SQL Editor del
  proyecto.
- **Móvil:** sin desplegar; ni siquiera tiene pantallas de producto. Solo
  funciona en simulador con `pnpm dev:mobile` y `Expo Go`.
- **Cero entornos de staging/prod por ahora.** Cada dev usa su propio
  proyecto Supabase free para no chocar.

---

## Cuando se decida desplegar

### Web (apps/web) → Vercel

Es el camino soportado de manera nativa por Next.js 15 y por
`@supabase/ssr`. Pasos en orden:

1. **Crear proyecto Supabase de producción** (distinto del de dev) en la
   misma región (`sa-east-1` / São Paulo).
2. **Aplicar las migraciones** en orden en el SQL Editor de producción
   (ver `/docs/integrations.md` §4).
3. **Reactivar "Confirm email"** en `Authentication → Sign In / Providers →
   Email` y configurar un SMTP propio (Resend) en
   `Authentication → SMTP Settings`.
4. **Configurar `Site URL` y `Redirect URLs`** apuntando al dominio de
   producción (`https://tu-dominio.com` y
   `https://tu-dominio.com/auth/callback`).
5. **Crear el proyecto en Vercel**:
   - Import del repo de GitHub.
   - Root directory: `apps/web`.
   - Build command: Vercel lo detecta como Next.js; usa `next build`.
   - Install command: `pnpm install` (Vercel detecta pnpm desde el lockfile
     raíz; configurar Project Settings → General → Install Command si hace
     falta `cd ../.. && pnpm install`).
6. **Variables de entorno en Vercel** (Project Settings → Environment
   Variables): replicar todo lo que esté en `apps/web/.env.local` que sea
   real para producción. Ojo: las `NEXT_PUBLIC_*` se incrustan en el bundle,
   así que cambiarlas requiere redeploy.
7. **Conectar dominio.** Vercel → Project → Settings → Domains.
8. **Verificar el deploy:** probar `/`, `/signup`, `/login`, callback de
   email, `/dashboard`, `/dashboard/patients`, `/n/<slug>` y la descarga del
   PDF (`/api/plans/<id>/pdf`).

#### Particularidades

- `@react-pdf/renderer` está en `serverExternalPackages` (ver
  `next.config.ts`). Si Vercel da error de bundle, verificar que la opción
  no se perdió.
- Las RPCs de booking llaman timezone `America/Lima` hardcodeado; si en
  algún momento se atienden profesionales fuera de Perú, hay que
  internacionalizar.
- El middleware corre en cada request a Vercel; está dentro de la cuota
  estándar de Edge/Middleware Functions.

### Móvil (apps/mobile) → EAS de Expo

Cuando haya pantallas de producto:

1. `npx expo install --check` para sincronizar versiones de Expo SDK.
2. Configurar `eas.json` con perfiles `development`, `preview`, `production`.
3. `eas build --platform ios --profile preview` y/o `android`.
4. Para distribución interna: TestFlight (iOS) / Internal App Sharing
   (Android).
5. Para tienda pública: completar los assets de
   `apps/mobile/assets/`, definir bundleId (ya está
   `pe.plataformanutri.app`) y enviar a revisión.

Hoy no tiene sentido empezar EAS; el splash placeholder no aporta.

### Base de datos → ya en Supabase

No hay que mover nada. Lo que sí hay que hacer en producción:

- **Backups:** Supabase free hace backups diarios con retención de 1 día.
  Para producción real, plan Pro (USD 25/mes) con retención de 7 días, o
  configurar exports manuales más frecuentes.
- **Pooling:** las Server Actions de Next pueden generar muchas conexiones
  cortas. Usar el connection string con `pgbouncer` (Supabase lo expone en
  `Database → Connection pooling → Transaction mode`).
- **Monitoring:** activar `Database → Reports` para ver queries lentas. RLS
  añade joins que pueden ser caros si una tabla crece.

---

## Lo que NO se va a desplegar todavía

- WhatsApp Cloud API (no integrada).
- Pagos Culqi/Stripe (no integrados).
- 3 de los 4 agentes IA.
- Daily Coach (cliente + webhook scaffolds).
- App móvil (sin pantallas).

Todos quedan diferidos a su fase del roadmap (ver `BRIEF.md` y
`/docs/handoff-context.md` §10).
