# Importador de mediciones desde Almendra — Fase 1 (pega-tabla)

> Migra el histórico de mediciones de un paciente desde Almendra a Kcaelum
> pegando la tabla copiada de la ficha (Ctrl+A → Ctrl+C → Ctrl+V). Sin API key,
> sin scraping, sin export oficial. Fecha de entrega: 2026-06-23.

---

## 1. Archivos nuevos creados

| Archivo | Rol |
|---|---|
| `apps/web/lib/import/almendra-measurements.ts` | Parser puro (sin Next/Supabase). Convierte el TSV pegado en `ParsedRow[]`. Testeable de forma aislada. |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/page.tsx` | Server Component: header, instrucciones y montaje del form. |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/actions.ts` | Server Actions `previewImport` y `confirmImport`. RLS aplicada vía cliente del usuario logueado. |
| `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/import-from-almendra/import-form.tsx` | Client Component: textarea → preview → confirmación, toast y redirect. |
| `apps/web/components/dashboard/patients/import-from-almendra-button.tsx` | Botón secundario de acceso a la importación (creado, **pendiente de insertar** — ver §4). |
| `docs/reports/importer-almendra-fase1.md` | Este reporte. |

**No se tocó** ningún archivo del Lote 1 ni `measurements/page.tsx`. **No se creó
ninguna migración**: todas las columnas destino ya existen en producción
(`0001` básicas, `0009` pliegues + `thigh_cm`, `0017` `biceps_flexed_cm`).

---

## 2. Diccionario de mapeo Almendra → Kcaelum (canónico)

17 columnas importadas (`measured_at` + 16 valores). El resto de columnas de
Almendra son derivadas calculadas y Kcaelum las recalcula al vuelo, así que se
ignoran en silencio.

| Almendra (header copiado) | Columna Kcaelum |
|---|---|
| Fecha | `measured_at` (DD/MM/YYYY → ISO) |
| Peso (kg) | `weight_kg` |
| Porcentaje de grasa (%) | `body_fat_percent` |
| Masa magra (kg) | `muscle_mass_kg` |
| Perímetro de la cintura (cm) | `waist_cm` |
| Perímetro de la cadera (cm) | `hip_cm` |
| Perímetro del brazo relajado (cm) | `arm_cm` |
| Perímetro del brazo en flexión (cm) | `biceps_flexed_cm` |
| Perímetro medio del muslo (cm) | `thigh_cm` |
| Pliegue Cutáneo subescapular (mm) | `subscapular_skinfold_mm` |
| Pliegue Cutáneo tricipital (mm) | `triceps_skinfold_mm` |
| Pliegue Cutáneo bicipital (mm) | `biceps_skinfold_mm` |
| Pliegue Cutáneo abdominal (mm) | `abdominal_skinfold_mm` |
| Pliegue Cutáneo supraespinal (mm) | `supraspinal_skinfold_mm` |
| Pliegue Cutáneo de muslo anterior (mm) | `thigh_skinfold_mm` |
| Pliegue Cutáneo de la Pierna (mm) | `calf_skinfold_mm` |
| Pliegue Cutáneo de cresta iliaca (mm) | `suprailiac_skinfold_mm` |

**Normalización de headers:** `NFKD` + strip de marcas combinantes (acentos),
minúsculas, remoción del sufijo de unidad entre paréntesis al final, colapso de
espacios, `trim`. Luego match exacto contra el diccionario (también normalizado).
Headers no reconocidos se ignoran en silencio.

**Reglas de celdas:** vacía/whitespace → `null` (nunca `0`); números con coma o
punto decimal (`11,69` y `11.69` válidos); fecha estricta DD/MM/YYYY con
validación de calendario; fila sin fecha válida o sin ningún valor numérico → se
descarta con motivo en el reporte.

---

## 3. Resultados de las pruebas

Parser verificado con `tsx` sobre el módulo puro (typecheck, lint y build del
monorepo en verde aparte).

| # | Caso | Resultado |
|---|---|---|
| 1 | Tabla de ejemplo del prompt (2 filas, 31 columnas) | ✅ 2 filas detectadas, **17 mapeadas**, **14 ignoradas**, 0 descartadas. `measured_at` = 2026-06-23 y 2026-06-02. Las 16 columnas de valores pobladas (peso 86, %grasa 11.69, masa magra 60, perímetros y los 8 pliegues). Sin warnings. |
| 2 | Texto vacío | ✅ No crashea. `skippedRows` con motivo "El texto pegado está vacío…". La UI muestra error en rojo. |
| 3 | Tabla sin header (solo data) | ✅ `skippedRows` con motivo exacto "No se detectó la columna 'Fecha' en la primera línea. Copia la tabla incluyendo el header." |
| 4 | Dos filas con la misma fecha (intra-paste) | ✅ Ambas se parsean; el preview las marca como **Duplicada** (dedup en `previewImport`: une duplicados intra-paste + los ya existentes en BD). |
| 5 | Celda no numérica (`abc` en %grasa) | ✅ Warning "celda 'Porcentaje de grasa (%)' no es número válido: 'abc'" y el valor queda `null` (no 0). |
| 6 | Punto decimal (`72.5`) | ✅ Parsea a `72.5`. |
| 7 | `pnpm typecheck` (monorepo) | ✅ Sin errores. |
| 8 | `pnpm --filter web lint` / `build` | ✅ 0 errores; build compila y registra la ruta `…/measurements/import-from-almendra`. Sin warnings nuevos atribuibles a esta tarea. |

**Flujo de inserción end-to-end (UI → BD):** la lógica de `previewImport` /
`confirmImport` typechequea y buildea, pero la inserción real requiere una
sesión Supabase autenticada con un paciente del nutri logueado, que no se puede
manejar de forma headless en este entorno. La verificación de que las
mediciones aparecen en `…/measurements` (lista existente) queda como prueba
manual del nutri: tras confirmar, `confirmImport` hace `revalidatePath` de la
ficha y de `…/measurements`, y el `import-form` hace `router.push` + `refresh`
a esa lista, que ya renderiza fecha, peso, %grasa, cintura y origen.

---

## 4. Pendiente operativo

El componente **`<ImportFromAlmendraButton patientId={...} />`** está creado en
`apps/web/components/dashboard/patients/import-from-almendra-button.tsx` pero
**aún no se insertó** en `measurements/page.tsx`. Esto es deliberado: esa página
la está modificando la otra rama (Lote 1) y agregar el botón ahí ahora
provocaría conflicto al mergear.

**Acción tras el merge del Lote 1:** importar el botón en
`measurements/page.tsx` (junto al header `PageHeader` de "Mediciones", idealmente
en su slot `actions`) así:

```tsx
import { ImportFromAlmendraButton } from "@/components/dashboard/patients/import-from-almendra-button";
// …
<PageHeader
  eyebrow="Mediciones"
  title={`Mediciones de ${patient.full_name}`}
  sub="…"
  actions={<ImportFromAlmendraButton patientId={id} />}
/>
```

---

## 5. Decisiones y limitaciones conocidas

- **Sobrescritura sin upsert.** `measurements` no tiene índice único en
  `(patient_id, measured_at)` y la tarea prohíbe migraciones, así que el modo
  "Sobrescribir duplicados" **borra** las mediciones existentes en esas fechas y
  reinserta, en vez de un `upsert` con `onConflict` (que Postgres rechazaría sin
  constraint). El modo por defecto (saltar duplicados) no borra nada.
- **Duplicados intra-paste:** cuando una fecha se repite dentro del mismo pegado,
  el preview marca **todas** las filas con esa fecha como "Duplicada" (no solo la
  segunda). Es conservador y suficiente para Fase 1; el dedup fino se puede afinar
  luego si hace falta.
- **Anti-inyección:** `confirmImport` solo copia columnas de la whitelist
  `KCAELUM_COLUMNS` y re-valida el formato ISO de `measured_at`, por si el cliente
  manipula el payload del Server Action.
- **RLS, sin service-role:** todas las consultas e inserciones usan el cliente del
  usuario logueado (`createClient(cookies())`); las políticas de `measurements`
  (vía `patients.professional_id = auth.uid()`) autorizan cada fila.
- **Preview acotado:** la tabla de preview muestra las primeras 10 filas (con
  aviso del total); el import procesa todas.
