# Prompt para Claude Design — Mapeo de casuísticas Lote 4

> **Cómo usar:**
> 1. Abre Claude Design (`https://claude.ai/design` o desde el menú de Claude.ai).
> 2. Nuevo proyecto: "KCAELUM Nutrition — Catálogo de estados".
> 3. Sube como referencia los HTML de `docs/reference/` (los `patient-detail-*.html` y `kcaelum-visual-v8.html`).
> 4. Apunta Claude Design al repo: `github.com/caelumcorporation/kcaelum_nutrition` (rama main).
> 5. Pega el prompt entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.

---

=== PEGAR DESDE AQUÍ ===

## Contexto del producto

KCAELUM Nutrition es un SaaS para nutricionistas peruanos. Atienden pacientes, arman planes alimenticios (con IA o manuales), llevan agenda, cobran consultas, mandan recordatorios. El producto compite con Almendra.io con foco en mercado LATAM.

Estado del producto: web funcional end-to-end. Sistema visual v8 **locked** (no cambia). Hay un nuevo lote de features en desarrollo (Lote 4 — "cerrar nutri al 100%") que va a generar ~20 pantallas nuevas.

Tu trabajo NO es rediseñar nada. Es **mapear todas las casuísticas/estados** de cada pantalla nueva, para que el equipo tenga un catálogo visual de referencia antes del smoke test.

## Sistema visual (locked, NO modificar)

### Tokens
```
--bg: #F5EFE4              (cream cálido, fondo principal)
--bg-elevated: #FFFFFF
--bg-soft: #FBF7EC
--fg: #1A1714              (texto principal)
--fg-muted: #5C503F
--fg-faint: #9A8F76
--border: #E5DECE
--accent: #1F4E3D          (verde botánico — acción primaria)
--accent-bright: #2A6B53
--accent-glow: rgba(31, 78, 61, 0.10)
--radius: 8px
```

### Tipografía
- **Big Shoulders Display 700-900**: headlines de impacto, números grandes, KPIs, h1.
- **Inter Tight 400-600**: subtítulos, h2/h3, párrafos importantes.
- **Geist 400-500**: body, UI controls, botones.
- **Geist Mono 400-500**: eyebrows uppercase, tags, data tabular, breadcrumbs.

### Patrones reutilizables
- **Eyebrow pill**: Geist Mono 11px UPPERCASE letter-spacing 0.16em, color accent, dot pulsing.
- **Card**: bg `--bg-elevated`, border 1px `--border`, radius 14px, padding 22-32px.
- **Featured card**: bg `--accent` (verde), texto blanco.
- **Botón primary**: bg `--fg` o `--accent`, text white, padding 11px 16px, radius 8px.
- **Botón secondary**: bg `--bg-elevated`, border `--border-strong`, hover border `--fg`.
- **Marquee divider**: line `--border-strong` 1px + texto mono entre secciones.

Referencias visuales obligatorias (apuntá al repo y abrí estos archivos):
- `docs/reference/kcaelum-visual-v8.html` — landing y patrones base.
- `docs/reference/patient-detail-D-tabs-dashboard.html` — ficha paciente con dashboard.
- `docs/reference/patient-detail-E-empty-state.html` — empty states con onboarding card.
- `docs/reference/patient-detail-F2-modal-iniciar-consulta-v2.html` — modal 4 tipos.
- `docs/reference/patient-detail-G-consulta-en-curso.html` — stepper de 5 pasos.
- `docs/reference/patient-detail-H-onboarding-link.html` — split vista nutri/paciente.
- `docs/reference/patient-detail-K-cuestionario-desktop.html` — desktop responsive.

Cualquier nueva pantalla debe coexistir visualmente con estas.

## Tarea: mapear casuísticas de las pantallas nuevas

Para cada pantalla del Lote 4 abajo listada, generá artboards mostrando:

1. **Estado con data realista** (paciente "Bruno Chávez", "María Quispe", "Joaquín Camborda" — usa nombres peruanos creíbles).
2. **Estado vacío** (cuando no hay data — paciente nuevo, sin mediciones, sin plan, etc.).
3. **Estado loading** (skeletons coherentes con el sistema v8).
4. **Estado error** (mensajes claros, sin tecnicismos).
5. **Estado responsive** mobile (donde aplique — onboarding paciente sí, dashboard del nutri secundario).
6. **Hover/active/disabled** de los controles críticos (botones primary, dropdowns, modales).

## Pantallas a mapear (organizadas por bloque del Lote 4)

### Bloque A — Auth + Datos

1. **`/forgot-password`** — form de email, estado enviado (success message anti-enumeración), estado error genérico.
2. **`/reset-password`** — form 2 campos password+confirm, estado password mismatch, estado sesión expirada, estado éxito antes de redirect.
3. **`/auth/confirm-email`** — estado pendiente con CTA "Reenviar", estado reenviado.
4. **Banner setup incompleto** en dashboard — variante "0% configurado" hasta "80% configurado".

### Bloque B — WhatsApp copy

5. **Modal "Quick send WhatsApp"** — selector de plantilla, preview con variables resueltas, 2 CTAs (Copiar / Abrir WhatsApp), confirmación post-envío.
6. **Widget "Pendientes de hoy"** en dashboard — lista de recordatorios pendientes con "Copiar y abrir WhatsApp" inline.

### Bloque C — Workflow operativo

7. **Lista de pacientes con búsqueda + filtros + tags** — estado lleno, estado filtrado, estado vacío después de filtrar, chip de tag aplicado.
8. **Modal CRUD de tags** — crear tag con color picker, editar, eliminar con confirmación.
9. **`/dashboard/adherence`** — tabla con todos los pacientes ordenada por adherencia, alertas rojas (<40%), amarillas (40-70%), verdes (>70%), estado vacío.
10. **Modal "Archivar paciente"** — confirmación con preview de qué se conserva.
11. **Lista de pacientes archivados** — toggle desde lista principal, con CTA "Restaurar".
12. **Modal "Eliminar permanentemente"** — doble confirmación, mensaje claro de irreversibilidad.
13. **Tab Notas funcional en ficha paciente** — timeline cronológico mezclando notas, consultas, mediciones, planes, WhatsApp enviados, pagos. Filtros por tipo. Estado vacío.
14. **Modal "Invitar paciente con link de onboarding"** — form mínimo (nombre + email + WhatsApp) + 3 botones share post-creación.

### Bloque D — Clínica + Compliance

15. **`/terminos` y `/privacidad`** — páginas públicas con estructura legal clara, header brand KCAELUM.
16. **Checkbox T&C en signup** — variante sin marcar (botón disabled), marcado (habilitado).
17. **Modal "Exportar datos del paciente"** — selector de qué incluir, preview de tamaño, botón Descargar ZIP.
18. **Disclaimer médico-legal en PDF** — pie del PDF con texto default o custom del nutri.

### Bloque E — Infra

19. **Banner de Sentry capturó error** — solo aparece en dev, link al issue.
20. **Toast notifications** — variantes success / error / info / warning con sistema v8.

### Bloque F — Operación diaria

21. **Wizard de bienvenida primer login** — 5 pasos (Perfil / Logo / Sede / Tarifas / Primer paciente) con progress bar, estado completado, estado saltado.
22. **FAB (botón flotante) en dashboard** — colapsado, expandido con menú de acciones rápidas.
23. **Modal "Mensaje rápido a paciente"** — search de paciente + composer + plantilla picker.
24. **Modal "Calculadora rápida"** — inputs (peso/altura/edad/sexo/actividad) con outputs en vivo (IMC, GEB, GET, macros sugeridos).
25. **Dashboard home con métricas reales** — variantes: nutri nuevo (todo vacío), nutri activo (con data), nutri inactivo (pacientes >30d sin actividad — alerta).
26. **Búsqueda global Cmd+K** — input modal centrado, resultados por categoría (pacientes / planes / alimentos / acciones), estado vacío, estado loading.

### Bloque G — Plan builder ampliado

27. **Lista de plantillas de plan** — grid de cards con nombre, modo, macros, badge "público/privado".
28. **Modal "Usar template"** al crear plan nuevo — selector con preview de macros.
29. **Vista de versionado de planes** — timeline horizontal de versiones del mismo paciente con macros comparados.
30. **Vista "Lista de compras agregada"** — formato print-friendly con cantidades sumadas por categoría.
31. **Alertas de validación clínica suave** en plan builder — badges "⚠️ Revisar" en cada macro con razón, sin bloquear submit.

### Bloque H — Seguridad

32. **Settings → Seguridad → Activar 2FA** — flow de 3 pasos (generar secret, QR code, verificar OTP), backup codes display.
33. **Settings → Sesiones activas** — lista de devices con device + IP + ubicación + última actividad, CTA "Cerrar sesión" en cada uno.
34. **Paso 0 de onboarding paciente — consentimiento informado** — checkbox + texto legal expandible, sin aceptar no avanza.
35. **Settings → Mi marca → upload de logo/foto** (vs URL actual) — drag and drop, preview, validación de tamaño/formato.

### Pendientes técnicos visuales

36. **Editor visual de plantillas de cuestionario** — drag & drop de pasos, edición de preguntas, preview del paciente lado a lado.

## Cómo entregar

Organiza los artboards en estos folders dentro del proyecto Claude Design:

```
KCAELUM Nutrition — Catálogo de estados
├── Bloque A — Auth + Datos          (banners, forms recovery, confirm email)
├── Bloque B — WhatsApp              (modales, widgets)
├── Bloque C — Workflow              (pacientes, adherencia, archivado, notas)
├── Bloque D — Compliance            (legal, export, disclaimer)
├── Bloque E — Infra                 (toasts, banners dev)
├── Bloque F — Dashboard daily       (wizard, FAB, métricas, Cmd+K)
├── Bloque G — Plan builder ampliado (templates, versionado, validación)
└── Bloque H — Seguridad             (2FA, sesiones, consentimiento, uploads)
```

Cada artboard con título descriptivo `<nro pantalla> · <nombre> · <estado>`. Ej:
- `09 · Adherencia · estado con data`
- `09 · Adherencia · estado vacío`
- `09 · Adherencia · loading`
- `09 · Adherencia · error`

## Reglas

1. **Cero rediseño**. Solo respeta y aplica el sistema v8 locked. Si encontrás algo que querés mejorar, anotalo como comentario en el artboard ("propuesta opcional: …") pero no lo apliques.
2. **Datos realistas peruanos**. Nombres, alimentos peruanos (quinua, palta, pollo, lomo saltado, ceviche), números S/ no $, fechas en formato local.
3. **Empty states amables**. CTA clara, ilustración mínima o icon, copy en castellano neutro sin voseo.
4. **Loading states con skeletons** del color `--border-strong`, no spinners genéricos.
5. **Error states con copy claro y CTA de recuperación**, sin "Algo salió mal :(" genérico.
6. **Castellano neutro peruano** sin voseo (no "tenés", sí "tienes"). Sin argentinismos.
7. Mobile views solo para las pantallas del paciente (onboarding) — el resto es desktop-first.

## Cuando termines

Exportá el proyecto completo como PDF + HTML standalone y avisanos para sumarlo a `docs/reference/catalogo-estados-lote4/` del repo. Lo voy a usar como spec visual de validación cuando termine el código.

=== FIN ===
