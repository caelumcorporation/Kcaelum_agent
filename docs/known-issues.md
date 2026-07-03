# Issues conocidos

Registro de problemas detectados (especialmente por los smoke tests). Si un
smoke test falla, documenta aquí el síntoma, la causa probable y el workaround.

## Plan Generator IA (`scripts/smoke-test-plan-pdf.ts`)

- **Smoke test 2026-06-21**: `generatePlan` devuelve estructura **válida**
  (título, 4 comidas, 1600 kcal). ✅ Pipeline OK.
- **Sin `ANTHROPIC_API_KEY`**: cae al stub local (`source="stub"`). Para probar
  la generación REAL con Anthropic, agregar `ANTHROPIC_API_KEY` a
  `apps/web/.env.local` y volver a correr.

### Cómo correr el script (resuelve workspace + JSX + env):

```bash
NODE_PATH="$(pwd)/apps/web/node_modules" \
  npx tsx --tsconfig scripts/tsconfig.json --env-file=apps/web/.env.local \
  scripts/smoke-test-plan-pdf.ts
```

## PDF (`@react-pdf/renderer`)

- **Fuentes**: el PDF usa Cormorant Garamond + Inter registradas vía
  `Font.register`. **No** cambiar a builtins (Times-Roman/Helvetica) — hay
  historial de bugs de layout.
- **🟡 Render del PDF en el smoke script standalone falla** con
  "A React Element from an older version of React was rendered" /
  "Cannot read properties of null". Causa: correr el componente `plan-pdf.tsx`
  (React 19 + jsx automático en Next) bajo `tsx` mezcla copias/runtime de React
  con el reconciler de `@react-pdf`. **NO es un bug de la app**: el
  `next build` compila el componente y la ruta `/api/plans/[planId]/pdf`
  renderiza bien en producción. Para smoke del PDF real, usar el endpoint con
  el server levantado (ver `docs/smoke-test-checklist.md` paso 5).

## Otros

- (Vacío.)
