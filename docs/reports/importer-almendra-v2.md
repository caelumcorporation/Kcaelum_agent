# Importer Almendra v2 — wizard de 6 secciones

Amplía el Importer Fase 1 (solo mediciones) a un **wizard de 6 secciones** con
área de pegado independiente por sección. El nutri copia cada bloque de Almendra
(Ctrl+A → Ctrl+C), lo pega, previsualiza y confirma. Puede saltar las secciones
que no tenga. Migración completa de un paciente en ~5-10 min.

Ruta nueva: **`/dashboard/patients/[id]/import-from-almendra`** (la de Fase 1,
`…/measurements/import-from-almendra`, queda viva por compatibilidad).

## Archivos nuevos

### Parsers puros (testeables, sin Next/Supabase) — `apps/web/lib/import/almendra/`
- `types.ts` — `ParseResult<T>` + helpers compartidos (`normalizeLabel`,
  `splitKeyValue`, `parseDdMmYyyy`, `parseFirstNumber`, …).
- `measurements.ts` — **re-export** del parser Fase 1 (`almendra-measurements.ts`).
- `personal-data.ts` — datos personales → columnas de `patients`.
- `goals.ts` — objetivos → `goal` (texto compuesto) + `target_weight_kg`.
- `health-conditions.ts` — texto libre → nota.
- `food-preferences.ts` — texto libre → nota.
- `meal-plan.ts` — grilla de comidas → `meal_plans` + `meals`.

### Server actions + UI — `apps/web/app/(dashboard)/dashboard/patients/[id]/import-from-almendra/`
- `actions.ts` — server actions de cada sección (RLS del usuario, verifican
  ownership, devuelven `{ok,...}` sin throw).
- `page.tsx` — Server Component; trae valores actuales para el diff.
- `wizard.tsx` — orquestador acordeón + resumen de progreso.
- `wizard-shared.tsx` — `SectionShell`, `StatusBadge`, `ParseDetail`,
  `InlineError`, tipos compartidos.
- `section-personal.tsx` — diff con checkboxes por campo.
- `section-measurements.tsx` — reusa actions Fase 1, sin navegar.
- `section-goals.tsx`, `section-text-note.tsx` (salud + preferencias),
  `section-meal-plan.tsx`.

### Botón de acceso (NO insertado en ninguna página)
- `apps/web/components/dashboard/patients/import-from-almendra-full-button.tsx`

## Las 6 secciones y sus mapeos

| # | Sección | Parser → | Tablas afectadas |
|---|---|---|---|
| 1 | Datos personales | key-value tolerante | `patients` (update) + `patient_notes` (país) |
| 2 | Mediciones | TSV Fase 1 (reuso) | `measurements` (insert/overwrite) |
| 3 | Objetivos | key-value | `patients.goal`, `patients.target_weight_kg` |
| 4 | Condiciones de salud | texto libre | `patient_notes` (1 nota) |
| 5 | Preferencias alimentarias | texto libre | `patient_notes` (1 nota) |
| 6 | Plan alimenticio | grilla de comidas | `meal_plans` + `meals` |

### Sección 1 · Datos personales → `patients`
| Almendra | Columna |
|---|---|
| Nombre + Apellido | `full_name` |
| Sexo (Hombre/Mujer/Otro) | `gender` (`male`/`female`/`other`) |
| Fecha de nacimiento (DD/MM/AAAA) | `birth_date` (ISO) |
| Estado civil | `civil_status` (soltero/casado/conviviente/divorciado/viudo/otro) |
| N° Documento | `document_number` + `document_type` (8 díg.→`dni`, 9→`ce`, alfanum.→`passport`) |
| Ocupación | `occupation` |
| Teléfono | `whatsapp_number` (E.164; 9 díg. móviles → `+51…`) |
| Email | `email` (lowercase) |
| País de residencia | *(sin columna)* → nota en `patient_notes` |

Diff con checkbox por campo: marcado por defecto si la columna está **vacía** en
BD; desmarcado si ya tiene valor (no pisa lo llenado a mano).

### Sección 3 · Objetivos
`goal` recibe un texto compuesto (`objetivo · Plazo: X · Motivación: N/10 ·
comentarios`); `target_weight_kg` la columna numérica. No existe
`motivation_score` → la motivación va dentro del texto de `goal`.

### Secciones 4 y 5 · notas estructuradas
`patient_notes` solo tiene `body` (sin `title`/`category`): el título y la fecha
de migración van como primeras líneas del cuerpo
(`"<Título>\nMigrado de Almendra el DD/MM/AAAA\n\n<contenido>"`).

### Sección 6 · Plan alimenticio
Crea `meal_plans` (`title`, `start_date` hoy, `end_date` +30 días, `active`,
`format='flexible'`) + un `meals` por comida con `meal_type` mapeado
(desayuno→`breakfast`, media mañana→`morning_snack`, almuerzo/comida→`lunch`,
media tarde/merienda/lonche→`afternoon_snack`, cena→`dinner`, antes de
dormir/recena→`evening_snack`). `meals` no tiene columna de hora: el horario
detectado se antepone a `description` (`"Horario: 7:00 am"`). Los ítems se
guardan como **texto** (`- item`), sin match contra el catálogo (Fase 3).
La action devuelve el `planId` para el enlace "Ver plan".

## Verificación
- `pnpm typecheck` (monorepo) ✅
- `pnpm --filter web lint` ✅ (0 errores; warnings preexistentes en otros archivos)
- `pnpm --filter web build` ✅ (ruta `/dashboard/patients/[id]/import-from-almendra` en el manifiesto)
- Test runtime de los parsers (tsx): datos personales, objetivos, plan y salud
  parsean correctamente. Se detectó y corrigió un bug del normalizador de
  etiquetas (regex `n[°ºo]` sin anclar comía la "o" de "nombre"/"teléfono").
- Verificado que **ningún archivo prohibido** (Lotes 1 y 6) fue tocado.

## Pendientes operativos
- **Insertar el botón de acceso** en el `PageHeader` del perfil de paciente
  cuando mergee el Lote 1 (la página está bloqueada por paralelismo). Snippet:
  ```tsx
  import { ImportFromAlmendraFullButton } from "@/components/dashboard/patients/import-from-almendra-full-button";
  // …en el slot actions del PageHeader:
  <ImportFromAlmendraFullButton patientId={patient.id} />
  ```
- **Match automático contra el catálogo de alimentos** en la Sección 6: agendar
  Fase 3 si Bruno lo necesita (hoy el plan queda como texto descriptivo).
- **Campos de estilo de vida estructurados** (grupo sanguíneo, cirugías,
  embarazo): pendiente el Bloque B.5 del `PROMPT-INDICE-MAESTRO.md` si se
  requiere guardarlos como columnas en vez de notas.

## Limitaciones conocidas
- El parser del plan alimenticio es **best-effort** sobre texto plano; formatos
  exóticos de Almendra pueden requerir ajuste (el "Ver detalle de parseo"
  muestra el JSON + líneas ignoradas para depurar en sitio).
- **Condiciones de salud** y **preferencias alimentarias** se guardan como
  notas (no como datos estructurados) por falta de tablas dedicadas.
- El parseo de cantidad/unidad/alimento en los ítems del plan es solo para el
  preview; en BD se guarda el texto crudo del ítem.
