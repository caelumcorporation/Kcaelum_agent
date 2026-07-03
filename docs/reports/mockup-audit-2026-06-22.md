# Auditoría Mockup vs Código — 22 jun 2026

> Fuente: `docs/reference/kcaelum-app-completa.html` (mockup oficial aprobado),
> extraído a `docs/reference/screens/<id>.html` (25 pantallas navegables).
> Comparado contra el código actual en `apps/web/`.
> Método: 10 agentes de auditoría read-only en paralelo, una por grupo de pantallas.

Leyenda: ✅ ya está · ⚠️ parcial · ❌ falta.

---

## Resumen ejecutivo (prioridad de implementación)

| # | Bloque | Estado global | Severidad |
|---|--------|---------------|-----------|
| 2 | Sidebar agrupada + topbar | ⚠️ sidebar lineal, falta agrupación + topbar | Alta (afecta todo) |
| 1 | Dashboard Cockpit | ⚠️ faltan AgendaHoy, deltas KPI, pulso alertas | Alta |
| 3 | Ficha paciente | ⚠️ faltan Objetivo card, ficha-clínica resumen, IMC bar, picker funcional | Alta |
| 4 | Finanzas | ⚠️ falta Métodos de pago + botón Registrar pago | Media |
| 5 | Set 1 · Uso diario | ⚠️ Cmd+K ✅; Citas necesita vista calendario semanal | Alta (Citas) |
| 6 | Set 2 · Biblioteca | ⚠️ Planes sin macros, Recetas tabla→grid, Packs sin card dark | Media |
| 7 | Set 3 · Plan Builder | ⚠️ ~75%: falta sidebar sticky, alertas inline, hora comida | Media |
| 8 | Set 4 · Settings + Auth | ⚠️ Settings ok; Auth faltan muchos estados | Alta (Auth) |
| 9 | Portal Home/Plan/Medi | ⚠️ faltan macros, day selector, meal status, tabs chart | Alta |
| 10 | Portal Agenda/Chat/Perfil | ⚠️ falta goal range card, badges chat | Media |
| 11 | Portal Invitación/Signup | ⚠️ microcopy CTA + login link | Baja |
| 12 | Branding 4 acentos | ✅ derivación correcta; falta picker de presets | Baja |
| 13 | Landing | ✅ 85-90%: ajustes de tipografía menores | Baja |
| 15 | Términos/Privacidad | ❌ contenido placeholder, falta copy real 8 secciones | Media |
| 16 | Catálogo de estados | ⚠️ varios loading/error/empty faltan | Media |

---

## Bloque 1 — Dashboard Cockpit (`dashboard`)

### GAP
- ❌ **Sección "Agenda de hoy"** — no existe. Mockup: header "Agenda de hoy · 4 citas" + "Ver calendario →", cita actual resaltada (bg verde, "Ahora", botón "Unirse" para virtual), 3 citas más con badges (Presencial / Revisar / Nueva).
- ⚠️ **"Necesitan tu atención"** — existe pero falta: dot con pulso (`kc-dotpulse`) en alerta roja, distinción visual por tipo (rojo adherencia / tan plan-vence / tan cobro), chevron →, botón "Ver todas las alertas".
- ⚠️ **KPIs** — faltan deltas: "+3 sem." (pacientes), "+12%" (ingresos), "+4" (adherencia).
- ✅ Card oscura adherencia con sparkline animado ya existe.
- ⚠️ Quick actions: mockup tiene solo "Nuevo paciente" arriba-derecha; código tiene 3 botones.
- Topbar/sidebar: ver Bloque 2.

### Componentes
- CREAR `components/dashboard/agenda-hoy.tsx`
- EXTRAER/CREAR `components/dashboard/necesitan-atencion.tsx` (con pulso + tipos + chevron)
- MODIFICAR `components/dashboard/cockpit-kpis.tsx` (deltas)
- MODIFICAR `app/(dashboard)/dashboard/page.tsx` (layout: agenda 2/3 · atención 1/3; query citas de hoy)

---

## Bloque 2 — Sidebar + topbar

### GAP
- ⚠️ Sidebar actual es lineal; mockup la agrupa: **principal** (Inicio, Pacientes, Citas) · **CLÍNICO** (Planes, Plantillas, Alimentos, Recetas) · **NEGOCIO** (Finanzas, Packs) · footer (Alertas [badge], Configuración).
- ❌ Separadores mono uppercase letter-spacing 0.16em color faint.
- ❌ Badge dinámico de count en "Alertas".
- ❌ Topbar sticky con buscador "Buscar · ⌘K", nombre, plan/trial, avatar.
- Quitar "Adherencia" como item de nav (es vista del cockpit).

### Componentes
- MODIFICAR `components/dashboard/sidebar-nav.tsx`
- Posible CREAR `components/dashboard/top-bar.tsx` (verificar layout actual primero)

---

## Bloque 3 — Ficha de paciente (`ficha`, `ficha-ws`)

### GAP
- ❌ **Card "Objetivo"** con motivación score (8/10 + barra de 10 segmentos). Requiere campo BD `motivation_score`.
- ❌ **"Ficha clínica · resumen"** lateral en tab Resumen (condiciones, estilo de vida, preferidos, evita/alergias). Hoy solo en tab Ficha clínica.
- ⚠️ **Antropometría** mini-cards (PESO/ALTURA/CINTURA/CADERA/ICC/ICT/BRAZO) + barra IMC con clasificación — no se muestran en Resumen.
- ⚠️ **Picker 1M/3M/6M/1A** del gráfico de peso existe pero no filtra (no funcional).
- ✅ Plan vigente card, adherencia card, gráfico peso dark ya existen.

### Componentes
- CREAR `components/dashboard/patients/objetivo-card.tsx`
- CREAR `components/dashboard/patients/ficha-clinica-summary.tsx`
- CREAR `components/dashboard/patients/antropometria-snapshot.tsx` (con IMC bar)
- MODIFICAR `patient-snapshot.tsx` (picker funcional)
- MIGRACIÓN `0047_patient_motivation_score.sql`

---

## Bloque 4 — Finanzas (`finanzas`)

### GAP
- ❌ **Card "Métodos de pago"** (Yape/Plin/Culqi/Efectivo con barras de % y montos).
- ❌ **Botón "Registrar pago"** (primario) en header.
- ⚠️ Microcopy: "Consultas pagadas" (no "cobradas"), "Por cobrar" (no "Pendientes de cobro"), "Movimientos recientes" + "Ver todos →".
- ⚠️ Tabla: orden Paciente | Fecha | Método | Monto; resaltar fila pendiente.
- ✅ Hero oscuro con count-up + barras mensuales ya existe.

### Componentes
- CREAR `components/dashboard/finances/payment-methods.tsx`
- MODIFICAR `finances-kpis.tsx`, `finances/page.tsx`

---

## Bloque 5 — Set 1 · Uso diario (`nutri1`)

### GAP
- ✅ **Cmd+K** completo.
- ❌ **Citas (Agenda)** — mockup es vista CALENDARIO semanal (grid 7 días × horas, navegación ‹/›, toggle Mes/Semana/Día, botón "+ Agendar", citas coloreadas por adherencia). Código es LISTA. **Gap arquitectónico grande.**
- ⚠️ **Adherencia** — código es superset (7d+30d+racha+filtros) del mockup (14d). Funcional; opcionalmente simplificar microcopy.
- ℹ️ **Alertas (inbox)** — no aparece en el mockup nutri1; el código existe igual. Mantener.

### Componentes
- CREAR `components/dashboard/appointments-calendar.tsx` + toggle + nav rango
- MODIFICAR `appointments/page.tsx`

---

## Bloque 6 — Set 2 · Biblioteca (`nutri2`)

### GAP
- **Planes**: ❌ cajas de macros C/P/G en card, ❌ dropdown "Más recientes ▾", ⚠️ formato del plan en subtítulo.
- **Plantillas**: ❌ botón "+ Nueva plantilla", ⚠️ count de comidas.
- **Alimentos**: ✅ search/list (intencional).
- **Recetas**: ❌ es tabla, mockup es **grid 4-col con placeholder de imagen**. Crear `recipe-card.tsx`.
- **Packs**: ❌ variante **card oscura destacada**, ⚠️ etiqueta de duración ("/mes").

### Componentes
- MODIFICAR `plans/page.tsx` (+ macros + sort), `templates/page.tsx` (+ botón), `packages/page.tsx` (+ dark variant)
- CREAR `recipes/recipe-card.tsx`, reemplazar tabla por grid

---

## Bloque 7 — Set 3 · Plan Builder (`nutri3`) — ~75%

### GAP
- ⚠️ Alertas clínicas calculadas pero **no inline** en summary card.
- ⚠️ Summary sidebar no es sticky.
- ⚠️ Hora de comida no se muestra en UI del builder ("Desayuno · 07:30").
- ❌ Botón "Vista previa".
- ⚠️ Comidas fijas (6); mockup permite añadir comida.

### Componentes
- MODIFICAR `plan-builder.tsx` (sticky, alertas inline, hora, add meal)

---

## Bloque 8 — Set 4 · Settings + Auth (`nutri4`, `b-auth`)

### Settings
- ✅ 8 tabs implementadas; estructura alineada. Pulido menor (logo drag&drop visual vs URL input, toggles tema como botones).

### Auth — varios estados faltan
- **Login/Signup**: ⚠️ falta flecha "→" en botones, checkbox styling.
- **Forgot password**: ❌ countdown "Reenviar en 0:48", estado "no llegó", estado error genérico.
- **Reset password**: ❌ medidor de fuerza, ❌ toggle ojo, ❌ validación mismatch, ❌ estado enlace expirado, ❌ estado éxito + countdown redirect.
- **Confirm email**: ❌ botón "Reenviar enlace" (hoy "Ir a login"), ❌ countdown, ❌ "¿Correo equivocado?", ❌ toast reenviado.

### Componentes
- MODIFICAR auth pages + crear sub-componentes client (password-strength, password-input con toggle, resend con countdown).

---

## Bloque 9 — Portal Home/Plan/Mediciones (`portal`)

### GAP
- **Home**: ❌ desglose macros C/P/G, ❌ contador "día N", ⚠️ "Energía restante" (hoy "Objetivo de energía").
- **Plan**: ❌ selector de 7 días, ❌ indicadores de estado de comida (✓/◯), ❌ badge "Ahora" + botón "Marcar como cumplido", ❌ descripción de comida actual.
- **Mediciones**: ❌ tabs 1M/3M/6M/1A, ❌ labels eje X, ❌ botón "Registrar peso de hoy".

### Componentes
- MODIFICAR `components/portal/portal-app.tsx` (Home, Plan, Mediciones)
- Nota: tracking de consumo / meal completion / registro de peso requieren backend (documentar como pendiente si no hay endpoint).

---

## Bloque 10 — Portal Agenda/Chat/Perfil (`portal-acp`)

### GAP
- **Agenda**: ✅ cercano; mockup muestra "Anteriores" (pasadas con ✓), código muestra futuras.
- **Chat**: ⚠️ falta back arrow, badge "en línea", card de plan inline. Correctamente marcado demo.
- **Perfil**: ❌ goal range card (Inicio/Hoy/Meta + barra), ❌ filas clicables, logout destructive.

### Componentes
- MODIFICAR `portal-app.tsx` (ProfileSection goal card, ChatSection polish)

---

## Bloque 11 — Portal Invitación/Signup (`portal-inv`)

### GAP
- ⚠️ CTA "Crear mi cuenta →" (hoy "Entrar a mi portal"), ❌ link "¿Ya tienes cuenta? Inicia sesión".
- ✅ Glow ambiental, identidad profesional, 3 value props ya existen.

---

## Bloque 12 — Branding 4 acentos (`portal-dir`, `portal-acc`)

### GAP
- ✅ `lib/branding.ts` deriva deep/bright/glow correctamente desde 1 color. **Más flexible** que el mockup.
- ⚠️ Falta UI de selección de los 4 presets (Verde botánico / Azul océano / Terracota / Morado). Presets del mockup:
  - Verde botánico (default): deep #1F4E3D / bright #2A6B53
  - Azul océano: deep #1E3A5F / bright #5BA8E5
  - Terracota: deep #6E3A28 / bright #E08A5A
  - Morado: deep #3E2E63 / bright #A98BE8
  - Coral: deep #7A2E3E / bright #E0617A

---

## Bloque 13 — Landing (`landing`) — 85-90% ✅

### GAP (solo tipografía/animación)
- ❌ Números de feature cards "30"/"3": `text-[76px]` → debe ser **64px**.
- ⚠️ Big card h3 32px→30px, small card h3 22px→20px, p 14px→13.5px.
- ⚠️ Hero h1 clamp max 108px→104px.
- ⚠️ Marquee 40s→38s, separador "/"→"·".
- ⚠️ CTA glow `-top-16`→`-top-[60px]`.
- ✅ DashboardPreview (watch widget), navbar, pricing, footer alineados.

---

## Bloque 15 — Términos/Privacidad (`b-comp`)

### GAP
- ❌ Contenido placeholder. Mockup tiene 8 secciones cada uno con copy real:
  - **Términos**: 1 Objeto del servicio · 2 Cuenta y acceso · 3 Planes y pagos · 4 Uso aceptable · 5 Datos de pacientes · 6 Responsabilidad clínica · 7 Cancelación · 8 Ley aplicable.
  - **Privacidad**: 1 Datos que recogemos · 2 Finalidad · 3 Datos de salud · 4 Encargados y terceros · 5 Derechos ARCO · 6 Seguridad · 7 Conservación · 8 Contacto.
- Metadata: "Última actualización: 12 jun 2026 · KCAELUM Nutrición S.A.C., Lima, Perú", Ley N° 29733, privacidad@kcaelum.com.
- ⚠️ Layout 2-col con TOC sticky.

---

## Bloque 16 — Catálogo de estados (`b-wa`, `b-comp`, `b-infra`, `b-seg`)

Estados a verificar/implementar en sus pantallas:
- WhatsApp widget: ✅ con data / empty "Todo al día" / loading skeleton.
- Toasts: success/error/info/warn (verificar sistema de toasts).
- 2FA, sesiones activas, consentimiento, upload de marca (estados error inline).

---

## Tokens de diseño (`tokens`) — 95% ✅

- Tokens claro/oscuro alineados con `globals.css`.
- ⚠️ Falta exponer `--warn` como CSS var (hoy se usa Tailwind amber). Danger ✅.

---

## Migraciones nuevas requeridas

- `0047_patient_motivation_score.sql` — `patients.motivation_score INT CHECK 0..10` + `motivation_assessed_at TIMESTAMPTZ`.
- (Posibles) campos `meal_plans.format`, macros desnormalizadas si no existen — verificar antes de crear.

## Decisiones / incoherencias documentadas

Ver `docs/reports/mockup-decisions.md`.
