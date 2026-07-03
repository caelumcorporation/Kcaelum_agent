# Auditoría de performance — Vercel + Supabase

> Fecha: 2026-06-22 · App: `nutricion.kcaelum.com` · Rama: `main`
> typecheck ✓ · lint ✓ (0 errores) · build ✓

Síntoma reportado: la app "se siente lenta" (clic → respuesta tarda).

## Diagnóstico — dónde está realmente el costo

El build muestra un **baseline compartido de 186 kB de JS** en TODAS las rutas,
dominado por un chunk de **128 kB** (`@supabase/supabase-js` + runtime, que el
cliente browser necesita). Las páginas individuales pesan 186–261 kB de First
Load JS, lo cual es **normal** para una app de este tamaño.

→ La lentitud de "clic → respuesta" **no viene del bundle JS** (eso afecta el
primer paint, no la respuesta a clics). Viene del **TTFB**: cold start del plan
Hobby de Vercel + latencia de región + queries Supabase sin índice. Por eso el
mayor impacto está en **índices + caché de queries + región**, no en el JS.

### Top 5 rutas por First Load JS (baseline)

| Ruta | First Load JS | Causa |
|---|---|---|
| `/dashboard/settings` | 261 kB | formularios + tabs (no hay lib pesada) |
| `/dashboard/settings/security` | 258 kB | panel 2FA |
| `/dashboard/patients/[id]/plans/[planId]/edit` | 217 kB | plan-editor + recipe-picker |
| `/dashboard/patients/[id]` | 213 kB | ficha con muchos paneles |
| `/p/[slug]/portal/[token]/reporte` | 210 kB | wizard del reporte semanal |

## Optimizaciones aplicadas

### Fase 2 — Lazy load (`next/dynamic`)

`commit perf*`. Difiere JS no crítico para el first paint:
- **CommandPalette (cmdk)** y **WelcomeWizard** en el layout del dashboard
  (antes se cargaban en CADA página del dashboard).
- Modales de la ficha del paciente (OnboardingResponses, StartConsultation),
  finanzas (RegisterPayment), agenda (NewAppointment), preview de plan
  (con render condicional + `ssr:false`), recipe-picker del editor (`ssr:false`)
  y el QR de onboarding (qrcode.react).

Efecto: el código de modales/cmdk sale del First Load y se carga al abrirse.

### Fase 3 — `React.cache` del perfil

`lib/queries/professional.ts`: el layout consultaba `professionals` 2 veces y la
home 1 vez más (3 round-trips/request). Ahora una sola query cacheada por
`userId` dentro del request. Menos round-trips a Supabase = menor TTFB.

> `revalidate` NO se aplicó a las páginas de catálogo (alimentos/recetas):
> mezclan datos globales con datos del nutri vía RLS, así que cachear el render
> filtraría datos entre cuentas. Documentado como descartado por seguridad.

### Fase 4 — Índices Postgres (migración `0050`)

`0050_performance_indexes.sql` (**aplicar manualmente en Supabase**). Índices
para las queries más frecuentes, adaptados al esquema real:
- `patients (professional_id, active, created_at desc)` — lista de pacientes.
- `patients (lower(email))` y `(whatsapp_number)` — dedup del importador / búsqueda.
- `meal_plans (patient_id) where active` — plan vigente.
- `measurements (patient_id, measured_at desc)` — evolución.
- `appointments (professional_id, scheduled_at)` — agenda.
- `portal_messages (patient_id, read_at) where read_at is null` — chat sin leer.

`payments` (0033) y `agent_actions` (0011) **ya tenían** sus índices → no se
duplicaron.

### Fase 6 — Fuentes

`preload: false` en Geist Mono (solo labels pequeños, no es LCP) y en las 2
fuentes serif opcionales del dashboard (Fraunces, DM Serif — solo se usan si el
nutri elige `display_font` custom). Reduce los `<link rel=preload>` iniciales.
Se mantuvieron pesos y subsets (ya eran `latin` + `swap`) para no alterar el
diseño.

### Fase 8 — Región Vercel

`vercel.json`: `"regions": ["iad1"]` (us-east-1, Virginia) — la región con
menor latencia hacia Perú. (Antes no había región fijada → Vercel podía servir
desde una región lejana.)

## Antes / después — First Load JS

| Ruta | Antes | Después |
|---|---|---|
| baseline compartido | 186 kB | 186 kB |
| `plans/[planId]/edit` | 217 kB | **210 kB** |
| `patients/[id]` | 213 kB | **211 kB** |
| `/dashboard/plans` | 192 kB | **190 kB** |
| `settings` | 261 kB | 261 kB |
| `appointments` / `finances` | 200 kB | 200 kB (modal diferido fuera del First Load) |

El bundle bajó modestamente en las páginas más pesadas; el código de modales se
difiere aunque el First Load se vea plano. **La ganancia grande esperada es en
TTFB** (índices + caché + región), no medible en el build local.

## Fases no aplicadas (con justificación)

- 🟡 **Fase 5 (next/image)**: no hay `<img>` que convenga migrar — solo el QR de
  2FA (data-URI SVG) y las fotos de reportes (signed URLs dinámicas, en modales,
  no above-the-fold). `next/image` no aporta ahí.
- 🟡 **Fase 7 (RSC audit)**: convertir client→server componente a componente es
  alto riesgo (puede romper interactividad) y bajo retorno frente al baseline
  compartido. Se recomienda hacerlo dirigido, midiendo, en otra pasada.
- 🟡 **Reducir el chunk de 128 kB**: es `@supabase/supabase-js` en el cliente.
  Reducirlo requeriría mover lecturas a Server Components/Server Actions y dejar
  el cliente browser solo para auth/realtime — refactor grande, fuera de alcance.

## Recomendación final — ¿Vercel Pro?

**Sí, probablemente vale la pena.** El síntoma "clic → respuesta lenta" en una
app SSR sobre Supabase casi siempre es **cold start** del plan Hobby (las
funciones se duermen y arrancan en frío). Las optimizaciones de este lote
(índices + caché + región) bajan el TTFB en requests "warm", pero **no eliminan
el cold start** — eso solo lo resuelve Vercel Pro ($20/mes), que mantiene las
funciones activas y permite Fluid Compute.

Orden sugerido para validar:
1. Aplicar `0050` y desplegar (región iad1 + caché).
2. Medir warm vs cold con el mismo flujo del diagnóstico.
3. Si el cold start sigue molestando → Vercel Pro.

## Próximos pasos

1. **Aplicar `supabase/migrations/0050_performance_indexes.sql`** en Supabase.
2. Push + esperar deploy (verificar que la región iad1 tomó efecto).
3. Re-test cold + warm; comparar TTFB.
