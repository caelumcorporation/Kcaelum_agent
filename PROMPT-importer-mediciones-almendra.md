# Prompt para Claude Code — Importer de mediciones desde Almendra (Fase 1: pega-tabla)

> **Cómo usar:** abre Claude Code en un **worktree nuevo** (NO en el repo
> principal, donde ya hay otra instancia trabajando el Lote 1):
>
> ```bash
> cd /c/Users/bruno/plataforma-nutri
> git fetch origin
> git worktree add ../plataforma-nutri-importer main
> cd ../plataforma-nutri-importer
> claude --dangerously-skip-permissions
> ```
>
> Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano peruano neutro, sin voseo**. Sigue siempre `CLAUDE.md` y `/docs/`. Lee primero `CLAUDE.md` y `docs/architecture.md`.

## ⚠️ Restricción de paralelismo (CRÍTICO)

Otra instancia de Claude Code está trabajando el **Lote 1 (consulta + plan + deportistas)** sobre un worktree distinto, pero **toca archivos que podrían colisionar al mergear**. No los toques bajo ninguna circunstancia:

- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx` (la página existente de mediciones — esta tarea NO la modifica, solo agrega una subruta hermana)
- `apps/web/components/dashboard/consultations/**`
- `apps/web/components/dashboard/athlete/**`
- `apps/web/components/dashboard/plan-editor.tsx`
- `apps/web/components/dashboard/patients/antropometria-snapshot.tsx`
- `apps/web/lib/anthropometry/**`
- `apps/web/lib/plans/**`

Al commitear, agrega solo archivos de esta tarea con rutas específicas (NO `git add .`).

## Contexto y objetivo

Bruno está migrando sus pacientes desde **Almendra** (competidor SaaS de nutrición) a Kcaelum. Almendra no tiene export oficial de mediciones a CSV/XLSX, pero su ficha del paciente muestra una tabla HTML con todo el histórico de mediciones (Fecha + 30 columnas anatómicas + derivadas).

Solución de Fase 1: el nutri abre la ficha del paciente en Almendra, selecciona la tabla con Ctrl+A, copia con Ctrl+C, y pega en un nuevo formulario de Kcaelum que parsea el texto pegado (formato TSV — tab-separated values, así llega cuando se copia una tabla HTML) y crea filas en `public.measurements` linkeadas al paciente Kcaelum correspondiente.

**Resultado esperado**: el nutri pega la tabla, ve un preview de qué se va a importar, confirma, y queda con todas las mediciones históricas migradas. Sin pedir API key de Almendra, sin scraping, sin export oficial.

Estado actual relevante:
- `public.measurements` ya tiene TODAS las columnas necesarias (creadas en migraciones 0001 + 0009 + 0017 + 0057). NO se necesita migración nueva.
- Existe ya `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx` con el form de creación manual de mediciones — NO lo toques. Esta tarea solo agrega un sibling.
- RLS en `measurements` ya filtra por `professional_id` del nutri logueado vía relación con `patients` (ver políticas en `0001_initial_schema.sql`).

## Mapeo Almendra → Kcaelum (CANÓNICO)

Las **17 columnas que importamos**. El resto de columnas que Almendra muestra (Índice cintura-cadera, Peso ideal, IMC, Masa libre de grasa, Agua corporal total, etc.) son **derivadas calculadas** y Kcaelum las recalcula al vuelo, así que **se ignoran** silenciosamente al parsear.

| Almendra (header copiado) | Columna Kcaelum en `measurements` |
|---|---|
| `Fecha` | `measured_at` (parsea DD/MM/YYYY → ISO date) |
| `Peso (kg)` | `weight_kg` |
| `Porcentaje de grasa (%)` | `body_fat_percent` |
| `Masa magra (kg)` | `muscle_mass_kg` |
| `Perímetro de la cintura (cm)` | `waist_cm` |
| `Perímetro de la cadera (cm)` | `hip_cm` |
| `Perímetro del brazo relajado (cm)` | `arm_cm` |
| `Perímetro del brazo en flexión (cm)` | `biceps_flexed_cm` |
| `Perímetro medio del muslo (cm)` | `thigh_cm` |
| `Pliegue Cutáneo subescapular (mm)` | `subscapular_skinfold_mm` |
| `Pliegue Cutáneo tricipital (mm)` | `triceps_skinfold_mm` |
| `Pliegue Cutáneo bicipital (mm)` | `biceps_skinfold_mm` |
| `Pliegue Cutáneo abdominal (mm)` | `abdominal_skinfold_mm` |
| `Pliegue Cutáneo supraespinal (mm)` | `supraspinal_skinfold_mm` |
| `Pliegue Cutáneo de muslo anterior (mm)` | `thigh_skinfold_mm` |
| `Pliegue Cutáneo de la Pierna (mm)` | `calf_skinfold_mm` |
| `Pliegue Cutáneo de cresta iliaca (mm)` | `suprailiac_skinfold_mm` |

**Reglas del parser de headers**: normaliza cada header copiado bajando a minúsculas, removiendo acentos (NFKD + strip combining marks), removiendo el sufijo de unidad entre paréntesis (`(mm)`, `(cm)`, `(%)`, `(kg)`), y trim. Después matchea contra el diccionario canónico (también normalizado). Headers no reconocidos se ignoran silenciosamente (son derivadas calculadas). Reporta al usuario cuántas columnas se mapearon y cuántas se ignoraron.

**Reglas del parser de celdas**:
- Celda vacía o solo whitespace → `null`.
- Números: acepta tanto coma como punto decimal (`11,69` y `11.69` ambos válidos). `parseFloat` después de reemplazar coma por punto.
- Fechas: formato Almendra es `DD/MM/YYYY`. Parsea estricto. Si una fila no tiene fecha válida → se descarta esa fila (con warning en el reporte).
- Filas completamente vacías (todas las celdas null excepto fecha) → se descartan.

## Qué construir

### 1. Página `/dashboard/patients/[id]/measurements/import-from-almendra`

Crea **archivos nuevos**, NO modifiques los existentes:

- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/page.tsx` (Server Component)
- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/actions.ts` (Server Actions con `"use server"`)
- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/import-form.tsx` (Client Component con `"use client"`)
- `apps/web/lib/import/almendra-measurements.ts` (parser puro, sin imports de Next/Supabase — para que sea testeable)

La página:
- Header con título "Importar mediciones desde Almendra" + breadcrumb a la ficha del paciente.
- Card con instrucciones cortas: "1) Abre tu paciente en Almendra → ficha completa → scroll hasta la tabla de mediciones. 2) Click en cualquier celda de la tabla, luego Ctrl+A para seleccionar toda la tabla, luego Ctrl+C. 3) Pega abajo (Ctrl+V) y haz click en Previsualizar."
- Componente `<ImportForm patientId={patientId} patientName={patient.full_name} />` que tiene:
  - Textarea grande (8-12 rows, `font-mono text-xs`, monoespaciada para que el usuario vea las columnas alineadas).
  - Botón "Previsualizar".
  - Sin submit directo a BD desde la primera vista — siempre pasa por preview.

Estilo: usa los componentes existentes en `apps/web/components/ui/` (`Card`, `Button`, `Textarea`). Sigue el sistema visual v8 (ver `docs/design-system.md`).

### 2. Parser puro en `lib/import/almendra-measurements.ts`

Exporta:

```typescript
export type ParsedRow = {
  measured_at: string; // ISO date YYYY-MM-DD
  values: Partial<Record<KcaelumColumn, number | null>>;
  warnings: string[]; // ej. "celda 'Peso (kg)' no es número válido: 'abc'"
};

export type ParseResult = {
  rows: ParsedRow[];
  mappedHeaders: { almendra: string; kcaelum: string }[];
  ignoredHeaders: string[];
  skippedRows: { rawLine: string; reason: string }[];
};

export function parseAlmendraPaste(rawText: string): ParseResult;
```

Donde `KcaelumColumn` es un union type con las 16 columnas mapeadas (ver tabla arriba, excluyendo `measured_at` que va aparte).

El parser:
1. Splittea por newlines (acepta `\r\n`, `\n`, `\r`).
2. Detecta headers (primera línea no vacía).
3. Splittea cada línea por tabs (`\t`).
4. Normaliza headers (lowercase, sin acentos, sin sufijo de unidad, trim).
5. Construye mapeo header-index → kcaelum-column.
6. Para cada fila de data: parsea celdas, valida fecha, ensambla `ParsedRow`.
7. Devuelve `ParseResult` con resumen.

Importante: si la primera línea NO tiene "fecha" (sin acentos), asume que el usuario pegó SIN header. En ese caso devuelve `skippedRows` con error claro: "No se detectó la columna 'Fecha' en la primera línea. Copia la tabla incluyendo el header."

### 3. Server Action `previewImport(patientId, rawText)`

En `actions.ts`:

```typescript
export async function previewImport(
  patientId: string,
  rawText: string,
): Promise<{
  ok: true;
  preview: ParsedRow[];
  mappedHeaders: { almendra: string; kcaelum: string }[];
  ignoredHeaders: string[];
  skippedRows: { rawLine: string; reason: string }[];
  duplicates: string[]; // fechas (ISO) que ya existen en BD para este paciente
} | { ok: false; error: string }>;
```

- Llama `parseAlmendraPaste`.
- Valida que el `patient_id` pertenece al `professional_id` del usuario logueado (consulta a `patients` con RLS aplica automáticamente — si no devuelve fila, return `{ ok: false, error: "Paciente no encontrado" }`).
- Para cada `measured_at` parseado, query `measurements` filtrando por `patient_id` + `measured_at` para detectar duplicados. Devuelve la lista de fechas duplicadas (no las inserta).

### 4. Server Action `confirmImport(patientId, rows, skipDuplicates)`

```typescript
export async function confirmImport(
  patientId: string,
  rows: ParsedRow[],
  skipDuplicates: boolean,
): Promise<{
  ok: true;
  inserted: number;
  skipped: number;
} | { ok: false; error: string }>;
```

- Re-valida ownership del paciente (RLS).
- Si `skipDuplicates`, filtra rows cuya `measured_at` ya existe.
- Si NO `skipDuplicates`, hace upsert por (`patient_id`, `measured_at`) sobrescribiendo.
- Inserta en batch (usa `.insert([...])` de Supabase con array). Si falla por un row, reporta cuál y cuántos se insertaron antes.
- `revalidatePath('/dashboard/patients/' + patientId + '/measurements')` al final.
- Devuelve `{ ok: true, inserted: N, skipped: M }`.

### 5. UI del Preview en `import-form.tsx`

Después de click "Previsualizar":
- Muestra resumen: "X mediciones detectadas, Y columnas mapeadas, Z columnas ignoradas (derivadas), W duplicadas con fechas que ya existen en BD".
- Tabla preview con las primeras 10 filas: columna `Fecha` + columnas mapeadas con sus valores. Las filas duplicadas marcadas con badge "Ya existe".
- Si hay `ignoredHeaders`, mostrar collapsible "Columnas ignoradas (derivadas, Kcaelum las calcula automáticamente)" con la lista.
- Si hay `skippedRows`, mostrar Alert rojo con el listado y razón.
- 2 botones:
  - **Confirmar e importar** (verde, primario) — llama `confirmImport(patientId, rows, skipDuplicates=true)`.
  - Junto a él, checkbox **"Sobrescribir duplicados"** que cambia el flag a `false`.
  - **Cancelar y editar** — vuelve a mostrar el textarea.

Después de confirmar:
- Toast verde "✓ N mediciones importadas".
- Redirect a `/dashboard/patients/[id]/measurements`.

### 6. Link de acceso

Agrega un botón **"Importar desde Almendra"** en la página existente `/dashboard/patients/[id]/measurements` ─ pero **NO toques esa página** (regla de paralelismo). En su lugar, hazlo así:

- Crea un componente nuevo `apps/web/components/dashboard/patients/import-from-almendra-button.tsx` (Client Component) que sea un simple `<Link href={'/dashboard/patients/' + patientId + '/measurements/import-from-almendra'}>` con estilo de botón secundario.
- NO insertes ese botón en `measurements/page.tsx` ahora. Déjalo listo en `components/` y agrega una nota en el reporte final: "El botón `<ImportFromAlmendraButton />` está creado pero pendiente de insertar en `measurements/page.tsx` cuando se mergee el Lote 1 (evita conflicto con la otra rama)."

## Migraciones (NO aplica)

Esta tarea NO necesita migración. Todas las columnas de `measurements` ya existen en producción (migraciones 0001, 0009, 0017, 0057 ya aplicadas).

Confirma esto leyendo `supabase/migrations/0001_initial_schema.sql`, `0009_anthropometry_fields.sql`, `0017_bone_diameters_for_somatotype.sql`, `0057_isak_extra_skinfolds.sql`. Si por algún motivo alguna columna de la tabla canónica no existe en BD, **PARA** y avísame antes de seguir.

## Cosas que NO debes hacer

- NO toques `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx` (lo está tocando el Lote 1).
- NO toques nada bajo `apps/web/components/dashboard/consultations/`, `athlete/`, `plan-editor.tsx`, `antropometria-snapshot.tsx`, `lib/anthropometry/`, `lib/plans/`.
- NO uses `git add .` ni `git add -A`. Solo `git add <archivos específicos>`.
- NO envuelvas `redirect()` de `next/navigation` en try/catch (lanza `NEXT_REDIRECT` a propósito).
- NO uses `<img>`, usa `next/image`.
- NO escribas migraciones (no son necesarias).
- NO bypassees RLS con service-role en esta feature — usa el cliente Supabase del usuario logueado (`createClient(cookies())`), las inserciones tienen que pasar las policies de `measurements`.
- NO insertes valores cuando son `null` con valor `0` ni viceversa. Una celda vacía es `null`, no cero.

## Verificación (antes de decir que terminaste)

1. `pnpm typecheck` pasa sin errores en TODO el monorepo.
2. `pnpm lint` sin errores nuevos.
3. `pnpm --filter web build` compila.
4. **Prueba manual end-to-end** con esta tabla de ejemplo (copia y pega exacto en el textarea, incluye tabs reales):

```
Fecha	Pliegue Cutáneo subescapular (mm)	Pliegue Cutáneo tricipital (mm)	Pliegue Cutáneo bicipital (mm)	Pliegue Cutáneo abdominal (mm)	Pliegue Cutáneo supraespinal (mm)	Pliegue Cutáneo de muslo anterior (mm)	Porcentaje de grasa (%)	Porcentaje de masa magra (%)	Pliegue Cutáneo de la Pierna (mm)	Pliegue Cutáneo de cresta iliaca (mm)	Perímetro de la cintura (cm)	Perímetro de la cadera (cm)	Índice cintura-cadera	Perímetro del brazo relajado (cm)	Perímetro del brazo en flexión (cm)	Altura (cm)	Peso ideal (kg)	Índice cintura-altura	Peso corregido (kg)	Índice de masa corporal	Masa libre de grasa (kg)	Masa grasa (kg)	Masa magra (kg)	Masa residual (kg)	Agua corporal total (kg)	Peso (kg)	Porcentaje de masa libre de grasa (%)	Porcentaje de agua corporal (%)	Porcentaje de masa residual (%)	Perímetro medio del muslo (cm)
23/06/2026	18	6	4	25	17	11	11,69	88,31	8	10	88	95		32	34	170	65	0,517	86	29,8	76	10	60	16	44	86	88,4	51,2	18,6	48
02/06/2026	19	6	5	25	19	11	12,08	87,92	8	10	88	95		32	34	170	65	0,517	86,05	29,8	75,7	10,4	60	16	44	86,05	87,9	51,2	18,6	48
```

Resultado esperado de esa prueba:
- 2 filas detectadas, ambas válidas.
- 17 columnas mapeadas (las del diccionario), 14 ignoradas (derivadas).
- 0 duplicadas (paciente nuevo).
- Después de confirmar: 2 filas insertadas en `measurements` con `measured_at = 2026-06-23` y `2026-06-02`, todos los pliegues + perímetros + body_fat_percent + muscle_mass_kg + weight_kg poblados.

5. **Prueba edge case 1**: Pegar texto vacío → mostrar error claro, no crashear.
6. **Prueba edge case 2**: Pegar tabla sin header (solo data) → mostrar error "No se detectó la columna 'Fecha' en la primera línea".
7. **Prueba edge case 3**: Pegar dos filas con la misma fecha → la segunda se debería marcar como duplicada en el preview (incluso entre filas del mismo paste, no solo contra BD). Si va a ser muy complejo manejar duplicados intra-paste, simplemente reporta esto como pendiente y dedup solo contra BD.
8. Después del import exitoso, verifica que `/dashboard/patients/[id]/measurements` muestre las mediciones importadas en su lista existente (sin tocar esa página — solo confirmá que se ven).
9. Muéstrame el diff de los archivos nuevos creados y el reporte final.

## Reporte final

Crea `docs/reports/importer-almendra-fase1.md` con:
- Lista de archivos nuevos creados.
- Diccionario de mapeo final (puede ser copia de la tabla de arriba).
- Resultados de las pruebas (1-8).
- Pendiente operativo: insertar `<ImportFromAlmendraButton />` en `measurements/page.tsx` después del merge del Lote 1 (sino aviso conflicto).
- Cualquier limitación conocida descubierta durante la implementación.

Commit final: `feat(import): importer Fase 1 pega-tabla Almendra → measurements (17 cols mapeadas)`.

=== FIN ===
