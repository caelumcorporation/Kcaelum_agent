# Estrategia de testing — qué se testea y qué no

## Qué testeamos hoy (Vitest)

- **Cálculos puros** (`lib/*` sin dependencias externas):
  - `lib/adherence/summary.ts` — `calculateAdherence`.
  - `lib/adherence/adaptive.ts` — `suggestCalorieAdjustment`.
  - `lib/somatotype.ts` — `calculateSomatotype`.
  - `lib/errors.ts` — `friendlyDbError`.
- Total actual: 26 specs, 4 archivos.

## Qué NO testeamos todavía y por qué

- **Server Actions completos** (`createPatient`, `generateAndSavePlan`,
  `updatePlanContents`, etc.) — requieren mockear:
  - `next/headers` (cookies),
  - `next/navigation` (redirect, revalidatePath),
  - cliente Supabase entero (chained query builder, RLS, errores),
  - el cliente Anthropic en el caso del Plan Generator.

  Hacerlo bien implica una capa de mocks no trivial (con `vi.mock` por
  módulo) que terminaría siendo más código de plomería que de tests. La
  decisión fue postergar hasta que aparezca el primer bug que tests
  unitarios hubieran prevenido (o cuando se introduzca Playwright para
  tests E2E reales, que dan más confianza para este tipo de flujo).

- **Componentes React** — no testeamos JSX por ahora. La mayoría son
  Server Components y los Client Components son thin wrappers de inputs.

## Cuándo extender

- Si un cálculo puro nuevo se agrega, agregar test al mismo tiempo.
- Si un Server Action concentra mucha lógica de validación, mover esa
  lógica a una función pura en `lib/` y testear ahí.

## Cómo correr

```bash
pnpm --filter @plataforma-nutri/web test         # single run
pnpm --filter @plataforma-nutri/web test:watch   # watch mode
```
