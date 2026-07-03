# Decisiones de réplica del mockup

Registro de incoherencias entre pantallas del mockup y decisiones tomadas
durante la réplica pixel-perfect (`docs/reference/kcaelum-app-completa.html`).

## D1 — Adherencia: 14d (mockup nutri1) vs 7d/30d (código)
El mockup de Adherencia muestra una sola columna "Adh. 14d". El código actual
implementa una vista superset con 7d, 30d, racha y filtros. **Decisión:** mantener
el superset del código (es evolución funcional); no se degrada a 14d único.

## D2 — Alertas / Inbox no está en el mockup nutri1
La pantalla `/dashboard/inbox` (alertas del Daily Coach) no aparece en el mockup
Set 1. **Decisión:** mantener el código existente; el item "Alertas" del sidebar
apunta ahí y muestra badge de no leídas.

## D3 — Portal: 6 secciones de nav vs 4 del mockup
El mockup muestra bottom-nav de ~4 iconos; el código tiene 6 (Home/Plan/Mediciones/
Agenda/Chat/Perfil). **Decisión:** mantener 6 (cubre Bloques 9 y 10).

## D4 — Branding: presets fijos vs color libre
El mockup muestra 4 presets de acento; `lib/branding.ts` deriva deep/bright/glow
desde cualquier hex (más flexible). **Decisión:** mantener derivación libre y
añadir los presets como atajos en el picker, sin restringir.

## D5 — Onboarding del paciente: cuestionario dinámico vs signup simple
El mockup `portal-inv` muestra un signup simple (nombre/email/password). El código
tiene un cuestionario dinámico configurable por el nutri. **Decisión:** son flujos
distintos; el cuestionario dinámico es el real. Solo se ajusta microcopy de la
landing de invitación.

## D6 — Features de portal que requieren backend inexistente
"Marcar como cumplido" (meal completion), tracking de consumo real, registro de
peso desde el portal y chat real no tienen endpoint. **Decisión:** implementar la
UI según el mockup y dejar los handlers como pendientes documentados (🟡), sin
inventar lógica de negocio.
