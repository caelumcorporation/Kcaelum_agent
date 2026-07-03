# Handoff Fase 2 — los 10 pendientes del handoff completo (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que NO hay otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 5-6h CC.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá". Usa formas de "tú": haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega.

## Misión

El lote handoff anterior cerró 6 bloques net-new. Quedaron **10 bloques grandes** documentados en `docs/reports/handoff-completo-2026-06-23.md` que requieren refactor cuidadoso. Este lote los cierra.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio. Lee:
- `docs/reports/handoff-completo-2026-06-23.md` (sección "Pendientes documentados").
- `docs/reports/handoff-audit-2026-06-23.md` (matriz de gaps).
- Los HTML del handoff en `docs/reference/handoff-claude-design/project/`.

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto, cero `any`.
3. Server Components por defecto.
4. NO romper APIs existentes.
5. Sistema visual v8 LOCKED.
6. Migraciones aditivas e idempotentes.
7. Reuso de componentes existentes — no reinventes.

## Bloques

### 1 — Ficha · Riel lateral sticky
Spec: `Ficha de Paciente.dc.html` + `Ficha Workspace.dc.html`.
- Tarjeta de perfil persistente en columna derecha (sticky top): avatar circular + nombre + badges (objetivo + género + edad) + contacto + métricas (peso, IMC, % adherencia) + próxima cita.
- Migrar tabs a **segmented control** estilo iOS (no la tab line actual).
- Layout: main 1fr · riel 320px.

Commit: `feat(patients): riel lateral sticky + segmented control de tabs`.

### 2 — Plan Builder topbar + 2-col + validación + timeline
Spec: `Pantallas Nutri 3 - Plan Builder.dc.html`.
- **Topbar del editor**: breadcrumb (`Pacientes / María / Plan #4`) + h1 editable inline + badge de estado (Borrador/Activo) + botones "Vista previa" y "Guardar".
- **Layout 2 columnas**: main (90%) + sidebar "Objetivo del día" sticky top-right (10%) con macros target + alertas en vivo si se desvía.
- **Grid 2x2** de validación clínica: Carbos · Proteína · Grasas · Fibra. Cada celda con valor actual, target, % desvío, color de estado.
- **Timeline de versiones** del plan (drawer lateral): cada versión con fecha, autor, snapshot de macros, link "Restaurar esta versión".

Commit: `feat(plans): plan builder con topbar + 2-col + validación clínica grid + timeline versiones`.

### 3 — Portal · Mi historial visualmente rico
Spec: `Workflow v2 - 6 Mi historial paciente.dc.html` + `Portal Paciente.dc.html`.
- **Chart SVG de evolución de peso** (no recharts — SVG custom liviano, ya hay precedente).
- **Grid 3-col de mediciones** (peso/cintura/cadera o lo que aplique según data).
- **Timeline visual de consultas** (vertical, con dots por tipo y fechas).
- **Cards de reportes semanales** estilo oscuro con: fecha, síntomas reportados como chips, adherencia con barra.

Commit: `feat(portal): mi historial con chart SVG + grid mediciones + timeline + cards reportes oscuras`.

### 4 — Settings + Auth fullscreen + accent picker
Spec: `Pantallas Nutri 4 - Settings + Auth.dc.html`.
- **Auth pages fullscreen**: sin header de marca, solo logo centrado arriba + card de auth + footer mínimo.
- **Logo preview con badge** "Recomendado" en settings → Mi marca.
- **Accent picker de swatches**: 6 colores predefinidos (verde botánico, azul, terracota, coral, morado, dorado) + custom hex.
- **Estados auth faltantes**: enlace expirado (`/reset-password?error=expired`) y éxito con redirect countdown en `/reset-password` post-cambio.

Commit: `feat(settings+auth): fullscreen + accent picker + estados auth faltantes`.

### 5 — Catálogo C · Workflow
Spec: `catalogo/bloque-c-workflow.dc.html`.
- **Toggle Activos/Archivados** en lista de pacientes.
- **Tabla de pacientes con cols extra**: "Última med." (fecha) + "Adher." (% con mini barra coloreada).
- **Barra de adherencia con border-left** en cada fila (color por nivel).
- **Color picker de tags con swatches** al crear/editar tag.

Commit: `feat(workflow): toggle archivados + cols extra en pacientes + tags con swatches`.

### 6 — Catálogo B · WhatsApp composer
Spec: `catalogo/bloque-b-whatsapp.dc.html`.
- **Modal composer** con:
  - Selector de plantilla (dropdown con las 5+1 del nutri).
  - Preview de variables resueltas (`{{nombre}}` → "María Quispe", etc.).
  - Botón "Editar mensaje" si el nutri quiere personalizar antes de enviar.
  - 2 CTAs: "Copiar" / "Abrir WhatsApp".
- **Confirmación post-envío**: toast verde "Mensaje copiado · abrir WhatsApp Web" con link directo.

Commit: `feat(whatsapp): modal composer con plantillas + preview de variables + confirmación`.

### 7 — Catálogo D · Compliance · Export habeas data
Spec: `catalogo/bloque-d-compliance.dc.html`.
- **Modal selector de exportar datos** en ficha del paciente:
  - Checkboxes por sección (Datos personales · Mediciones · Planes · Consultas · Pagos · Reportes · Notas).
  - Tamaño estimado por sección (KB).
  - Tamaño total del ZIP estimado.
  - Botón "Descargar ZIP".
- Server action que genera ZIP con solo las secciones marcadas.

Commit: `feat(compliance): modal selector exportar habeas data con checkboxes + tamaños`.

### 8 — Catálogo H · Seguridad avanzada
Spec: `catalogo/bloque-h-seguridad.dc.html`.
- **2FA en 3 pasos** (wizard):
  - Paso 1: muestra QR code para escanear con app authenticator.
  - Paso 2: pide código de 6 dígitos para verificar.
  - Paso 3: muestra 8 backup codes one-time-use para guardar.
- **Tabla de sesiones por dispositivo**: device + IP + ubicación aprox + última actividad + botón "Cerrar sesión" en cada una.
- **Drag & drop en upload de logo/foto** en settings → Mi marca.

Commit: `feat(security): 2FA wizard + sesiones por dispositivo + drag&drop uploads`.

### 9 — Showcase v8-max
Spec: `catalogo/showcase-dashboard-v8-max.dc.html`.
- **Marquee de stats oscuro** en el dashboard home (debajo del cockpit): "42 pacientes activos · 87% adherencia promedio · S/4,158 este mes · 12 citas esta semana" con animación scroll continuo.
- **Tabla "Actividad reciente"** abajo del dashboard con barras de adherencia inline (mini bar chart en cada fila).

Commit: `feat(dashboard): marquee stats + tabla actividad reciente con barras adherencia inline`.

### 10 — Portal desktop 3-panel (opcional pero deseado)
Spec: `Portal Paciente.dc.html` + `Portal Paciente - Direcciones.dc.html`.
- **3 columnas** en desktop: nav izquierda (sticky) · contenido centro · helper derecha (sticky).
- Mobile sigue siendo single column (como hoy).
- **Menú settings + logout** en PERFIL (drawer lateral o modal).

Commit: `feat(portal): layout 3-panel en desktop + menú settings/logout en perfil`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde.

## Reporte

`docs/reports/handoff-fase2-completo.md` con tabla de los 10 bloques + commits.

Commit final: `docs: reporte handoff fase 2 (10 bloques pendientes cerrados)`.

=== FIN ===

---

⏱️ **Estimado: 5-6h CC**. Después de este lote, el handoff de Claude Design queda 100% replicado.
