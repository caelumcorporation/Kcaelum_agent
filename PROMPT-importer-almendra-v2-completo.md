# Prompt para Claude Code — Importer Almendra v2 (datos completos del paciente)

> **Cómo usar:** abre Claude Code en un **worktree nuevo** (NO en el repo
> principal, donde hay otras 2 instancias trabajando):
>
> ```bash
> cd /c/Users/bruno/plataforma-nutri
> git fetch origin
> git worktree add ../plataforma-nutri-importer-v2 main
> cd ../plataforma-nutri-importer-v2
> claude --dangerously-skip-permissions
> ```
>
> Pega todo lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
>
> Estimado: ~3-4h CC. SIN migraciones nuevas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Usa "tú": haz, tienes, anda, dime, fíjate, configura, agrega.

Sigue siempre `CLAUDE.md` y `/docs/`. Lee primero `docs/architecture.md` y `docs/exchange-groups.md`.

## ⚠️ Restricción de paralelismo (CRÍTICO — LEE PRIMERO)

Otras 2 instancias de Claude Code están corriendo en worktrees distintos:
- **Lote 1** (consulta + plan + deportistas) tocando workspace de consulta, plan-editor, ficha del paciente, etc.
- **Lote 6** (pulido UX) tocando tooltips/skeletons/empty-states/etc. en TODA la app excepto los archivos del Lote 1.

**Archivos prohibidos para este lote** (no los toques bajo ninguna circunstancia):
- `apps/web/components/dashboard/consultations/**`
- `apps/web/components/dashboard/athlete/**`
- `apps/web/components/dashboard/plan-editor.tsx`
- `apps/web/components/dashboard/plan-builder.tsx`
- `apps/web/components/dashboard/plan-clinical-alerts.tsx`
- `apps/web/components/dashboard/plan-create-modal.tsx`
- `apps/web/components/dashboard/plan-indications.tsx`
- `apps/web/components/dashboard/patients/antropometria-snapshot.tsx`
- `apps/web/components/dashboard/patients/notes-timeline.tsx`
- `apps/web/components/dashboard/patients/patient-snapshot.tsx`
- `apps/web/components/dashboard/patients/patient-profile-card.tsx`
- `apps/web/components/dashboard/patients/patient-tabs.tsx`
- `apps/web/components/dashboard/patients/ficha-clinica-summary.tsx`
- `apps/web/app/(dashboard)/dashboard/consultations/**`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/measurements/page.tsx`
- `apps/web/app/(dashboard)/dashboard/patients/[id]/plans/**`
- `apps/web/app/(dashboard)/dashboard/patients/page.tsx` (lo está tocando Lote 6 con empty states)
- `apps/web/lib/anthropometry/**`
- `apps/web/lib/plans/**`
- `apps/web/lib/consultations/**`
- `apps/web/components/ui/**` (Lote 6 está creando tooltip/skeleton/empty-state/confirm-dialog ahí — usa los componentes ui existentes pero NO crees nuevos en ui/)
- `apps/web/components/dashboard/keyboard-shortcuts-modal.tsx` (Lote 6)
- `apps/web/components/dashboard/sidebar-nav.tsx` (probablemente Lote 6)

**Lo que SÍ podés tocar**:
- Crear archivos nuevos bajo `apps/web/app/(dashboard)/dashboard/patients/[id]/import-from-almendra/**`
- Crear archivos nuevos bajo `apps/web/lib/import/almendra/**`
- Crear archivo `apps/web/components/dashboard/patients/import-from-almendra-full-button.tsx` (componente nuevo, NO insertarlo en página existente)

Al commitear, agrega solo archivos de esta tarea con rutas específicas. NO uses `git add .` ni `git add -A` bajo ninguna circunstancia.

## Misión

Bruno está migrando pacientes desde Almendra (competidor SaaS de nutrición) a Kcaelum. Ya existe un Importer Fase 1 (mergeado en main) que importa SOLO mediciones (`apps/web/lib/import/almendra-measurements.ts`).

Esta tarea: ampliar el Importer a **wizard de 6 secciones**, cada una con su propia área de pegado independiente. El nutri abre cada sección de Almendra → Ctrl+A + Ctrl+C → pega en Kcaelum → previsualiza → confirma. Puede saltar las secciones que no tenga.

**Resultado esperado**: el nutri puede migrar un paciente completo de Almendra a Kcaelum en ~5-10 min copiando-pegando 6 áreas en una sola pantalla.

Estado actual relevante:
- Ya existe `apps/web/lib/import/almendra-measurements.ts` con el parser de mediciones (Fase 1). **Reusar, no duplicar**.
- Ya existe ruta `/dashboard/patients/[id]/measurements/import-from-almendra` con la versión Fase 1. **NO la borres** — deja la ruta viva por compatibilidad, pero agrega una nueva ruta más completa.
- Las migraciones 0001 + 0051 + 0061 + del Lote 3 + del Lote 4 ya están en producción. **NO necesitás migración nueva** para esta tarea.

## Arquitectura

### Ruta nueva

`apps/web/app/(dashboard)/dashboard/patients/[id]/import-from-almendra/page.tsx` (Server Component)

(Notá: SIN `/measurements/` en el path. Esta es la nueva ruta más completa. La de Fase 1 queda viva en su path anterior.)

### Wizard layout

Page única con 6 secciones tipo acordeón (no tabs — acordeón porque el usuario va a saltar entre ellas y querer ver el progreso). Cada sección:

- Header con título + estado (Pendiente · Pegado · Confirmado · Saltado).
- Botón "Saltar esta sección" (siempre disponible).
- Textarea para pegar.
- Botón "Previsualizar" → muestra parseado + qué se va a actualizar/insertar.
- Botón "Confirmar" → ejecuta la server action correspondiente.

Estado del wizard guardado en `useState` (NO localStorage — riesgo de pegar data sensible de pacientes accidentalmente entre sesiones).

Al final del wizard, resumen: "Listo · 4 secciones confirmadas, 2 saltadas".

### Las 6 secciones

#### Sección 1: Datos personales

**Qué copia el nutri**: la tab "Datos Personales" de Almendra (form con: Nombre, Apellido, Sexo, Fecha de nacimiento, Estado civil, N° Documento, Ocupación, País de residencia, Teléfono, Email). Cuando se copia esto del HTML, llega como pares key-value con saltos de línea variables.

**Parser**: tolerante a key-value en múltiples formatos:
```
Nombre: Sling Julio
Apellido: Balbin Arteaga
Sexo: Hombre
Fecha de nacimiento: 14/01/1990 (36 años)
Estado civil: Soltero
N° Documento: 46467870
Ocupación: Empresario
País de residencia: Perú
Teléfono: +51 993656792
Email: sling_147@hotmail.com
```

Detectá cada label (normalizado: lowercase, sin acentos, sin "N°", trim) y extraé el valor. Si el valor incluye paréntesis (ej. "14/01/1990 (36 años)"), quedate con la parte antes del paréntesis.

**Mapeo a columnas de `patients`**:

| Label Almendra | Columna Kcaelum |
|---|---|
| Nombre + Apellido (concatenar) | `full_name` |
| Sexo (Hombre/Mujer/Otro) | `gender` (male/female/other) |
| Fecha de nacimiento (DD/MM/YYYY) | `birth_date` (ISO) |
| Estado civil | `civil_status` (mapear: Soltero→soltero, Casado→casado, etc.) |
| N° Documento | `document_number` (y `document_type='dni'` si tiene 8 dígitos numéricos, 'ce' si 9 dígitos, 'passport' si alfanumérico) |
| Ocupación | `occupation` |
| Teléfono | `whatsapp_number` (mantener formato E.164, ej. `+51993656792`) |
| Email | `email` |

**País de residencia**: si la BD tiene `country` o similar, mapealo. Si no, mételo en `address` o en `notes`.

**Server action**: `updatePatientFromAlmendra(patientId, fields)` que hace `update patients set ... where id = patientId`. Solo actualiza columnas no-null en el input — preserva valores existentes si el nutri no copió ese campo.

#### Sección 2: Mediciones

**Reusar** `apps/web/lib/import/almendra-measurements.ts` y los server actions existentes (`previewImport`, `confirmImport`). Solo importar y llamar desde la nueva UI.

Mismo comportamiento que Fase 1: previsualiza, sobrescribir duplicados opcional, dedup por (patient_id, measured_at).

#### Sección 3: Objetivos

**Qué copia el nutri**: la sección "Objetivos" de Almendra (en el sidebar de información). Probable formato:
```
Sling Julio desea: Bajar de peso
Motivación: 8
Plazo esperado: 3 meses
Peso meta: 80 kg
Comentarios: Quiere bajar antes del verano
```

**Parser**: key-value tolerante (mismo patrón que datos personales).

**Mapeo**:

| Label Almendra | Destino |
|---|---|
| "[Nombre] desea" / "Objetivo" | `patients.goal` (text) |
| Motivación | `patients.motivation_score` si existe, sino agregar a goal |
| Plazo esperado | concatenar a goal |
| Peso meta | `patients.target_weight_kg` |
| Comentarios | concatenar a goal o crear nota en `patient_notes` |

Verificá las columnas reales de `patients` antes (read `supabase/migrations/0001_initial_schema.sql` + las relevantes). Si una columna no existe, agrega el contenido como nota estructurada en `patient_notes` con título "Objetivos (migrado de Almendra)".

**Server action**: `updatePatientGoalsFromAlmendra(patientId, fields)`.

#### Sección 4: Condiciones de salud

**Qué copia el nutri**: lista de diagnósticos, alergias, medicaciones. Probable formato libre:
```
Diabetes tipo 2
Hipertensión arterial
Alergia: penicilina
Medicación actual: metformina 850mg, losartán 50mg
```

**Realidad del schema**: probablemente NO hay tabla dedicada `patient_health_conditions` (verificá leyendo migraciones; si no la encontrás, asumí que no existe).

**Estrategia**: insertá todo como **1 nota estructurada** en `patient_notes` con:
- title: "Condiciones de salud (migrado de Almendra)"
- body: el texto pegado tal cual, con un header "Migrado el [fecha]" arriba.
- category: 'clinical' o similar (verificá el enum disponible).

**Server action**: `importHealthConditionsFromAlmendra(patientId, rawText)`.

#### Sección 5: Alimentos preferidos / rechazados / alergias alimentarias

**Qué copia el nutri**: secciones de "Alimentos preferidos" + "Estilo de vida" de Almendra. Formato libre o lista.

**Estrategia**: mismo patrón que sección 4 — 1 nota estructurada en `patient_notes`:
- title: "Preferencias alimentarias (migrado de Almendra)"
- body: el texto tal cual.
- category: 'lifestyle' o 'nutrition' (verificá enum).

**Server action**: `importFoodPreferencesFromAlmendra(patientId, rawText)`.

#### Sección 6: Plan alimenticio vigente

**Qué copia el nutri**: cuando abre un plan en Almendra, ve una tabla/grilla con: Desayuno / Media mañana / Almuerzo / Media tarde / Cena, cada uno con sus alimentos y cantidades.

Formato esperado al copiar (texto plano con saltos de línea):
```
Desayuno (7:00 am)
- 2 tostadas de pan integral
- 1 huevo revuelto
- 1 taza de café con leche

Media mañana (10:00 am)
- 1 manzana
- 10 almendras

Almuerzo (1:00 pm)
- 150g pechuga pollo a la plancha
- 1 taza de arroz integral
- Ensalada mixta
...
```

**Parser**: 
- Detecta líneas que matchean `<NombreComida> (<hora>)` o solo `<NombreComida>` como inicio de comida.
- Líneas que empiezan con `-` o `•` o `*` son items de la comida.
- Items: parsea cantidad + unidad + alimento (best-effort, ej. "150g pechuga pollo" → cantidad=150, unidad=g, alimento="pechuga pollo"). Si no logra parsear, deja el texto crudo en `notes` del item.

**Mapeo**:
- Crear nuevo `meal_plans` con:
  - `patient_id`
  - `professional_id` (del nutri logueado)
  - `name`: "Plan migrado de Almendra [fecha]"
  - `valid_from`: hoy
  - `valid_to`: hoy + 30 días (default editable después)
  - `status`: 'active'
- Por cada comida detectada, crear `meal_plan_meals` con:
  - `meal_type`: desayuno/media_manana/almuerzo/merienda/cena (mapeá los nombres comunes)
  - `time`: el horario extraído
  - `description`: lista de items concatenada como texto, formato `- item1\n- item2\n...`

**NO intentes matchear con el catálogo de alimentos automáticamente** — eso es Fase 3. Por ahora deja el plan como texto descriptivo. El nutri puede después abrir el plan en Kcaelum y reemplazar items por alimentos del catálogo manualmente.

Verificá las tablas reales (`meal_plans`, `meal_plan_meals` o como se llamen — usa `grep -rn "create table.*meal" supabase/migrations/`).

**Server action**: `importMealPlanFromAlmendra(patientId, rawText)`. Devuelve el `plan_id` creado para que el usuario pueda hacer click "Ver plan" después de confirmar.

### Patrón común para los parsers

Todos los parsers viven en `apps/web/lib/import/almendra/` con esta estructura:

```
apps/web/lib/import/almendra/
  ├── measurements.ts (RE-EXPORT del existente en apps/web/lib/import/almendra-measurements.ts)
  ├── personal-data.ts
  ├── goals.ts
  ├── health-conditions.ts
  ├── food-preferences.ts
  ├── meal-plan.ts
  └── types.ts (tipos compartidos)
```

Cada parser exporta:
```typescript
export function parse(rawText: string): ParseResult<T>;

export type ParseResult<T> = {
  ok: true;
  parsed: T;
  warnings: string[]; // ej. "no se detectó campo 'Sexo'"
  ignoredLines: string[]; // líneas que no matchearon ningún patrón
} | { ok: false; error: string };
```

Tipos puros, sin imports de Next/Supabase. Testeables.

### UI / debug

Cada sección, en el preview, debe mostrar:

1. **Resumen amigable**: "Detectamos: Nombre, Email, Teléfono, DNI (8 dígitos). Vamos a actualizar 4 campos del paciente."
2. **Botón colapsible "Ver detalle de parseo"**: muestra el JSON resultante + warnings + líneas ignoradas. Esto es crítico para iteración — si el parser falla en algún caso, el nutri puede ver el raw y reportarlo.
3. **Tabla diff** (cuando aplique): para datos personales, mostrar tabla con columnas `Campo | Valor actual | Valor nuevo | ¿Sobrescribir?` con checkbox por fila. Default checked si el campo está vacío en BD, unchecked si ya tiene valor (para no pisar lo que el nutri llenó manualmente).

## Server actions — patrones comunes

Todas las server actions de este wizard:
- En `apps/web/app/(dashboard)/dashboard/patients/[id]/import-from-almendra/actions.ts`.
- Usan el cliente Supabase del usuario logueado (NO service-role) — RLS aplica.
- Verifican ownership del paciente al inicio: `select id from patients where id = patientId` → si null, return error.
- Hacen `revalidatePath('/dashboard/patients/[id]/...')` al final.
- Devuelven `{ ok: true, ... }` o `{ ok: false, error: string }` (NO throw).

## Botón de acceso

Crea `apps/web/components/dashboard/patients/import-from-almendra-full-button.tsx`:

```tsx
"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function ImportFromAlmendraFullButton({ patientId }: { patientId: string }) {
  return (
    <Link href={`/dashboard/patients/${patientId}/import-from-almendra`}>
      <Button variant="outline" size="sm">Importar de Almendra</Button>
    </Link>
  );
}
```

**NO lo insertes en ninguna página existente** (todas están bloqueadas por paralelismo). Documentá en el reporte que el botón debe agregarse manualmente al `PageHeader` del perfil de paciente cuando mergee el Lote 1.

## Cosas que NO debes hacer

- NO toques los archivos de la lista de paralelismo arriba.
- NO crees migraciones nuevas (no son necesarias).
- NO uses `git add .` ni `git add -A`. Solo `git add <archivos específicos>`.
- NO envuelvas `redirect()` de `next/navigation` en try/catch.
- NO uses `<img>`, usa `next/image`.
- NO intentes matchear automáticamente alimentos contra el catálogo en la sección 6 — guárdalos como texto.
- NO bypassees RLS con service-role en esta feature.
- NO localStorage para guardar lo pegado (riesgo de leak de data de pacientes entre sesiones).
- NO crees componentes en `apps/web/components/ui/` (Lote 6 está trabajando ahí).
- NO modifiques el parser existente `almendra-measurements.ts` (re-exportalo desde `lib/import/almendra/measurements.ts`).

## Verificación (antes de decir que terminaste)

1. `pnpm typecheck` pasa sin errores en todo el monorepo.
2. `pnpm lint` sin errores nuevos.
3. `pnpm --filter web build` compila.
4. **Confirma que NINGÚN archivo prohibido fue tocado**:
   ```bash
   git diff --name-only main..HEAD | grep -E "consultations/|athlete/|plan-(editor|builder|clinical|create-modal|indications)|antropometria-snapshot|notes-timeline|patient-snapshot|patient-profile-card|patient-tabs|ficha-clinica-summary|measurements/page|plans/|lib/anthropometry|lib/plans|lib/consultations|components/ui/|sidebar-nav|keyboard-shortcuts-modal"
   ```
   Debe devolver vacío.
5. **Prueba unitaria mental** (no requiere correr — solo lectura del código):
   - Pegar datos personales con todos los campos → parser extrae todos → diff muestra correctamente.
   - Pegar mediciones (tabla TSV) → reusa Fase 1, funciona idéntico.
   - Pegar objetivos → key-value parser, mapea bien.
   - Pegar bloque de salud → crea nota con título correcto.
   - Pegar plan con 5 comidas → crea meal_plan + 5 meals con descripción de texto.
6. Muéstrame el diff de los archivos nuevos creados.

## Reporte

Crea `docs/reports/importer-almendra-v2.md` con:
- Lista de archivos nuevos creados.
- Las 6 secciones del wizard con sus mapeos.
- Tablas de Kcaelum afectadas por cada sección.
- Pendientes operativos:
  - Insertar `<ImportFromAlmendraFullButton />` en el header del perfil de paciente cuando mergee el Lote 1 (snippet listo).
  - Si Bruno necesita match automático contra catálogo de alimentos en Sección 6, agendar Fase 3.
  - Si Bruno necesita campos de estilo de vida estructurados (grupo sanguíneo, cirugías, embarazo), está pendiente el Bloque B.5 en el `PROMPT-INDICE-MAESTRO.md`.
- Limitaciones conocidas:
  - El parser de plan alimenticio es best-effort sobre texto plano — formatos exóticos de Almendra pueden requerir ajuste.
  - Condiciones de salud y preferencias alimentarias se guardan como notas (no como datos estructurados) por falta de tablas dedicadas.

Commit final: `feat(import): importer Almendra v2 wizard 6 secciones (personal + mediciones + objetivos + salud + preferencias + plan)`.

=== FIN ===
