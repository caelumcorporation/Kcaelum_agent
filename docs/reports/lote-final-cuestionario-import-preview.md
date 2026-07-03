# Reporte — Lote final (cuestionario + importador + plan preview)

> Fecha: 2026-06-22 · Rama: `main`
> Estado: **3/3 bloques implementados.** typecheck ✓ · lint ✓ (0 errores) ·
> build ✓ · test ✓ (26/26).

Cierre del último lote pendiente del nutri: cuestionario de reporte semanal del
paciente, importador genérico de pacientes y modal de vista previa del plan.

---

## Bloques implementados

| Bloque | Qué entró | Commit |
|---|---|---|
| 1 · Reporte semanal | Wizard de 7 pasos en el portal + Server Action con `sharp` + tab "Reportes" y comparador antes/después en la ficha | `feat(reportes-semanales): wizard del paciente + comparador del nutri` |
| 2 · Importador | Wizard de 4 pasos, parseo CSV/XLSX, presets multi-plataforma, dedup + tag de origen + auditoría | `feat(import): importador genérico de pacientes multi-plataforma + presets` |
| 3 · Plan preview | Modal read-only (macros, comidas, indicaciones, modo deportista) + compartir + editar | `feat(plans): modal de vista previa read-only con compartir y editar` |

---

## Bloque 1 — Cuestionario de reporte semanal

Portado de `forms.brunonutricion.com/v2` siguiendo
`docs/reference/SPEC-cuestionario-reporte-semanal.md`.

**Paciente (portal, sin login — credencial = `portal_token`):**
- `app/p/[slug]/portal/[token]/reporte/page.tsx` — Server Component que valida
  el token con SERVICE CLIENT y hereda el branding del nutri.
- `components/portal/reporte-semanal/wizard.tsx` — wizard de 7 pasos
  (Client Component): modalidad `completo` | `solo_medidas` (omite pasos 4 y 5),
  follow-ups condicionales según opciones negativas, medidas secundarias con
  skip, compresión de fotos client-side (`browser-image-compression`).
- `lib/validation/reporte-semanal.ts` — schema `zod` con refinements
  (peso_min ≤ peso_max; pills de pasos 4/5 obligatorios en `completo`).
- `app/p/[slug]/portal/[token]/reporte/actions.ts` — Server Action: revalida
  con `zod`, exige `periodo` si `gender = female`, calcula `semana_plan`,
  re-codifica fotos con `sharp` (rotate + resize 2000 + JPEG q85, strip EXIF),
  valida MIME por magic bytes, sube al bucket privado `reportes-fotos`, con
  **rollback** del reporte y los objetos si una foto falla.
- Tarjeta "Reporte semanal" en el Home del portal (`portal-app.tsx`).

**Nutri (dashboard):**
- Tab "Reportes" en la ficha (`reportes-panel.tsx`): lista cronológica + modal
  de detalle con fotos firmadas (signed URLs en batch, TTL 1 h) e índices
  ICC/ICT/IMC.
- Comparador antes/después en
  `dashboard/patients/[id]/reportes/compare/page.tsx`: selección de 2 reportes
  (default último vs anterior), fotos emparejadas por ángulo y tabla de deltas
  con bandas de referencia.
- `lib/reportes/display.ts` — etiquetas + cálculo de índices (compartido).

## Bloque 2 — Importador genérico de pacientes

- `dashboard/patients/import/page.tsx` + `import-wizard.tsx` — wizard de 4
  pasos (origen → archivo → mapeo → preview/confirmación).
- `import/actions.ts` — `parseImportFile` (CSV con `papaparse`, XLSX/XLS con
  `xlsx`; máx 5 MB / 500 filas) e `importPatients` (validación, dedup por
  email/WhatsApp configurable y dentro del lote, tag automático
  "Migrado · <Plataforma>", registro en `patient_imports`).
- `lib/import/presets.ts` — presets para Almendra / Fitia / Nutrium + genéricos,
  auto-detección de columnas por regex y normalizadores de sexo, objetivo,
  números (coma/punto) y fechas (DD/MM/YYYY, ISO, serial Excel).
- Botón "Importar" junto a "Nuevo paciente".

## Bloque 3 — Modal de vista previa del plan

- `components/dashboard/plans/plan-preview-modal.tsx` — modal read-only que
  carga datos vía `app/api/plans/[planId]/preview/route.ts` (auth por RLS):
  macros, comidas con gramaje, indicaciones clínicas y sección "Modo
  deportista" colapsable (módulos jsonb no vacíos).
- Footer: "Compartir link público" (copia `${APP_URL}/plan/<token>`, genera el
  token on-demand vía `lib/plans/share-url.ts` si no existe, feedback
  "Copiado") y "Editar este plan".
- `plan-preview-button.tsx` — botón "ojo" reutilizable; integrado en la lista
  global de planes (overlay por card) y en el tab "Planes" de la ficha.

---

## Migración nueva

- `0049_import_history.sql` — tabla `patient_imports` (RLS por profesional) +
  columnas `imported_from` / `imported_at` en `patients`. **Aplicar en
  Supabase.** (`0046_reportes_semanales.sql` ya estaba aplicada.)

---

## Desviaciones del prompt (decisiones)

- **`zod` no estaba instalado** (el repo validaba a mano). Se agregó como
  dependencia, usado en cliente + servidor. También se agregaron `sharp`
  (server, marcado en `serverExternalPackages`), `browser-image-compression`,
  `papaparse`, `xlsx` y `@types/papaparse`.
- **No hay librería de toast** (`sonner`). El feedback "Copiado" del botón de
  compartir se resuelve inline en el propio botón.
- **`patients` no tiene `fecha_inicio`**: `semana_plan` se calcula desde el
  `start_date` del plan más antiguo del paciente, con fallback a `created_at`.
- El **WIP de `appointments`** (sin commitear al iniciar el lote) se dejó
  intacto; este lote no lo tocó.

---

## Pendientes (🟡)

- 🟡 **Aplicar `0049_import_history.sql`** en Supabase (SQL Editor).
- 🟡 **Smoke test manual**: portal → reporte semanal con 3 fotos → ver en la
  ficha y en el comparador; importar un Excel de prueba; abrir el modal de
  preview de un plan y copiar el link.
- 🟡 **Borrador localStorage del wizard** (autosave de solo campos, sin
  tokens) — descrito en el SPEC §5, no implementado en este lote.
- 🟡 **Slider de comparación de fotos** (overlay arrastrable) — el comparador
  hoy muestra las fotos lado a lado.
- 🟡 El importador **re-parsea desde el cliente** (round-trip de filas ≤ 500);
  para archivos grandes convendría subir a Storage y parsear server-side.

## Próximos pasos sugeridos

1. Aplicar la migración y correr el smoke test del checklist de arriba.
2. Verificar el deploy en Vercel (las nuevas rutas y `sharp` como external).
3. Wiring de Daily Coach desde la UI (sigue pendiente, fuera de este lote).
