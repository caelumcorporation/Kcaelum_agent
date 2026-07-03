# Replicar mockup KCAELUM completo — pixel perfect (modo autónomo turbo)

> **Cómo usar:**
> 1. Árbol limpio (commit/stash diff pendiente).
> 2. Cierra cualquier sesión CC activa (Ctrl+C × 2).
> 3. Re-lanza con bypass: `claude --dangerously-skip-permissions`.
> 4. Pega TODO lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Va a durar ~3-5 horas autónomas. Es el lote más grande del proyecto.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano neutro, sin voseo. Sigue `CLAUDE.md`.

## Misión crítica

El usuario (Bruno) compartió un HTML interactivo de Claude Design en
**`docs/reference/kcaelum-app-completa.html`** que es **el mockup oficial y aprobado** de toda la app. Las pantallas implementadas en el código NO coinciden con el mockup — falta MUCHO contenido que CC anteriores asumieron "ya estaba". 

**Tu tarea: AUDITAR EL HTML COMPLETO Y REPLICAR PANTALLA POR PANTALLA hasta que el deploy se vea idéntico al mockup**.

## ANTES DE CUALQUIER COSA — auditoría exhaustiva

### Paso 0.A — Abrí el mockup
```
Read docs/reference/kcaelum-app-completa.html (TODO el archivo, sin truncar)
```

Es ~660 KB. Tu context de 1M lo soporta. Lee TODO antes de tocar nada.

### Paso 0.B — Identificá las 16 pantallas del catálogo
El HTML tiene secciones con IDs:

| ID | Pantalla |
|---|---|
| `dashboard` | Dashboard Cockpit (home del nutri) |
| `ficha` | Ficha de Paciente |
| `ficha-ws` | Ficha · Workspace (variante extendida) |
| `finanzas` | Finanzas |
| `nutri1` | Set 1 · Uso diario (búsqueda, agenda, adherencia, alertas) |
| `nutri2` | Set 2 · Biblioteca (planes, plantillas, alimentos, recetas, packs) |
| `nutri3` | Set 3 · Plan Builder |
| `nutri4` | Set 4 · Settings + Auth |
| `portal` | Portal paciente · Home · Plan · Mediciones |
| `portal-acp` | Portal paciente · Agenda · Chat · Perfil |
| `portal-inv` | Portal paciente · Invitación · Crear cuenta |
| `portal-dir` | 3 direcciones de alma (variantes visuales) |
| `portal-acc` | Acento tuneable · 4 colores |
| `showcase` | Showcase Dashboard v8 |
| `landing` | Landing pública |
| `tokens` | Design Tokens (referencia) |

### Paso 0.C — Para cada pantalla, hacer matriz comparativa

Para cada una de las 16 secciones del HTML:

1. **Extraer del mockup** todos los componentes visuales:
   - Header / breadcrumbs / título / subtítulo / pill eyebrow
   - Sidebar (estructura, grupos, items, badges)
   - Bloques principales (cards, listas, gráficos, widgets)
   - CTAs (botones primary/secondary, dropdowns)
   - Estados de data (con data, vacío, loading, error)
   - Microcopy exacto
   - Layout (columnas, paddings, gaps)
   - Colores específicos (cream, dark, acento)

2. **Comparar con el código actual** en:
   - `apps/web/app/(dashboard)/dashboard/**`
   - `apps/web/app/p/[slug]/**`
   - `apps/web/components/**`
   - `apps/web/app/page.tsx` (landing)

3. **Listar diferencias** en `docs/reports/mockup-audit-<fecha>.md`:
   ```markdown
   ## Pantalla: Dashboard Cockpit
   ### Mockup tiene
   - Header "Tienes 4 citas hoy y 3 cosas que necesitan tu atención"
   - Sección AGENDA DE HOY con 4 cards (hora + paciente + tipo + acción)
   - Sección NECESITAN TU ATENCIÓN (top 3 alertas priorizadas)
   - Card oscura grande de Adherencia Media con sparkline
   - Sidebar agrupada en 3 secciones (principal / CLINICO / NEGOCIO)
   
   ### Código actual tiene
   - PageHeader simple "Buen día, Bruno"
   - CockpitKpis (3 KPIs animados)
   - PendingToday (widget WhatsApp)
   - Sidebar lineal sin grupos
   
   ### GAP
   - ❌ Sección AGENDA DE HOY
   - ❌ Sección NECESITAN TU ATENCIÓN
   - ❌ Card oscura grande adherencia
   - ❌ Sidebar agrupada
   - ❌ Texto contextual del header
   ```

4. Después de la auditoría, **commiteá** el reporte:
   `docs(audit): mockup vs código actual — gap por pantalla`.

## Implementación — por bloques (1 commit por pantalla)

Después de la auditoría, **implementá cada pantalla hasta que sea idéntica al mockup**. Bloques en este orden:

### Bloque 1 — Dashboard Cockpit (`dashboard`)
- Reescribir `apps/web/app/(dashboard)/dashboard/page.tsx`.
- Crear componentes:
  - `<AgendaHoy />` (lista de citas del día con cards, hora destacada con badge AHORA si aplica, tipo de consulta, botón Unirse para virtual).
  - `<NecesitanAtencion />` (widget priorizado: adherencia baja <40%, planes que vencen <7d, cobros pendientes, sin medición >30d. Top 3-5 con CTA "Ver todas las alertas").
  - `<AdherenciaMediaCard />` (card oscura grande con número Big Shoulders + sparkline horizontal de últimos 30 días + delta).
- Header con texto contextual dinámico: "Tienes X citas hoy y Y cosas que necesitan tu atención" (calculado server-side).
- Botón "+ Nuevo paciente" arriba a la derecha del header.
- Layout: header → fila (agenda 2/3 · atención 1/3) → fila (3 KPIs con el de adherencia oscuro).
- Lee dato real de Supabase (no mock). Si está vacío, empty state según mockup.

Commit: `feat(dashboard): cockpit completo con agenda + atención + adherencia card oscura`.

### Bloque 2 — Sidebar reorganizada (afecta a TODO el dashboard layout)
- Reescribir `apps/web/components/dashboard/sidebar-nav.tsx`.
- Estructura del mockup:
  ```
  Inicio
  Pacientes
  Citas
  ─── CLÍNICO ───
  Planes
  Plantillas
  Alimentos
  Recetas
  ─── NEGOCIO ───
  Finanzas
  Packs
  ─────────────
  Alertas [badge count]
  Configuración
  ```
- Quitar "Adherencia" como item (la adherencia es vista del dashboard cockpit, no item).
- Separadores con texto mono uppercase letter-spacing 0.16em color faint.
- Badge dinámico de count en "Alertas" (alertas no leídas).
- Pill "Buscar · ⌘K" visible en el header (no en sidebar, pero relacionado).

Commit: `feat(layout): sidebar agrupada (principal · clínico · negocio) + buscador Cmd+K visible`.

### Bloque 3 — Ficha del paciente (`ficha`, `ficha-ws`)
- Verificar que `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx` matchee el mockup.
- Replicar todos los bloques visibles en el mockup:
  - Avatar circular grande con iniciales en font display
  - Nombre Big Shoulders + tag "Bajar de peso" + meta "Mujer · 25a · Activa · 40 días"
  - Botones [Agendar consulta] [Armar plan] [...]
  - Tabs: Resumen · Ficha clínica · Mediciones (count) · Planes (count) · Adherencia · Notas
  - 3 cards quick view: Objetivo (con motivación score), Plan vigente (verde con macros), Adherencia 14d (con sparkline)
  - **Gráfico de evolución de peso** dark con tendencia + pesajes reales + picker 1M/3M/6M/1A
  - **Antropometría** con cards mini de PESO/ALTURA/CINTURA/CADERA/ICC/ICT/BRAZO + barra IMC con clasificación
  - **Ficha clínica resumen** lateral con condiciones de salud, estilo de vida, alimentos preferidos, evita/alergias
- Si falta algo de la BD (ej. motivación score), agregar migración nueva.

Commit: `feat(patients): ficha completa con gráfico de peso + antropometría visual + ficha clínica resumen`.

### Bloque 4 — Finanzas (`finanzas`)
- Reescribir `apps/web/app/(dashboard)/dashboard/finances/page.tsx` matching exact al mockup.
- Hero animado de ingresos del mes.
- KPIs: ingresos mes, consultas cobradas, pendientes, ticket promedio.
- Gráfico de barras mensuales (real).
- Tabla de movimientos.
- Sección "Por cobrar" con lista de pendientes.

Commit: `feat(finances): pantalla completa matching mockup`.

### Bloque 5 — Set 1 · Uso diario (`nutri1`)
- Pantallas/widgets:
  - **Buscador Cmd+K**: modal con resultados por categoría (pacientes, planes, alimentos, acciones).
  - **Agenda** (`/dashboard/appointments/page.tsx`): vista calendario + lista del día con la estética del mockup.
  - **Adherencia** vista global (`/dashboard/adherence/page.tsx`).
  - **Alertas** (`/dashboard/inbox/page.tsx`): centro de alertas categorizadas.

Commit: `feat(daily): pantallas uso diario (Cmd+K, agenda, adherencia, alertas) matching mockup`.

### Bloque 6 — Set 2 · Biblioteca (`nutri2`)
- Pantallas: `/dashboard/plans/` (todos los planes), `/dashboard/templates/`, `/dashboard/foods/`, `/dashboard/recipes/`, `/dashboard/packages/`.
- Cada una debe seguir el patrón visual del mockup: grids con card-lift, stagger entry, filtros estandarizados.

Commit: `feat(library): biblioteca completa (planes/plantillas/alimentos/recetas/packs) matching mockup`.

### Bloque 7 — Set 3 · Plan Builder (`nutri3`)
- Reescribir o ajustar el plan builder existente para que matchee el mockup.
- Wizard con 5 modos + modo deportista (Lote 3 ya tiene la lógica, falta polish visual).
- Macros con count-up + transiciones.
- Validaciones clínicas con alertas suaves del Lote 4.

Commit: `feat(plans): plan builder visual matching mockup`.

### Bloque 8 — Set 4 · Settings + Auth (`nutri4`)
- Settings con 8 tabs (Mi marca, Sedes, Apps, Pagos, Plantillas WA, Plantillas cuestionario, Reservas, Legal) — ya implementadas en Lote 4 pero verificar que se vean idénticas al mockup.
- Auth: signup, login, forgot-password, reset-password, confirm-email — verificar matching exacto incluyendo estados (enlace expiró, contraseña actualizada, etc.).

Commit: `feat(settings+auth): pulir matching mockup`.

### Bloque 9 — Portal del paciente — Home/Plan/Mediciones (`portal`)
- Verificar `apps/web/components/portal/portal-app.tsx` matchee exactamente.
- Secciones: Home (resumen del día con plan vigente + próxima cita + adherencia), Plan (detalle), Mediciones (autoreport).

Commit: `feat(portal): home + plan + mediciones matching mockup`.

### Bloque 10 — Portal del paciente — Agenda/Chat/Perfil (`portal-acp`)
- Agregar secciones del portal: Agenda (próximas citas + reprogramar), Chat (mensajería con nutri), Perfil (datos editables).
- Implementar en `portal-app.tsx` o rutas separadas según corresponda.

Commit: `feat(portal): agenda + chat + perfil del paciente`.

### Bloque 11 — Portal · Invitación + Crear cuenta (`portal-inv`)
- `/p/[slug]/invitacion/page.tsx` → matching mockup (landing de invitación con foto del nutri + CTA "Crear mi cuenta").
- `/p/[slug]/invitacion/signup/page.tsx` → form de signup del paciente.

Commit: `feat(portal): flow invitación + signup paciente matching mockup`.

### Bloque 12 — 3 direcciones de alma + Acento tuneable (`portal-dir`, `portal-acc`)
- Esto NO es código de feature, son variantes visuales del portal según el accent del nutri.
- Verificar que `lib/branding.ts` y la inyección de `--accent` en el layout del portal generen los 4 colores del mockup correctamente.

Commit: `feat(portal): branding tuneable por nutri (4 colores acento)`.

### Bloque 13 — Landing pública (`landing`)
- Reescribir `apps/web/app/page.tsx` matching pixel-perfect al mockup:
  - Hero asimétrico con headline "TU CONSULTA NUTRICIONAL, AMPLIFICADA." (Big Shoulders 800)
  - Sub copy nuevo mencionando portal del paciente premium
  - Pill eyebrow "Nuevo · portal del paciente"
  - Dashboard preview a la derecha con:
    - Stats cards
    - Gráfico oscuro de línea
    - **Widget watch flotante** con "DÍA 40 / VAMOS, BRIANA / RESTANTE 670"
  - CTAs "Empezar gratis →" + "Ver demo"
  - Footer "Trial 14 días · Sin tarjeta · Yape · Plin · Culqi"
  - Navbar con items: Producto · Portal del paciente · Precios · Iniciar sesión + Empezar gratis →
- Componentes en `apps/web/components/landing/*`: hero, navbar, dashboard-preview (con watch widget), features, marquee, pricing, cta, footer.

Commit: `feat(landing): replica pixel-perfect del mockup v9 con portal del paciente`.

### Bloque 14 — Showcase Dashboard v8 (`showcase`)
- Es solo una variante visual del dashboard cockpit ya implementado en Bloque 1.
- Si hay diferencias, ajustar.

Commit: `feat(dashboard): aplicar pulido del showcase`.

### Bloque 15 — Términos y Privacidad (contenido real del mockup)
- `apps/web/app/(public)/terminos/page.tsx` → reemplazar placeholder con contenido del mockup (secciones 1 Objeto del servicio, 2 Cuenta y acceso, 3 Planes y pagos, etc.).
- `apps/web/app/(public)/privacidad/page.tsx` → reemplazar con contenido del mockup (1 Datos que recogemos, 3 Datos de salud, 5 Derechos ARCO, etc.).

Commit: `feat(legal): contenido real de términos y privacidad desde mockup`.

### Bloque 16 — Catálogo de estados (componentes reusables)
- El mockup tiene 8 bloques de "catálogo de estados" (Auth, WhatsApp, Workflow, Compliance, Infra, Dashboard, Plan Builder, Seguridad).
- Verificar que TODOS los empty states, loading states, error states del mockup estén implementados en las pantallas correspondientes.

Commit: `feat(states): catálogo de estados completo (vacío, loading, error) en todas las pantallas`.

## Reglas inquebrantables

1. **NO inventar** — si el mockup dice "Carlos Mamani", usá ese nombre o uno equivalente (María Quispe, Joaquín Camborda — peruanos).
2. **NO simplificar** — si el mockup tiene un widget complejo, replicalo. No reemplaces con algo más simple.
3. **NO romper APIs existentes** — el rediseño es visual + componentes. La lógica de Supabase, plan-generator, WhatsApp, payments NO se toca.
4. **Datos reales de Supabase** — todas las pantallas deben leer de la BD real, no mocks. Si falta data, mostrar empty state según mockup.
5. **TypeScript estricto, cero `any`**.
6. **Server Components por defecto**, `"use client"` solo donde haya interactividad real.
7. **Si falta una migración** para soportar un campo del mockup (ej. motivación score del paciente), créala como `0047_*.sql` correlativa.
8. **Castellano neutro peruano sin voseo**.
9. **Si encontrás incoherencia** entre dos pantallas del mockup, priorizá la más reciente/elaborada y documentalo en `docs/reports/mockup-decisions.md`.

## Velocidad

- Batch operations cuando sea posible.
- 1 commit por bloque para que el historial sea limpio.
- Si una pantalla ya está al 90% (caso del onboarding asincrónico), solo agregar el 10% faltante.
- NO re-implementes lo que ya está bien.

## Detente y preguntá antes de:

- DROP / DELETE en migraciones.
- Reescribir lógica de business (plan generator, payments, WhatsApp).
- Tocar `.env*` o secretos.
- Aflojar RLS.
- Tocar fuentes del PDF (Times-Roman / Helvetica builtin — historial de bugs).

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
pnpm --filter web test
```

TODO verde. Después escribí reporte en `docs/reports/replica-mockup-completo.md` con:
- Cada uno de los 16 bloques con commit hash y estado.
- Migraciones nuevas creadas (si las hubo).
- Pendientes documentados como "🟡 bloqueado por: …".
- Screenshots de las pantallas implementadas (si podés generarlas con npx).

Commit final: `docs: reporte final replica mockup completo`.

=== FIN ===

---

## 📋 Después de que CC termine

1. **Aplicar migraciones nuevas** (si las hubo, probablemente 0047+).
2. **Push a GitHub** (`git push`).
3. **Esperar deploy Vercel** (3-4 min).
4. **Smoke test visual**: abrir cada pantalla del deploy y compararla contra `docs/reference/kcaelum-app-completa.html`.
5. **Si algo no coincide**: micro-lote de pulido para esa pantalla específica.

## ⏱️ Estimado

3-5 horas autónomas. **Es el lote más grande del proyecto**, pero al terminar el deploy será **pixel-perfect al mockup**.
