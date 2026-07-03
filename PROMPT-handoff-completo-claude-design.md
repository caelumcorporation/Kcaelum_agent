# Handoff completo de Claude Design — replica pixel-perfect TODO (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que NO hay otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega TODO lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 6-8 horas autónomas. **Lote MÁS GRANDE del proyecto.**

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá", "dejá", "vení", "querés", "sabés", "podés". Usa siempre formas de "tú": haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega, deja, ven, quieres, sabes, puedes.

Esta regla aplica a UI, mensajes de error, copy de emails, comentarios de código, mensajes de commit. Es **inquebrantable**.

## Misión

El usuario (Bruno) exportó desde Claude Design un **handoff bundle completo** del proyecto KCAELUM Nutrition. Está en `docs/reference/handoff-claude-design/` del repo (91 archivos, ~30 HTML de mockups + README + screenshots + design tokens).

**Tu trabajo: replicar pixel-perfect TODOS los mockups del handoff** en el código existente. No es cherry-picking — es replicación 1:1 de TODO.

## Antes de cualquier cosa

### Paso 0.A — Lee el README

```
Read docs/reference/handoff-claude-design/README.md
```

Sigue sus instrucciones. Es la fuente de verdad oficial de Claude Design.

### Paso 0.B — Lee el archivo principal

```
Read docs/reference/handoff-claude-design/project/Kcaelum - App completa.html
```

**Léelo FULL, sin truncar**. Es el archivo maestro que el usuario tenía abierto cuando exportó el handoff.

Después lee los archivos que importa: shared CSS, scripts, componentes, design tokens (especialmente `Design Tokens - Handoff.dc.html`).

### Paso 0.C — Lee los ~30 mockups individuales

Cada archivo `.dc.html` en `docs/reference/handoff-claude-design/project/` es una pantalla del catálogo. Lista:

```
Landing.dc.html                                  → app/page.tsx
Dashboard Cockpit.dc.html                        → app/(dashboard)/dashboard/page.tsx
Ficha de Paciente.dc.html                        → app/(dashboard)/dashboard/patients/[id]/page.tsx
Ficha Workspace.dc.html                          → variante de la ficha
Finanzas.dc.html                                 → app/(dashboard)/dashboard/finances/page.tsx
Pantallas Nutri 1 - Uso diario.dc.html           → adherencia, citas, alertas, búsqueda global
Pantallas Nutri 2 - Biblioteca.dc.html           → planes, plantillas, alimentos, recetas, packs
Pantallas Nutri 3 - Plan Builder.dc.html         → plan builder editor
Pantallas Nutri 4 - Settings + Auth.dc.html      → 8 tabs settings + auth pages
Portal Paciente.dc.html                          → portal home + plan + mediciones
Portal Paciente - Agenda Chat Perfil.dc.html     → portal agenda + chat + perfil
Portal Paciente - Invitacion.dc.html             → /p/[slug]/invitacion + signup paciente
Portal - Acento tuneable.dc.html                 → branding tuneable per-nutri (4 colores)
Portal Paciente - Direcciones.dc.html            → 3 variantes visuales del portal

Workflow v2 - 1 Timer flotante.dc.html           → ActiveConsultationBadge sidebar
Workflow v2 - 2 Notas flotantes.dc.html          → panel notas con 3 tabs (esta/anteriores/cuestionarios)
Workflow v2 - 3 Anamnesis Primera.dc.html        → anamnesis primera consulta
Workflow v2 - 4 Anamnesis Seguimiento.dc.html    → anamnesis seguimiento
Workflow v2 - 5 Alertas contextuales.dc.html     → alertas en stepper consulta
Workflow v2 - 6 Mi historial paciente.dc.html    → tab "Mi historial" en portal paciente
Workflow v2 - 7 Sidebar colapsable.dc.html       → sidebar dashboard colapsable

catalogo/bloque-a-auth.dc.html                   → estados auth (signup, login, recovery, etc.)
catalogo/bloque-b-whatsapp.dc.html               → estados WhatsApp composer + recordatorios
catalogo/bloque-c-workflow.dc.html               → estados workflow (tags, archivado, audit)
catalogo/bloque-d-compliance.dc.html             → estados legal (T&C, privacidad, habeas data)
catalogo/bloque-e-infra.dc.html                  → toasts, banners dev
catalogo/bloque-f-dashboard.dc.html              → wizard bienvenida, FAB, Cmd+K, métricas
catalogo/bloque-g-planbuilder.dc.html            → estados plan builder
catalogo/bloque-h-seguridad.dc.html              → 2FA, sesiones activas, consentimiento
catalogo/showcase-dashboard-v8-max.dc.html       → showcase dashboard
```

## Reglas inquebrantables

1. **Castellano peruano neutro, sin voseo** (regla #1 de arriba).
2. TypeScript estricto, cero `any`.
3. Server Components por defecto.
4. RLS y backend NO se tocan a menos que se indique.
5. NO romper APIs existentes (Server Actions, endpoints).
6. **Sistema visual v8 LOCKED** — usa exactamente los tokens del `Design Tokens - Handoff.dc.html`.
7. Migraciones aditivas e idempotentes.
8. NO usar `<img>` — usar `next/image`.
9. NO inventes datos — usa los del mockup (María Quispe, Briana Piñón, Bruno Chávez, soles peruanos, alimentos peruanos).

## Detente y pregunta antes de:

- DROP / DELETE / TRUNCATE.
- Tocar `.env*` o secretos.
- Aflojar RLS.
- Cambiar fuentes del PDF.
- Cualquier acción irreversible que no se deshaga con `git revert`.

---

## Fase 1 — AUDITORÍA EXHAUSTIVA (antes de codear)

Genera `docs/reports/handoff-audit-2026-06-23.md` con TABLA MATRIZ:

```markdown
| Pantalla mockup | Archivo HTML | Código actual | Gap detectado |
|---|---|---|---|
| Landing | Landing.dc.html | app/page.tsx | ej. "Falta watch widget en hero" |
| Dashboard Cockpit | Dashboard Cockpit.dc.html | app/(dashboard)/dashboard/page.tsx | "Falta sección agenda hoy" |
| ... (los ~30 mockups) | ... | ... | ... |
```

**OBLIGATORIO**: para cada uno de los ~30 mockups, listar lo que falta vs lo que ya está.

Si hay desviaciones intencionales (ej. el mockup tiene algo que NO se puede implementar por restricciones técnicas), documentar en `docs/reports/handoff-decisions.md`.

Commit: `docs(audit): handoff Claude Design vs código actual - gap por pantalla`.

---

## Fase 2 — IMPLEMENTACIÓN POR BLOQUES

### Bloque 1 — Design Tokens + base

Lee `Design Tokens - Handoff.dc.html`. Verifica que `apps/web/app/globals.css` matchee 100%:
- Tokens cream (`--bg`, `--fg`, `--accent`, etc.).
- Tokens dark theme.
- Tipografías (Big Shoulders Display, Inter Tight, Geist, Geist Mono).
- Variables de spacing si hay.
- Variables de motion (`kc-up`, `kc-draw`, `kc-risk-pulse`, etc.).

Si hay nuevos tokens en el handoff, agrégalos. Si hay diferencias, **el handoff manda**.

Commit: `feat(tokens): alinear design tokens con handoff de Claude Design`.

### Bloque 2 — Landing

Replica pixel-perfect `Landing.dc.html` en `apps/web/app/page.tsx` + `components/landing/*`.

**Crítico**:
- Hero asimétrico con headline + sub copy + 2 CTAs + dashboard preview.
- Si hay watch widget flotante con "VAMOS, BRIANA / DÍA 40 / RESTANTE 670" → impleméntalo.
- Marquee mono entre secciones.
- Features grid asimétrico.
- Pricing.
- CTA + footer.

Commit: `feat(landing): replica pixel-perfect del handoff`.

### Bloque 3 — Dashboard Cockpit + Sidebar

Replica `Dashboard Cockpit.dc.html` + `Workflow v2 - 7 Sidebar colapsable.dc.html`:
- Header con texto contextual ("X citas hoy y Y cosas que necesitan tu atención").
- Sección AGENDA DE HOY con cards de citas.
- Sección NECESITAN TU ATENCIÓN con alertas priorizadas.
- KPIs (Pacientes activos, Próximas citas, Ingresos, Adherencia).
- Card oscura grande de Adherencia con sparkline.
- Sidebar agrupada (principal / CLÍNICO / NEGOCIO) con badges dinámicos.
- Sidebar colapsable persistente (localStorage).
- Pill "Buscar · ⌘K" en topbar.
- Botón "+ Nuevo paciente" arriba derecha.

Commit: `feat(dashboard): cockpit + sidebar agrupada colapsable matching handoff`.

### Bloque 4 — Ficha de Paciente UNIFICADA

**Gap importante reportado por el usuario**: la ficha de Briana Piñón se ve distinta a la de TEST PACIENTE DC. Hay que **unificar** para que TODOS los pacientes se vean igual.

Replica `Ficha de Paciente.dc.html` (y `Ficha Workspace.dc.html` si es variante extendida) en:
- `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`

Estructura debe ser idéntica para todos:
- Header: avatar + nombre + tags + contacto + acciones.
- Tabs: Resumen · Ficha clínica · Mediciones · Planes · Adherencia · Notas · Chat · Reportes · Indicaciones.
- Tab Resumen: 3 cards quick view (Objetivo + Motivación · Plan vigente · Adherencia con sparkline) + gráfico de evolución de peso oscuro + antropometría grid + ficha clínica resumen.

Eliminar la versión simplificada "TEST PACIENTE DC". Todos los pacientes usan el mismo componente, condicional por data disponible.

Commit: `feat(patients): ficha unificada matching handoff (sin variantes raras)`.

### Bloque 5 — Finanzas

Replica `Finanzas.dc.html` en `apps/web/app/(dashboard)/dashboard/finances/page.tsx`.

Commit: `feat(finances): replica handoff`.

### Bloque 6 — Pantallas Nutri 1 · Uso diario

Replica `Pantallas Nutri 1 - Uso diario.dc.html`:
- Búsqueda global Cmd+K mejorada (con preview, categorías, atajos visibles, recientes/sugeridos cuando vacío, highlight de texto, navegación ↑↓ documentada).
- Agenda · vista calendario (mensual + semanal + diaria + agenda).
- Adherencia · vista global.
- Alertas · centro de alertas.

Commit: `feat(daily): pantallas uso diario matching handoff`.

### Bloque 7 — Pantallas Nutri 2 · Biblioteca

Replica `Pantallas Nutri 2 - Biblioteca.dc.html`:
- Planes (con botón "+ Nuevo plan" → modal de selección de paciente + modalidad).
- **Plantillas (con botón "+ Nueva plantilla" → wizard CRUD)** ← gap reportado por usuario.
- Alimentos, Recetas, Packs.

**Gaps importantes a resolver**:
- En `/dashboard/plans`, agregar botón "+ Nuevo plan" funcional (hoy dice "crea uno desde la ficha de cualquier paciente"). El botón abre modal: selecciona paciente + modalidad → redirect al plan builder.
- En `/dashboard/templates`, agregar botón "+ Nueva plantilla" funcional (hoy dice "desde la vista de cualquier plan"). El botón abre wizard para crear template from scratch.

Commit: `feat(library): biblioteca completa con crear desde lista (planes + plantillas)`.

### Bloque 8 — Plan Builder

Replica `Pantallas Nutri 3 - Plan Builder.dc.html`:
- Wizard con todos los modos (intercambios, equivalencias, estricto, semanal, IA).
- Modo deportista (acordeones E1-E10).
- Validaciones clínicas.
- Vista previa modal.

Commit: `feat(plans): plan builder matching handoff`.

### Bloque 9 — Settings + Auth

Replica `Pantallas Nutri 4 - Settings + Auth.dc.html`:
- 8 tabs Settings (Mi marca, Sedes, Apps, Pagos, Plantillas WA, Plantillas cuestionario, Reservas, Legal).
- Auth: signup, login, forgot-password, reset-password, confirm-email con TODOS los estados del handoff.

Commit: `feat(settings+auth): replica handoff completa`.

### Bloque 10 — Portal Paciente

Replica los 4 archivos del portal:
- `Portal Paciente.dc.html` (home + plan + mediciones).
- `Portal Paciente - Agenda Chat Perfil.dc.html` (agenda + chat + perfil).
- `Portal Paciente - Invitacion.dc.html` (landing invitación + signup).
- `Portal - Acento tuneable.dc.html` (branding heredado 4 acentos).
- `Portal Paciente - Direcciones.dc.html` (3 variantes visuales).

Aplicar en `apps/web/app/p/[slug]/portal/[token]/*` + `apps/web/components/portal/*`.

Commit: `feat(portal): paciente completo matching handoff`.

### Bloque 11 — Workflow v2 (consulta)

Replica los 7 archivos `Workflow v2 - *`:
1. Timer flotante consulta activa en sidebar.
2. Panel notas flotantes con 3 tabs (esta consulta · anteriores · cuestionarios).
3. Anamnesis Primera consulta (campos completos: motivo, historia médica, antecedentes familiares, hábitos, expectativas).
4. Anamnesis Seguimiento (relato semana + síntomas + cumplimiento + cambios medicación).
5. Alertas contextuales en stepper (info/atención/crítico).
6. Tab "Mi historial" en portal paciente (sin notas internas del nutri).
7. Sidebar colapsable (cubierto en Bloque 3).

**Detección automática del tipo de consulta** (primera vs seguimiento) según si hay consultas previas. Override manual con toggle.

**Pre-llenado desde cuestionario asincrónico** si existe.

**Migraciones**:
- Las migraciones `0051_consultation_first_anamnesis.sql`, `0052_anamnesis_templates.sql` y `0053_patient_history_rpc.sql` YA EXISTEN en el repo (ya las generó CC en una pasada anterior). NO las crees de nuevo.
- Si necesitas migraciones adicionales (ej. extender plantillas con secciones nuevas), usa el siguiente correlativo disponible (0054+).

Commit: `feat(consultations): workflow v2 completo (anamnesis diferencial + notas + timer + alertas + historial)`.

### Bloque 12 — Catálogo de estados (8 bloques)

Replica los archivos `catalogo/bloque-*.dc.html`:
- Bloque A · Auth (estados signup, login, recovery, confirm).
- Bloque B · WhatsApp (composer, log, recordatorios).
- Bloque C · Workflow (tags, archivado, audit).
- Bloque D · Compliance (T&C, privacidad, habeas data).
- Bloque E · Infra (toasts, banners).
- Bloque F · Dashboard (wizard, FAB, Cmd+K, métricas).
- Bloque G · Plan Builder.
- Bloque H · Seguridad (2FA, sesiones, consentimiento).

Asegurar que TODOS los estados (vacío, loading, error, hover) estén implementados en las pantallas correspondientes.

Commit: `feat(states): catálogo completo de estados matching handoff`.

### Bloque 13 — Showcase Dashboard v8 (max)

Revisar `catalogo/showcase-dashboard-v8-max.dc.html`. Si tiene mejoras adicionales al cockpit del Bloque 3, aplicarlas.

Commit: `feat(dashboard): showcase v8 max aplicado`.

---

## Fase 3 — VERIFICACIÓN

```bash
pnpm typecheck
pnpm lint
pnpm --filter web test
pnpm --filter web build
```

Todo verde.

## Fase 4 — REPORTE FINAL

`docs/reports/handoff-completo-2026-06-23.md` con:
- Tabla de los 13 bloques + commits.
- Migraciones nuevas (0053 + 0054).
- Pendientes documentados como "🟡".
- Screenshots comparativos (si los puedes generar con Puppeteer).

Commit final: `docs: reporte handoff completo Claude Design replicado pixel-perfect`.

=== FIN ===

---

## 📋 Después de que CC termine

1. **Aplicar migraciones nuevas** en Supabase:
   - `supabase/migrations/0053_consultation_first_anamnesis.sql`
   - `supabase/migrations/0054_anamnesis_templates.sql`
2. Push a GitHub.
3. Verificar deploy de Vercel.
4. Smoke test visual: abrir cada pantalla del deploy y compararla con el HTML correspondiente del handoff.

## ⏱️ Estimado

**6-8 horas autónomas**. Es el lote más grande del proyecto.

## ⚠️ Crítico

Si CC se queda sin contexto a la mitad, **NO va a pisar lo ya commiteado** (sigue el patrón de "1 commit por bloque"). Bruno puede retomar con CC nuevo apuntando al PROMPT y arrancará desde el siguiente bloque sin terminar.
