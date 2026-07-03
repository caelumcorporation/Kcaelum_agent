# Lote final — Cuestionario reporte semanal + Importador genérico + Plan preview (modo autónomo turbo)

> **Cómo usar:**
> 1. Árbol limpio (commit/stash diff pendiente).
> 2. Cierra cualquier sesión CC activa (Ctrl+C × 2).
> 3. Re-lanza con bypass: `claude --dangerously-skip-permissions`.
> 4. Pega TODO lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 3-4 horas autónomas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano neutro peruano, **CERO voseo argentino**. Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá". Usa siempre formas de "tú": hace → haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega. Esta regla es **inquebrantable** y se aplica a UI, comentarios de código, copy de emails, mensajes de error y commits.

Sigue `CLAUDE.md` y los reportes en `docs/reports/`.

## Misión

Cerrar 3 features pendientes del proyecto en un solo lote:

1. **Cuestionario reporte semanal** del paciente (wizard de 7 pasos en el portal).
2. **Importador genérico de pacientes** desde otras plataformas (Almendra, Fitia, Nutrium, CSV manual).
3. **Vista previa del plan** (modal read-only) en el Plan Builder.

## Antes de cualquier cosa

```
git log --oneline -10
git status -s
```

Confirma que el último commit es del lote anterior (mockup réplica completo). Árbol limpio.

Lee:
- `docs/reference/SPEC-cuestionario-reporte-semanal.md` (SPEC del cuestionario, ya en repo).
- `supabase/migrations/0046_reportes_semanales.sql` (ya aplicada — las inserts del paciente van por SERVICE CLIENT validando portal_token).
- `apps/web/components/portal/portal-app.tsx` (donde vive el portal del paciente).

## Reglas inquebrantables

1. **Castellano neutro peruano, sin voseo** (regla #1 de arriba).
2. TypeScript estricto, cero `any`.
3. Server Components por defecto.
4. RLS solo para profesional. Las inserts del paciente van por SERVICE CLIENT (`createServiceClient()` con `SUPABASE_SECRET_KEY`) validando `portal_token`. Mismo patrón que el resto del portal.
5. Migraciones aditivas e idempotentes.
6. Reuso de componentes existentes (no reinventes).
7. Cero credenciales en código.

## Detente y pregunta antes de:

- DROP / DELETE / TRUNCATE.
- Tocar `.env*` o secretos.
- Aflojar RLS.
- Romper APIs existentes (Server Actions, endpoints).

---

## BLOQUE 1 — Cuestionario reporte semanal del paciente

### Etapa 1.1 — Wizard del cuestionario (UI)

Ruta nueva: `apps/web/app/p/[slug]/portal/[token]/reporte/page.tsx`.

Estructura:
- Server Component valida `portal_token` contra `patients.portal_token` con SERVICE CLIENT. Si inválido → redirect al portal con error.
- Renderiza `<ReporteSemanalWizard />` (Client Component).
- Header sticky con brand del nutri + paso actual / total + barra de progreso.

Wizard `apps/web/components/portal/reporte-semanal/wizard.tsx` (Client Component):
- 7 pasos según SPEC §1:
  1. Bienvenida + identidad + tipo de reporte (`completo` o `solo_medidas`)
  2. Peso corporal
  3. Medidas antropométricas
  4. Alimentación y plan (solo si `completo`)
  5. Sueño y estrés (solo si `completo`)
  6. Fotos de control
  7. Pantalla de confirmación
- Condicionales según SPEC §2:
  - Sexo femenino → muestra `periodo` requerido.
  - `tipo_reporte = solo_medidas` → omite pasos 4 y 5.
  - Follow-ups opcionales solo aparecen con respuesta negativa (ver SPEC §4 para cada pill).
  - Medidas secundarias con checkbox "No tomé esta medida esta semana".
- Visual: cream + acento del nutri (heredado), inputs grandes mobile-first, pills clickeables, sliders donde aplique.
- Validación cliente con `zod` (sección 3/4 del SPEC). Validación final autoritativa en server.

### Etapa 1.2 — Schema de validación zod

Crea `apps/web/lib/validation/reporte-semanal.ts`:
```typescript
import { z } from "zod";

export const reporteSemanalSchema = z.object({
  tipo: z.enum(["completo", "solo_medidas"]),
  // Período (requerido si sexo femenino — se valida después contra patient.gender)
  periodo: z.enum(["con_periodo", "premenstrual", "no"]).nullable(),
  periodo_comentario: z.string().max(2000).optional(),

  // Peso (opcional si frecuencia indica que no se pesó)
  peso_min: z.number().min(20).max(300).nullable(),
  peso_max: z.number().min(20).max(300).nullable(),
  frecuencia_pesaje: z.enum([
    "diario", "interdiario", "pocos_dias",
    "no_corresponde", "no_lo_hice", "omitido"
  ]),
  peso_comentario: z.string().max(2000).optional(),

  // Medidas (cintura y cadera obligatorias siempre)
  cintura: z.number().min(30).max(200),
  cadera: z.number().min(40).max(200),
  brazo_relajado: z.number().min(15).max(80).nullable(),
  brazo_contraido: z.number().min(15).max(80).nullable(),
  muslo: z.number().min(25).max(120).nullable(),

  // Bloque "completo" — todos nullable; si tipo=completo entonces no-null
  hambre: z.enum(["mucha_hambre", "hambre_normal", "poca_hambre", "inapetencia"]).nullable(),
  hambre_detalle: z.string().max(1000).optional(),
  relacion_comida: z.enum(["excelente", "muy_buena", "buena", "regular", "mala", "muy_mala"]).nullable(),
  relacion_comida_comentario: z.string().max(2000).optional(),
  energia: z.enum(["muy_alta", "alta", "media", "baja", "muy_baja"]).nullable(),
  energia_comentario: z.string().max(2000).optional(),
  motivacion: z.enum(["mucha", "alta", "media", "poca", "ninguna"]).nullable(),
  motivacion_comentario: z.string().max(2000).optional(),
  precision_dieta: z.enum(["siempre", "casi_siempre", "a_veces", "poco"]).nullable(),
  precision_comentario: z.string().max(2000).optional(),
  horarios: z.enum(["siempre", "casi_siempre", "a_veces", "no"]).nullable(),
  horarios_comentario: z.string().max(2000).optional(),
  digestivo: z.enum(["regular", "irregular", "estrenimiento", "diarrea"]).nullable(),
  digestivo_comentario: z.string().max(2000).optional(),
  adaptacion: z.enum(["muy_facil", "facil", "regular", "dificil", "muy_dificil"]).nullable(),
  adaptacion_comentario: z.string().max(2000).optional(),
  agua: z.number().min(0).max(10).nullable(),
  alimentos: z.string().max(3000).optional(),
  extra: z.string().max(5000).optional(),

  horas_sueno: z.number().min(0).max(24).nullable(),
  calidad_sueno: z.enum(["excelente", "muy_buena", "buena", "regular", "mala", "muy_mala"]).nullable(),
  calidad_sueno_comentario: z.string().max(2000).optional(),
  estres: z.enum(["muy_bajo", "bajo", "medio", "alto", "muy_alto"]).nullable(),
  estres_comentario: z.string().max(2000).optional(),
});
```

Agrega refinements:
- Si `tipo = completo` → todos los pills de pasos 4 y 5 deben tener valor (no null).
- Si `peso_min` y `peso_max` ambos presentes → `peso_min <= peso_max`.
- (La validación de `periodo` requerido si `gender = female` se hace en server, leyendo el paciente).

### Etapa 1.3 — Compresión de fotos client-side

Instala `browser-image-compression`. Verifica si ya está en package.json antes.

En el wizard, al seleccionar cada foto (`foto_frente`, `foto_perfil`, `foto_espalda`):
- `imageCompression(file, { maxWidthOrHeight: 2000, useWebWorker: true, fileType: 'image/jpeg' })`.
- Mostrar peso resultante por ángulo ("Lista · 412 KB").
- Guardar el `File` comprimido en estado, no subir aún.

### Etapa 1.4 — Server Action de submit

Crea `apps/web/app/p/[slug]/portal/[token]/reporte/actions.ts`:

```typescript
"use server";

import { createServiceClient } from "@/lib/supabase/service";
import sharp from "sharp";
import { reporteSemanalSchema } from "@/lib/validation/reporte-semanal";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp"];

// Magic bytes para validar MIME real
function detectMime(buffer: Buffer): string | null {
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg";
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return "image/png";
  if (buffer[8] === 0x57 && buffer[9] === 0x45) return "image/webp";
  return null;
}

export async function submitReporteSemanal(
  portalToken: string,
  formData: FormData,
) {
  // 1) Validar token
  const supa = createServiceClient();
  const { data: patient } = await supa
    .from("patients")
    .select("id, professional_id, gender, fecha_inicio")
    .eq("portal_token", portalToken)
    .maybeSingle();
  if (!patient) {
    return { ok: false, message: "Token inválido." } as const;
  }

  // 2) Parsear y validar fields
  const fields = Object.fromEntries(formData.entries());
  // ... convertir números, mapear, llamar reporteSemanalSchema.parse(...)
  // ... validar periodo requerido si patient.gender === 'female'
  // ... calcular semana_plan desde patient.fecha_inicio

  // 3) Insert reporte
  const { data: reporte, error: e1 } = await supa
    .from("reportes_semanales")
    .insert({
      patient_id: patient.id,
      professional_id: patient.professional_id,
      // ... resto de campos
    })
    .select()
    .single();
  if (e1) return { ok: false, message: "No se pudo guardar." } as const;

  // 4) Procesar fotos: validar mime real → re-encode con sharp (strip EXIF, resize 2000, q=85)
  //    → enforce 5MB → upload a Storage bucket 'reportes-fotos'
  //    → insert reportes_fotos
  // Si una foto falla, hacer DELETE del reporte para no dejar a medias.

  return { ok: true, reporteId: reporte.id } as const;
}
```

Detalles importantes:
- `sharp(buffer).rotate().resize(2000, 2000, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer()`.
- Storage path: `{professional_id}/{patient_id}/{reporte_id}/{tipo}.jpg`.
- Si `sharp` no está instalado, agrégalo a `apps/web/package.json` dependencies.

### Etapa 1.5 — Comparador antes/después

Ruta: `apps/web/app/(dashboard)/dashboard/patients/[id]/reportes/compare/page.tsx`.

Selectores de 2 reportes (default: último vs anterior).
Layout 2 columnas:
- Izquierda: reporte A (fotos + medidas).
- Derecha: reporte B (fotos + medidas).
- Tabla central de deltas con:
  - Peso (min, max, promedio).
  - cintura, cadera, brazo_relajado, brazo_contraido, muslo.
  - Índices derivados: ICC = cintura/cadera, ICT = cintura/talla, IMC = peso/talla² (calcular en cliente).
  - De completo: agua, horas_sueno + cambio cualitativo (energia, motivacion, etc.).
- Fotos emparejadas por ángulo con signed URLs (TTL corto, generadas en server con SERVICE CLIENT).

Sin diagnóstico clínico, solo variación. Bandas de referencia visuales (ver SPEC §7).

### Etapa 1.6 — Link al cuestionario desde el portal

En `portal-app.tsx`, agrega tarjeta "Cuestionario semanal" en la sección Home con CTA "Llenar reporte de esta semana".

Si el paciente ya envió esta semana → muestra "Reporte enviado · puedes revisarlo".

### Etapa 1.7 — Vista del nutri en la ficha del paciente

Nueva tab "Reportes" en la ficha:
- Lista cronológica de reportes recibidos.
- Click en cada uno → drawer/modal con detalle completo + fotos signed.
- Botón "Comparar" → lleva a la página de comparador.

Commit: `feat(reportes-semanales): wizard del paciente + comparador del nutri`.

---

## BLOQUE 2 — Importador genérico de pacientes (multi-plataforma)

### Etapa 2.1 — Estructura del importador

Ruta nueva: `apps/web/app/(dashboard)/dashboard/patients/import/page.tsx`.

Flow del wizard (4 pasos):
1. **Selección de origen**: Almendra · Fitia · Nutrium · CSV genérico · Excel genérico · Otro.
2. **Subir archivo**: drag-drop o file picker. Soporta `.csv`, `.xlsx`, `.xls`.
3. **Mapeo de columnas**: auto-detección con presets por plataforma + override manual.
4. **Preview + confirmación**: muestra primeras 20 filas con cómo van a quedar, marca duplicados, permite excluir filas, confirma import.

### Etapa 2.2 — Server Action de parseo

Instala (si no están): `papaparse`, `xlsx`.

`apps/web/app/(dashboard)/dashboard/patients/import/actions.ts`:

```typescript
"use server";

import Papa from "papaparse";
import * as XLSX from "xlsx";

export async function parseImportFile(formData: FormData) {
  const file = formData.get("file") as File;
  const buf = Buffer.from(await file.arrayBuffer());

  let rows: any[];
  if (file.name.endsWith(".csv")) {
    const parsed = Papa.parse(buf.toString("utf-8"), { header: true });
    rows = parsed.data;
  } else if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
    const wb = XLSX.read(buf, { type: "buffer" });
    rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  } else {
    return { ok: false, message: "Formato no soportado" };
  }

  return { ok: true, rows: rows.slice(0, 500), totalRows: rows.length };
}
```

### Etapa 2.3 — Presets de mapeo por plataforma

Crea `apps/web/lib/import/presets.ts`:

```typescript
export type ImportPreset = {
  name: string;
  source: "almendra" | "fitia" | "nutrium" | "csv_generic" | "xlsx_generic";
  columnMap: Record<string, string>; // columnaSource → patient field
  hints: Record<string, RegExp[]>; // patrones para auto-detectar
};

export const PRESETS: ImportPreset[] = [
  {
    name: "Almendra",
    source: "almendra",
    columnMap: {
      "Nombre completo": "full_name",
      "Email": "email",
      "Teléfono": "phone",
      "WhatsApp": "whatsapp_number",
      "Fecha de nacimiento": "birth_date",
      "Sexo": "gender",
      "Peso inicial": "initial_weight_kg",
      "Altura": "height_cm",
      "Objetivo": "goal",
    },
    hints: {
      full_name: [/nombre/i],
      email: [/correo/i, /e?mail/i],
      // ...
    },
  },
  {
    name: "Fitia",
    source: "fitia",
    columnMap: { /* mapeo Fitia */ },
    hints: { /* ... */ },
  },
  // Nutrium, CSV genérico, etc.
];
```

Auto-detección en el step 3: lee headers del archivo subido, prueba contra `hints` de cada preset, propone el match más probable. El nutri confirma o cambia.

### Etapa 2.4 — Validación + dedup + import

`importPatients(rows, mapping, options)`:
- Valida cada fila con zod (mínimo: `full_name` requerido; el resto opcional).
- Dedup contra `patients` existentes por email O whatsapp (configurable por el nutri).
- Para cada fila válida:
  - Insert en `patients` con `professional_id = auth.uid()`.
  - Tag automático con el origen (`patient_tag_assignments` apuntando a un tag "Migrado · Almendra" creado al toque si no existe).
- Reporte final: X importados, Y duplicados omitidos, Z con error (con detalle por fila).

### Etapa 2.5 — Migración para metadata de import

Crea `supabase/migrations/0049_import_history.sql`:

```sql
create table if not exists public.patient_imports (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  source text not null check (source in ('almendra','fitia','nutrium','csv_generic','xlsx_generic','other')),
  file_name text,
  total_rows int not null,
  imported_rows int not null,
  skipped_rows int not null default 0,
  error_rows int not null default 0,
  metadata jsonb,
  created_at timestamptz not null default now()
);
alter table public.patient_imports enable row level security;
create policy "patient_imports_by_professional"
  on public.patient_imports for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Tag de origen en cada paciente importado (referencia al import)
alter table public.patients
  add column if not exists imported_from text,
  add column if not exists imported_at timestamptz;
```

### Etapa 2.6 — UI del importador

En `/dashboard/patients` agrega botón "Importar" al lado de "Nuevo paciente".
La pantalla `/dashboard/patients/import` tiene los 4 steps del wizard.

Commit: `feat(import): importador genérico de pacientes multi-plataforma + presets`.

---

## BLOQUE 3 — Plan Builder "Vista previa" modal

### Etapa 3.1 — Modal read-only

Crea `apps/web/components/dashboard/plans/plan-preview-modal.tsx` (Client Component).

Props:
```typescript
type Props = {
  planId: string;
  trigger?: React.ReactNode; // botón que abre el modal
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};
```

Contenido:
- Header con título del plan, fecha de creación, autor (nutri), botón cerrar.
- Bloque macros (kcal totales, C/P/G en cards Big Shoulders).
- Lista de comidas (desayuno, almuerzo, etc.) con hora + lista de alimentos con gramaje.
- Sección "Indicaciones clínicas" si las hay.
- Sección "Modo deportista" colapsable si tiene `athlete_modules` no vacíos.

Footer del modal:
- Botón secundario "Compartir link público" → copia `${siteUrl}/plan/${share_token}` al clipboard + toast "Copiado".
- Botón primary "Editar este plan" → cierra el modal y navega a `/dashboard/patients/[id]/plans/[planId]/edit`.

### Etapa 3.2 — Integración en lista de planes

En `apps/web/app/(dashboard)/dashboard/plans/page.tsx` (lista global) y en `dashboard/patients/[id]/plans/page.tsx`:
- Cada card de plan tiene click → abre el `PlanPreviewModal` con ese `planId`.
- Botón explícito "Vista previa" con icono ojo en cada card.

### Etapa 3.3 — Lectura del plan en server

Si el modal es client, necesitas pasar los datos:
- Opción A: client component recibe `planId` y hace fetch a `/api/plans/[planId]/preview` (route handler nuevo).
- Opción B: server component carga el plan y pasa los datos como prop al modal.

Elige la que rinda mejor según el patrón existente del repo.

Commit: `feat(plans): modal de vista previa read-only con compartir y editar`.

---

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
pnpm --filter web test
```

Todo verde.

## Reporte final

Crea `docs/reports/lote-final-cuestionario-import-preview.md` con:
- Tabla de bloques implementados + commits.
- Migración nueva (0049).
- Pendientes documentados como "🟡 ...".
- Próximos pasos.

Commit final: `docs: reporte lote final (cuestionario + importador + plan preview)`.

=== FIN ===

---

## 📋 Después de que CC termine

1. Aplicar migración `0049_import_history.sql` en Supabase.
2. Verificar deploy Vercel.
3. Smoke test:
   - Pacient login → portal → reporte semanal → enviar con 3 fotos → verificar en ficha.
   - Importar Excel de prueba con 5 pacientes ficticios.
   - Click en un plan existente → ver el modal preview.
4. Push a GitHub.

## ⏱️ Estimado

3-4 horas autónomas. Es el lote más grande después del mega-prompt del mockup.
