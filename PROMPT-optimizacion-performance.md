# Optimización de performance — Vercel + Supabase (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que NO hay otro CC corriendo (este lote toca muchos archivos).
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 1.5–2 horas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano peruano neutro, **CERO voseo argentino**. Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá". Usa formas de "tú": hace → haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega.

## Misión

El usuario reporta que la app en producción (`nutricion.kcaelum.com`) se siente lenta — clic → respuesta tarda. Diagnóstica y aplica optimizaciones para reducir TTFB, LCP y JS bundle.

NO toques lógica de negocio. Solo performance.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio. Si hay diff sin commitear, reportar y detener.

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto.
3. NO romper APIs existentes (Server Actions, endpoints).
4. NO cambiar diseño visual ni componentes.
5. Si una optimización requiere nuevo paquete, agrégalo con justificación en commit message.

## Fases

### Fase 1 — Audit del bundle

Corre:
```bash
cd apps/web
pnpm build
```

Lee el output del build de Next. Identifica:
- Páginas con bundle > 200 KB.
- Chunks compartidos > 300 KB.
- First Load JS por ruta.

Documenta en `docs/reports/performance-audit-<fecha>.md`:
- Las 5 rutas con bundle más pesado.
- Los componentes que más pesan (revisa imports pesados).
- Las queries Supabase más comunes (las que se repiten en cada page load).

### Fase 2 — Lazy load + code splitting

Para componentes grandes que NO son críticos en first paint, usa `next/dynamic`:

```typescript
import dynamic from "next/dynamic";

const RegisterPaymentModal = dynamic(
  () => import("@/components/dashboard/finances/register-payment-modal"),
  { ssr: false }
);
```

Candidatos típicos:
- Modales (register-payment, new-appointment, delete-account, plan-preview, etc.)
- Plan Builder (es enorme con todas las opciones de modo deportista)
- AnthropometryFields (con somatotipo + percentiles)
- CommandPalette (Cmd+K) — ya debería ser lazy si está bien hecho
- Charts (recharts si lo usan, o el custom)

Commit: `perf(bundle): lazy load de modales y componentes pesados`.

### Fase 3 — Caché de queries Supabase

En queries que se repiten en la misma request o entre requests cercanos:

```typescript
import { cache } from "react";

export const getPatientWithMeasurements = cache(
  async (supabase: SupabaseClient, patientId: string) => {
    // ...
  }
);
```

Aplica a:
- `getProfessionalById` (se llama en cada page del dashboard)
- `getPatientsActive` (lista de pacientes activos)
- `getAdherenceSummary` (dashboard home)
- `getCockpitKpis` (dashboard home)

Para datos casi-estáticos (catálogo de alimentos, recetas globales), usa `revalidate`:

```typescript
export const revalidate = 3600; // 1 hora
```

Commit: `perf(cache): React.cache + revalidate en queries pesadas del dashboard`.

### Fase 4 — Índices Postgres faltantes

Crea migración `0050_performance_indexes.sql`:

```sql
-- Patients (filtros frecuentes)
create index if not exists idx_patients_professional_archived
  on public.patients(professional_id, archived_at)
  where archived_at is null;

create index if not exists idx_patients_email
  on public.patients(lower(email));

create index if not exists idx_patients_whatsapp
  on public.patients(whatsapp_number);

-- Meal plans (plan vigente del paciente)
create index if not exists idx_meal_plans_patient_current
  on public.meal_plans(patient_id)
  where is_current = true;

-- Measurements (último peso, evolución)
create index if not exists idx_measurements_patient_date
  on public.measurements(patient_id, measured_at desc);

-- Appointments (agenda de hoy)
create index if not exists idx_appointments_professional_date
  on public.appointments(professional_id, scheduled_at);

-- Payments (finanzas del mes)
create index if not exists idx_payments_professional_date
  on public.payments(professional_id, paid_at desc);

-- Portal messages (chat sin leer)
create index if not exists idx_portal_messages_patient_unread
  on public.portal_messages(patient_id, read_at)
  where read_at is null;

-- Agent actions (alertas)
create index if not exists idx_agent_actions_professional_unseen
  on public.agent_actions(professional_id, seen_at)
  where seen_at is null;
```

Documenta en commit. La migración la aplico yo (Bruno) manualmente.

Commit: `perf(db): índices Postgres para queries del dashboard (migración 0050)`.

### Fase 5 — Optimización de imágenes

Busca usos de `<img>` y reemplaza por `next/image`:

```bash
grep -rn "<img " apps/web/app apps/web/components --include="*.tsx"
```

Para cada caso:
```typescript
import Image from "next/image";

<Image src={logoUrl} alt="" width={48} height={48} priority />
```

Importante: `priority` solo en imágenes above-the-fold.

Si hay imágenes externas (Supabase Storage), agregar dominio en `next.config.ts`:
```typescript
images: {
  remotePatterns: [
    {
      protocol: "https",
      hostname: "<tu-proyecto>.supabase.co",
      pathname: "/storage/v1/object/**",
    },
  ],
},
```

Commit: `perf(images): migrar a next/image en componentes con imágenes`.

### Fase 6 — Fuentes

Revisa `apps/web/app/layout.tsx`. Las 4 Google Fonts deben tener:
- `display: "swap"` ✓
- `subsets: ["latin"]` (no cargar cyrillic, greek, etc.)
- `preload: true` para la fuente más usada (Geist).
- `weight` solo los pesos que se usan (revisa cuáles está usando el código actual).

Si Big Shoulders solo se usa en weight 800 y 900, no cargues 500 y 700.

Commit: `perf(fonts): subset y pesos mínimos en las 4 fuentes`.

### Fase 7 — Server Component vs Client Component audit

Revisa archivos con `"use client"`. Para cada uno, valida si realmente necesita ser client:
- Si solo usa state local + onClick → sí necesita.
- Si solo renderiza data y no tiene interactividad → puede ser server.

Casos típicos a revisar:
- Cards de listas (alimentos, recetas, planes).
- Headers con datos.
- Sidebars (la nuestra ya es client por usePathname — OK).

Convertir a server cuando puedas reduce el JS del cliente.

Commit: `perf(rsc): convertir componentes sin interactividad a server`.

### Fase 8 — Configuración Vercel

Verifica `vercel.json` o crear:
```json
{
  "regions": ["iad1"],
  "framework": "nextjs"
}
```

`iad1` (us-east-1, Virginia) es la región más cercana a Perú con baja latencia. Si ya tiene una región configurada, no la cambies.

Commit: `perf(vercel): region iad1 para reducir latencia desde Perú`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Compara el output del build de Fase 1 contra el final. El First Load JS de cada ruta debería bajar 20-40%.

## Reporte final

Actualiza `docs/reports/performance-audit-<fecha>.md` con:
- Tabla "antes/después" del bundle size por ruta.
- Lista de optimizaciones aplicadas con commit hash.
- Pendientes (lo que recomiendas pero no aplicaste por riesgo).
- Recomendación final: si Vercel Pro vale la pena o no.

Commit final: `docs: reporte de optimización de performance`.

=== FIN ===

---

## 📋 Después de que CC termine

1. Aplicar migración `0050_performance_indexes.sql` en Supabase.
2. Push a GitHub.
3. Esperar deploy de Vercel.
4. Test de nuevo:
   - Mismo flujo del diagnóstico anterior (cold + warm).
   - Comparar tiempos.

## ⚠️ Si después de aplicar todo SIGUE lento

Es **cold start del plan Hobby** y la solución única es Vercel Pro ($20/mes).
