# Reporte — Lote Almendra UX power

> Features tipo Almendra que diferencian para usuarios power: lista de
> pacientes mejorada, widgets del home, reporte PDF, galería de imágenes,
> campos propios customizables, Google Meet en consultas y sub-categorías
> custom de equivalencias.

Fecha: 2026-06-23 · Rama: `lote-almendra-ux-power`

---

## Nota sobre la numeración de migraciones

El PROMPT asumía migraciones `0066–0069` (suponía lotes intermedios que **no
estaban mergeados** en `main`). La última migración real del repo era `0061`,
así que se respetó la **numeración correlativa** del repo y se usaron
`0062–0065`. Equivalencia:

| PROMPT | Real | Contenido |
|---|---|---|
| 0066 | **0062** | `patients.last_contacted_at` |
| 0067 | **0063** | `patient_images` + bucket `patient-images` |
| 0068 | **0064** | `professional_custom_fields` + `patient_custom_field_values` |
| 0069 | **0065** | `equivalence_groups` + `equivalence_group_items` |

---

## Bloques

| # | Bloque | Estado | Archivos clave | Commit |
|---|---|---|---|---|
| 1 | Lista de pacientes mejorada | ✅ | `patients/page.tsx`, `patient-row-actions.tsx` | `feat(patients): lista con delta peso + días desde alta + badge no contactado + iconos inline` |
| 2 | Widgets home dashboard | ✅ | `dashboard/page.tsx`, `widgets/best-patients-month.tsx`, `widgets/uncontacted-patients.tsx`, `lib/whatsapp/actions.ts`, mig. 0062 | `feat(dashboard): widgets "mejores del mes" + "sin contactar +30d"` |
| 3 | Reporte PDF de pacientes | ✅ | `api/patients/report/route.ts`, `components/patient-report-pdf.tsx` | `feat(patients): reporte PDF descargable desde lista` |
| 4 | Galería de imágenes del paciente | ✅ | `patients/[id]/gallery-actions.ts`, `gallery-view.tsx`, `next.config.ts`, mig. 0063 | `feat(patients): galería de imágenes con tags + upload drag&drop + signed URLs` |
| 5 | Campos propios customizables | ✅ | `settings/custom-fields-actions.ts`, `custom-fields-manager.tsx`, `patients/[id]/custom-fields-actions.ts`, `custom-fields-form.tsx`, mig. 0064 | `feat(custom-fields): campos propios customizables del nutri en ficha del paciente` |
| 6 | Google Meet auto-open en consultas | ✅ | `lib/oauth/google-refresh.ts`, `lib/consultations/google-meet.ts`, `consultations/actions.ts`, `start-consultation-modal.tsx`, `consultation-workspace.tsx` | `feat(consultations): Google Meet auto-open al iniciar consulta virtual + envío por WhatsApp` |
| 7 | Sub-categorías custom de equivalencias | ✅ | `dashboard/equivalencias/{page,actions}.ts(x)`, `equivalence-groups-manager.tsx`, `components/ui/macros-donut.tsx`, mig. 0065 | `feat(plans): sub-categorías custom de equivalencias con donut por grupo` |

---

## Detalle por bloque

### Bloque 1 — Lista de pacientes mejorada
- Columna **Δ Peso** (peso actual − inicial desde `measurements`): verde si baja,
  rojo si sube, `—` si no hay 2 mediciones.
- Columna **Antigüedad** (días desde `created_at`).
- Badge **"Sin contactar +30d"** cuando `last_contacted_at` es null o > 30 días.
- Columna **Acciones** inline (componente cliente): ✉️ `mailto:`, 🟢 `wa.me`
  (normaliza a E.164 peruano), 📋 copiar contacto al portapapeles.
- Botón **"Reporte PDF"** en el header.

### Bloque 2 — Widgets del home
- **"Mejores del mes"**: top 3 por adherencia (reutiliza `adherenceByPatient`),
  avatar con iniciales + barra de progreso.
- **"Sin contactar +30d"**: top 5 por `last_contacted_at`, CTA WhatsApp.
- `last_contacted_at` se sella en `logWhatsAppSend` (WhatsApp) y al **iniciar
  consulta** (Bloque 6). Migración **0062**.
- Sparkline: se optó por barra de progreso (robusto, sin datos por semana).

### Bloque 3 — Reporte PDF de pacientes
- `GET /api/patients/report` → PDF con `@react-pdf/renderer` (mismo patrón que
  `/api/plans/[planId]/pdf`). Sin `Font.register` (fuentes por defecto) para no
  depender de `.ttf`. Tabla: Nombre · Edad · Objetivo · Última medición · Plan
  vigente. Footer con paginación.

### Bloque 4 — Galería de imágenes
- Migración **0063**: `patient_images` + bucket privado `patient-images`
  (RLS + storage policy por `foldername[1] = auth.uid()`).
- Upload server-side con **sharp** (rotate + resize 2000 + jpeg 85), detección
  de mime por magic bytes, signed URLs en batch (TTL 1h).
- Tab **"Galería"** en la ficha: drag&drop, filtros por tag y fecha, grid con
  `next/image` (`unoptimized`), modal con comparación side-by-side.
- `next.config.ts`: `images.remotePatterns` para `*.supabase.co/storage/...`.

### Bloque 5 — Campos propios
- Migración **0064**: `professional_custom_fields` (text/number/select/date/
  boolean, applies_to) + `patient_custom_field_values`.
- **Ajustes → Campos propios**: CRUD de definiciones (crear/editar/eliminar/
  reordenar).
- **Ficha del paciente → Campos propios**: render dinámico por `field_type` +
  guardado (upsert por `(patient_id, custom_field_id)`).

### Bloque 6 — Google Meet en consultas
- `getValidGoogleAccessToken` refresca el token OAuth de Google (cifrado
  AES-256-GCM) si vence en <60s.
- `createGoogleMeetLink` crea un evento en Google Calendar con
  `conferenceData.createRequest` (`hangoutsMeet`) y devuelve el link.
- Al iniciar consulta **virtual + meet** se genera el link y se guarda en
  `consultations.video_link` (best-effort; no bloquea). Acción manual
  `generateMeetForConsultation` para generarlo después.
- Workspace: **Abrir Meet** / **Copiar link** / **Enviar por WhatsApp** +
  auto-open opcional (una vez por consulta).
- No requiere envs nuevas (reutiliza `GOOGLE_CLIENT_ID/SECRET`,
  `OAUTH_ENCRYPTION_KEY`).

### Bloque 7 — Equivalencias custom
- Migración **0065**: `equivalence_groups` + `equivalence_group_items`.
- Página **`/dashboard/equivalencias`** (link en sidebar, grupo "Clínico"):
  crear/editar/eliminar grupos, agregar alimentos con gramaje/medida, reordenar
  por botones.
- **`MacrosDonut`** (SVG inline, sin librería): segmentos proporcionales a las
  **kcal** de cada macro (P×4, C×4, G×9), kcal al centro.

---

## Verificación

| Check | Resultado |
|---|---|
| `pnpm typecheck` | ✅ limpio (5 proyectos) |
| `pnpm lint` | ✅ 0 errores (6 warnings preexistentes en archivos no tocados) |
| `pnpm --filter web build` | ✅ build correcto, nuevas rutas presentes |

---

## Pendientes / notas

- Aplicar las migraciones **0062–0065** en Supabase (SQL Editor) antes de usar
  las features en runtime.
- El reorder de equivalencias y de campos propios es por botones
  (subir/bajar), no drag&drop nativo, para mantener el bundle ligero.
- `applies_to = 'consultation'` en campos propios queda modelado en BD pero su
  render en la consulta es trabajo futuro (esta entrega cubre la ficha del
  paciente).
