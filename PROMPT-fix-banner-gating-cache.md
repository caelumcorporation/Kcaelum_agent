# Fix banner gating cacheado (mini-lote rápido)

> **Cómo usar:**
> 1. Árbol limpio.
> 2. `claude --dangerously-skip-permissions`.
> 3. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 4. Estimado: 5-10 min.

---

=== PEGAR DESDE AQUÍ ===

Modo turbo. Castellano peruano neutro, sin voseo (no "hacé", "tenés", "andá", "decime", "fijate").

## Problema confirmado

El banner amarillo `<MigrationBanner />` en el dashboard sigue mostrando "Hay una migración pendiente · 0037 · tags de pacientes" en producción aunque TODAS las migraciones (0028, 0032, 0033, 0036, 0037, 0038, 0039, 0040, 0042) están aplicadas en Supabase.

Verificado con SQL: las 9 tablas/columnas que el gating chequea existen y son accesibles. El problema es 100% caché del SSR de Vercel.

## Fix

### 1. Eliminar el wrapper `cache()` de React en el gating

En `apps/web/lib/db/check-migrations.ts`:

Actualmente:
```typescript
import { cache } from "react";
// ...
export const verifyRequiredColumns = cache(
  async (supabase: SupabaseServerClient): Promise<MissingMigration[]> => {
    // ...
  }
);
```

Cambiar a:
```typescript
// Sin cache() — el gating debe ejecutarse en cada request para detectar
// migraciones recién aplicadas sin esperar a un nuevo deploy.
export async function verifyRequiredColumns(
  supabase: SupabaseServerClient
): Promise<MissingMigration[]> {
  // ...
}
```

### 2. Forzar dynamic rendering en el layout del dashboard

En `apps/web/app/(dashboard)/layout.tsx` (o donde se renderice el `<MigrationBanner />`):

Agrega arriba (junto a los otros exports):
```typescript
export const dynamic = "force-dynamic";
export const revalidate = 0;
```

Si ya existe `export const dynamic = "force-dynamic"` (porque el layout depende de cookies de auth), entonces solo agregá `export const revalidate = 0;`.

### 3. Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde.

### 4. Commit + push

Un solo commit:
```
fix(gating): banner de migraciones se refresca en cada request

Antes el gating estaba envuelto en cache() de React, lo que causaba que el
banner siguiera mostrando "migración pendiente" después de aplicar la
migración en Supabase hasta que se redepoyase la app.
```

=== FIN ===

---

## 📋 Después de que CC termine

1. Push (CC ya lo hace).
2. Esperar deploy Vercel (3-4 min).
3. Abrir `nutricion.kcaelum.com/dashboard` en incógnito.
4. El banner debe desaparecer.

⏱️ **Estimado total: 10-15 min** (CC 5-10 min + deploy 3-4 min).
