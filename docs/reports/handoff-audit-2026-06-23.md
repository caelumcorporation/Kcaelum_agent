# Auditoría handoff Claude Design vs código actual — gap por pantalla

> Fecha: 2026-06-23 · Fase 1 del lote "Handoff completo".
> Generado por auditoría paralela (31 agentes, uno por mockup) contra el bundle
> en `docs/reference/handoff-claude-design/project/`.
> Sistema visual: **KCAELUM v8** (cream `#F5EFE4` + verde `#1F4E3D`, dark `#0E0D0B`).

## Resumen ejecutivo

- **31 pantallas auditadas.** 3 completas · 27 parciales · 1 inexistente.
- **El repo ya tiene casi todo construido.** Lotes previos (rediseño v8, workflow
  consulta v2, ficha unificada, finanzas, cockpit) dejaron componentes reales para
  la mayoría de pantallas. Esto **no es replicación desde cero** sino **alineación
  de gaps**: colores que difieren del token v8, layouts levemente distintos, copy
  exacto, y estados faltantes (error/expirado/éxito, loading, vacío).
- **Único net-new:** Catálogo E · Infra (toasts + Sentry dev banner). No existe nada.
- **Tokens v8 ya correctos** en `globals.css` y `tailwind.config.ts` (95%). Gaps
  residuales: falta `radio.tsx`/`checkbox.tsx`, color `warn` del badge difiere
  (`#6e5018` vs `#6B4D0F`), colores de alertas de consulta divergen del v8.

## Matriz de gaps

| # | Pantalla mockup | Estado | Gaps de severidad alta | Archivo(s) código |
|---|---|---|---|---|
| 1 | Design Tokens | ✅ completo | — (faltan radio/checkbox: media) | `globals.css`, `tailwind.config.ts` |
| 2 | Landing | 🟡 parcial | — (todo baja/media: marquee 38s vs 40s, hero anim, nombre dinámico preview) | `components/landing/*` |
| 3 | Dashboard Cockpit | ✅ completo | — (h1 38px vs 30px, search pill móvil: media) | `dashboard/page.tsx`, `cockpit-kpis.tsx` |
| 4 | Ficha de Paciente | 🟡 parcial | **avatar circular iniciales en hero, botones hero (Agendar/Armar plan/⋯), card "Ficha clínica resumen" ROW1, métrica "Esta semana" panel oscuro** | `patients/[id]/page.tsx`, `patient-snapshot.tsx` |
| 5 | Ficha Workspace | 🟡 parcial | **riel lateral sticky con tarjeta de perfil (avatar+badges+contacto), métricas peso/IMC/adher en riel** | `patients/[id]/page.tsx`, `patient-tabs.tsx` |
| 6 | Finanzas | 🟡 parcial | **sección de filtros no está en el mockup (desviación), columnas tabla difieren** + título "Finanzas" no "Ingresos del mes" | `finances/page.tsx`, `finances/*` |
| 7 | Nutri 1 · Uso diario | 🟡 parcial | **tabla pacientes: faltan cols "Última med." y "Adher." por paciente** | `patients/page.tsx`, `adherence/page.tsx`, `foods/page.tsx` |
| 8 | Nutri 2 · Biblioteca | 🟡 parcial | **(no unificar) botón "+ Nueva plantilla", badges visibilidad** | `plans/`, `templates/`, `recipes/`, `packages/` |
| 9 | Nutri 3 · Plan Builder | 🟡 parcial | **topbar editor (breadcrumb+h1 editable+badge+Vista previa/Guardar), layout 2-col (meals + sidebar sticky top-right)** | `plan-builder.tsx` |
| 10 | Nutri 4 · Settings + Auth | 🟡 parcial | **auth fullscreen sin header**, logo preview, accent picker swatches | `settings/page.tsx`, `(auth)/*` |
| 11 | Portal Paciente | 🟡 parcial | **card "próxima comida" en HOME, comida "Ahora" diferenciada en PLAN** | `portal/portal-app.tsx` |
| 12 | Portal · Agenda Chat Perfil | 🟡 parcial | **layout desktop 3-panel** (opcional), menú settings + logout en PERFIL | `portal/portal-app.tsx` |
| 13 | Portal · Invitación | 🟡 parcial | **CTA text color `#0E0D0B` no white, H1 Big Shoulders uppercase, botón "Empezar →"** | `p/[slug]/invitacion/*`, `patient-signup-form.tsx` |
| 14 | Portal · Acento tuneable | 🟡 parcial | **card comida próxima, progreso real (no 100%), día del plan "Día 40"** | `portal/portal-app.tsx` |
| 15 | Portal · Direcciones | 🟡 parcial | **3 variantes visuales** (cálido/oscuro/vibrante) — exploración, baja prioridad real | `portal/portal-app.tsx` |
| 16 | WF v2 · Timer flotante | ✅ completo | — (refinamiento hover: baja) | `active-consultation-badge.tsx` |
| 17 | WF v2 · Notas flotantes | 🟡 parcial | — (tags inline vs botones, keyframe kc-dot2: media/baja) | `consultations/notes-panel.tsx` |
| 18 | WF v2 · Anamnesis Primera | 🟡 parcial | — (botón Saltar, campos extra vs mockup: media) | `first-consult-anamnesis.tsx` |
| 19 | WF v2 · Anamnesis Seguimiento | 🟡 parcial | — (síntomas fill sólido, slider coloreado, alerta estructurada: media) | `followup-anamnesis.tsx` |
| 20 | WF v2 · Alertas contextuales | 🟡 parcial | — (colores warning `#D4B872` y critical `#B3261E` divergen: media) | `consultations/alerts.tsx`, `lib/consultations/alerts.ts` |
| 21 | WF v2 · Mi historial | 🟡 parcial | **chart SVG peso, grid mediciones 3-col, timeline visual, cards reportes oscuras** | `portal/portal-app.tsx` (HistorySection) |
| 22 | WF v2 · Sidebar colapsable | 🟡 parcial | — (tooltips visuales en colapsado, ícono logo: media) | `sidebar-nav.tsx` |
| 23 | Catálogo A · Auth | 🟡 parcial | **estado enlace expirado, estado éxito con redirect en reset-password** | `(auth)/forgot-password`, `reset-password` |
| 24 | Catálogo B · WhatsApp | 🟡 parcial | **modal composer con selector de plantilla + preview + confirmación post-envío** | `quick-fab.tsx`, `pending-today.tsx` |
| 25 | Catálogo C · Workflow | 🟡 parcial | **toggle Activos/Archivados, tabla pacientes cols, barra adherencia border-left, color picker tags** | `patients/page.tsx`, `manage-tags-modal.tsx`, `notes-timeline.tsx` |
| 26 | Catálogo D · Compliance | 🟡 parcial | **modal selector exportar datos (habeas data) con checkboxes + tamaños** | `terminos`, `privacidad`, `api/patients/[id]/export` |
| 27 | **Catálogo E · Infra** | ❌ **no existe** | **sistema de toasts (4 variantes) + provider/hook + SentryDevBanner** | net-new |
| 28 | Catálogo F · Dashboard | 🟡 parcial | — (hero estado nuevo-usuario, wizard interactivo: media) | `welcome-wizard.tsx`, `command-palette.tsx` |
| 29 | Catálogo G · Plan Builder | 🟡 parcial | **modal "usar plantilla", grid 2x2 validación clínica, timeline de versiones** | `plan-builder.tsx`, `plan-clinical-alerts.tsx` |
| 30 | Catálogo H · Seguridad | 🟡 parcial | **2FA 3 pasos + backup codes, tabla sesiones por dispositivo, drag&drop upload** | `settings/security/*`, `security-panel.tsx`, `image-uploader.tsx` |
| 31 | Showcase Dashboard v8-max | 🟡 parcial | **marquee stats oscuro, tabla "Actividad reciente" con barras adherencia inline** | `dashboard/page.tsx`, `cockpit-kpis.tsx` |

## Priorización de implementación

**Net-new (alta prioridad, autocontenido):**
- Bloque E · Infra: sistema de toasts + `SentryDevBanner`.

**Alineaciones rápidas y autocontenidas (alto ROI):**
- Tokens: `warn` del badge, colores de alertas de consulta (warning `#D4B872`,
  critical `#B3261E`) → alinear con v8.
- Landing: marquee 38s, animación de entrada hero, nombre dinámico en preview.
- Finanzas: título "Finanzas", eyebrow "control interno".

**Bloques grandes (requieren refactor de layout, más cuidado):**
- Ficha unificada (hero con avatar + botones + breadcrumb; "Esta semana"; riel sticky).
- Plan Builder (topbar editor + layout 2-col sticky).
- Portal (card próxima comida, "Ahora", Mi historial con charts/timeline).
- Settings + Auth (auth fullscreen, logo preview, accent swatches).
- Catálogo C/G/H (toggle archivados, validación clínica grid, 2FA pasos, sesiones).

## Notas de consistencia v8

- **Castellano peruano neutro, sin voseo** — el copy del código respeta la regla;
  un agente reportó "español de España" en `forgot-password` (revisar "olvidaste").
- **Tokens** ya son la fuente de verdad en `globals.css`; el handoff manda en
  divergencias cromáticas (alertas de consulta).
- Las **desviaciones intencionales** (features que el código tiene de más respecto
  al mockup, p.ej. filtros en Finanzas, tabs extra en portal, sidebar colapsable)
  se documentan en `docs/reports/handoff-decisions.md`.
</content>
</invoke>
