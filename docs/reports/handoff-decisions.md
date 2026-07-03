# Decisiones de desviación — handoff Claude Design

> Casos donde el código **se aparta a propósito** del mockup, o donde el mockup
> muestra algo que no se replica 1:1 por razones técnicas o de producto.
> Referencia: `docs/reports/handoff-audit-2026-06-23.md`.

## Desviaciones que se conservan (el código va más allá del mockup)

1. **Finanzas — sección de filtros (Desde/Hasta/Método/Estado).** El mockup no la
   muestra; el código la añade. Se conserva: es funcionalidad real útil. Se alinea
   el resto (título "Finanzas", eyebrow "control interno").
2. **Portal — tabs extra (Chat, Historial, Agenda).** El mockup recorta a 4 tabs
   (Home/Plan/Mediciones/Perfil) como demostración visual; el portal real necesita
   las 7 secciones. Se conservan las 7.
3. **Sidebar colapsable + empty states + responsive.** El código es superior al
   mockup estático (accesibilidad, móvil). Se conserva.
4. **Anamnesis primera — campos extra (Alimentación típica, Alcohol, Tabaco,
   Tratamientos previos).** El mockup es más compacto; el código es clínicamente
   más completo. Se conservan los campos; se añade el botón "Saltar" que sí pide
   el mockup.
5. **Seguimiento — modal de preview al copiar anamnesis anterior.** El mockup copia
   directo; el código añade preview (más seguro). Se conserva.

## Replicaciones parciales / diferidas (mockup > código, baja prioridad real)

1. **Portal · Direcciones — 3 variantes visuales** (Cálido editorial / Oscuro
   cinemático / Vibrante orgánico). Es un ejercicio de exploración de dirección de
   arte, no 3 modos de producción. Se mantiene **una** dirección (Oscuro cinemático,
   la de producción). No se implementan las 3 como toggle salvo decisión de producto.
2. **Portal · Agenda Chat Perfil — layout desktop 3-panel.** El mockup lo muestra
   como demostración del sistema; el portal real es mobile-first. El layout de 3
   columnas se deja como mejora futura opcional.
3. **Status bar iOS simulada (9:41, íconos señal)** en mockups de portal: cosmético
   de presentación, no se replica.
4. **Inputs "display-only" con valores de ejemplo** (Briana Piñón como value no
   editable) en mockups de auth/signup: son demos de diseño; el código usa inputs
   reales con placeholders. Correcto, no se cambia.

## Reglas de conversión mockup → código

- Los **emojis** de los mockups (ℹ️ ⚠️ 🚨 ✺ 🟢) se implementan como íconos
  `lucide-react` (SVG escalable) salvo donde el emoji sea parte del copy de marca.
- Los **colores** divergentes se alinean al token v8 del `Design Tokens` handoff
  (el handoff manda).
- Las **animaciones** usan los keyframes ya definidos en `globals.css`
  (`kc-up`, `kc-draw`, `kc-ring-*`, `kc-risk-pulse`).
</content>
