# Reporte — Workflow consulta v2

Mejoras de UX del workflow de consulta del nutricionista. Réplica de los
mockups oficiales de Claude Design en `docs/reference/screens/workflow-consulta-v2/`,
integrados con la lógica de datos real de Supabase.

**Verificación:** `pnpm --filter web typecheck` ✅ · `lint` ✅ (0 errores) ·
`build` ✅.

---

## Bloques y commits

| # | Bloque | Commit |
|---|--------|--------|
| 1 | Timer flotante de consulta activa | `feat(consultations): badge flotante de consulta activa visible desde cualquier pantalla` |
| 2 | Panel de notas flotantes (3 tabs) | `feat(consultations): panel de notas flotantes con 3 tabs (esta · anteriores · cuestionarios)` |
| 3 | Anamnesis diferencial (primera vs control) | `feat(consultations): anamnesis diferencial (primera vs seguimiento) + pre-llenado desde cuestionario + detección automática` |
| 4 | Alertas contextuales en el stepper | `feat(consultations): alertas contextuales priorizadas en el stepper` |
| 5 | Plantillas personalizables de anamnesis | `feat(consultations): plantillas personalizables de anamnesis por nutri` |
| 6 | Tab "Mi historial" en el portal | `feat(portal): tab "Mi historial" del paciente con consultas + mediciones + planes + reportes (sin notas internas)` |
| 7 | Sidebar colapsable | `feat(dashboard): sidebar colapsable con persistencia + responsive` |
| 8 | Quick action "copiar anamnesis anterior" | Incluido en el Bloque 3 |

---

## Migraciones nuevas

> ⚠️ Aplicar en orden en Supabase → SQL Editor antes del deploy.

- **`0051_consultation_first_anamnesis.sql`** — columnas `first_visit_*` +
  `is_first_visit` en `consultations` (anamnesis de primera consulta).
- **`0052_anamnesis_templates.sql`** — tabla `anamnesis_templates`
  (plantillas por nutri) + RLS + índice.
- **`0053_patient_history_rpc.sql`** — RPC `get_patient_history(uuid)`
  `SECURITY DEFINER` que devuelve consultas + mediciones + planes + reportes
  **sin** `internal_notes`. (No estaba en el plan original 0051/0052; se añadió
  como contrato público del Bloque 6.)

Todo el código que lee las columnas/tablas nuevas es **tolerante**: si la
migración aún no se aplicó, cae a defaults sin romper la página (mismo patrón
que branding 0028/0029).

---

## Detalle por bloque

### 1 · Timer flotante
- `components/dashboard/active-consultation-badge.tsx` — círculo 56 px (44 px
  colapsado), tiempo `MM:SS` / `H:MM:SS`, anillo pulsante por duración
  (verde 0–30 · ámbar 30–60 · rojo +60), tooltip, click → consulta, click
  derecho → menú (Ir / Pausar / Finalizar). Tick con `requestAnimationFrame`
  throttle a 1 s.
- `components/dashboard/active-consultation-banner.tsx` — banner global cuando
  la consulta lleva +2 h abierta.
- `layout.tsx` — query de consulta `in_progress` + binding de acciones; badge
  en el sidebar (encima del footer), banner en `main`.
- Keyframes `kc-ring-g/y/r` en `globals.css`.

### 2 · Notas flotantes
- `components/dashboard/consultations/notes-panel.tsx` — drawer en el panel
  derecho, 3 tabs (Esta consulta · Anteriores · Cuestionarios), autoguardado
  cada 5 s + al blur/desmontar, indicador "Guardado hace X seg", atajos
  `⌘/` (enfocar) y `⌘⇧T` (marca de tiempo), chips rápidos `#importante`
  `#seguir` `#siguiente-consulta`, minimizar/expandir, modal de respuestas.
- Persistencia en `consultations.internal_notes` vía `saveConsultationNotes`.

### 3 · Anamnesis diferencial
- `first-consult-anamnesis.tsx` — motivo, historia médica (chips), antecedentes
  familiares, hábitos (ejercicio/sueño/estrés/alcohol/tabaco), tratamientos
  previos, objetivos, expectativas. Banner "Pre-llenar campos" si hay
  cuestionario.
- `followup-anamnesis.tsx` — relato/síntomas/cumplimiento/medicación + quick
  action "copiar anamnesis anterior" (modal de preview) + banner de alerta de
  adherencia.
- Detección automática primera vs control por conteo de consultas previas, con
  toggle de override. Server actions `saveFirstConsultAnamnesis` y
  `prefillFromOnboardingResponse` (solo rellena campos NULL).

### 4 · Alertas contextuales
- `lib/consultations/alerts.ts` — `getConsultationAlerts()`: cuestionario
  pendiente (info), plan por vencer (info/atención), adherencia baja (crítico),
  sin medición reciente (atención). Priorizadas crítico → atención → info.
- `components/dashboard/consultations/alerts.tsx` — banner entre stepper y card,
  3 severidades con border-left por color.

### 5 · Plantillas de anamnesis
- Tabla `anamnesis_templates` + CRUD en Settings (tab "Plantillas anamnesis"):
  crear/editar/eliminar, secciones con reordenar (flechas), marcar default.
- `anamnesis-template-picker.tsx` — selector "Usar plantilla" en el paso de
  anamnesis que muestra las secciones como guía/checklist.

### 6 · Mi historial (portal)
- Sección "Historial" en `portal-app.tsx`: planes (vigente + anteriores),
  mediciones (inicial/actual/cambio), consultas (timeline), reportes
  semanales (expandibles). **Nunca** muestra `internal_notes`.
- Carga server-side con el service client (sin seleccionar `internal_notes`).
- RPC `get_patient_history` + server action `getPatientHistoryByToken` como
  contrato público reutilizable.

### 7 · Sidebar colapsable
- Toggle colapsar/expandir, persistencia en
  `localStorage["kcaelum:sidebar-collapsed"]`, ancho 224↔64 px con transición,
  solo iconos + tooltips al colapsar, badge del timer en modo círculo.
- Responsive: arranca colapsado en pantallas < 768 px sin preferencia guardada.

---

## Pendientes 🟡

- 🟡 **Mobile overlay del sidebar (Bloque 7.2):** en < 768 px el sidebar
  arranca colapsado, pero se conserva la nav móvil existente (lista) en vez de
  un overlay temporal nuevo. Evita regresión de la navegación móvil actual.
- 🟡 **Plantillas → render dinámico de campos (Bloque 5.3):** el selector
  muestra las secciones de la plantilla como guía/checklist; aún no reescribe
  el formulario de anamnesis con campos dinámicos por plantilla.
- 🟡 **Adherencia real (Bloques 3/4):** la alerta y el banner usan el último
  `reported_compliance` guardado y la caída entre consultas previas; no hay
  todavía un cálculo de adherencia basado en `meal_logs`.
- 🟡 **Tags `#` con coloreado al guardar (Bloque 2.2):** se ofrecen como chips
  de inserción rápida; el coloreado inline en el textarea no es posible
  (limitación nativa), se mantiene como inserción.

---

## Después de aplicar

1. Aplicar `0051`, `0052`, `0053` en Supabase (en ese orden).
2. Push + deploy Vercel.
3. Smoke test (ver `PROMPT-workflow-consulta-v2.md` §"Después de que CC termine").
