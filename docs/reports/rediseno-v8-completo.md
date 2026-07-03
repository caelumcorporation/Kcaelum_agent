# Reporte final — Rediseño visual KCAELUM v8

Fecha: 2026-06-21. Ejecutado en modo autónomo a partir de
`PROMPT-rediseno-visual-v8.md`.

## Resumen

Rediseño completo del visual de la app a la dirección **v8** (cream `#F5EFE4` +
verde botánico `#1F4E3D`, tipografías Big Shoulders / Inter Tight / Geist /
Geist Mono), rename de marca a **KCAELUM NUTRITION**, y un set de features
nuevas: workflow de consulta, onboarding asincrónico del paciente, dashboard de
finanzas y personalización per-nutri.

## Verificación final (todo verde)

| Check | Resultado |
|---|---|
| `pnpm typecheck` (5 paquetes) | ✅ limpio |
| `pnpm lint` | ✅ 0 errores (3 warnings menores de estilo) |
| `pnpm --filter web test` | ✅ 26/26 |
| `pnpm --filter web build` | ✅ compila (todas las rutas) |

## Etapas y commits

| Etapa | Commit |
|---|---|
| 1 — Rename marca | `3a448c1` feat(brand) |
| 2 — Tokens + fuentes | `0088eea` feat(design) |
| 3 — Componentes UI base | `fcd0a55` feat(ui) |
| 4 — Landing v8 | `de5a500` feat(landing) |
| 5 — Dashboard refresh | `a779186` + `47b125f` feat(dashboard) |
| 6 — Ficha paciente (hub) | `d8f13af` feat(patients) |
| 7 — Workflow consulta | `e19a25e` feat(consultations) |
| 8 — Onboarding asincrónico | `002400e` feat(onboarding) |
| 9 — Finanzas | `75aee39` feat(finances) |
| 10 — Plan builder visual | `b05479f` feat(plans) |
| 11 — PDF + HTML branding | `a140182` feat(pdf+html) |
| 12 — Personalización per-nutri | `e6dfe4e` feat(branding) |
| 13 — Settings con tabs | `28814b5` feat(settings) |
| 14 — Documentación | `3843ac7` + `85af75e` docs |

## Sistema de diseño

- `apps/web/app/globals.css` — tokens v8 (hex) + alias shadcn + tema dark +
  clases `.kc-pill`, `.kc-eyebrow`, `.kc-marquee`.
- `apps/web/tailwind.config.ts` — colores (`cream`, `surface`, `ink…`, `accent`)
  apuntando a las CSS vars (sin `hsl()`), 4 familias de fuente.
- `apps/web/app/layout.tsx` — Big Shoulders + Inter Tight + Geist + Geist Mono.
- `docs/design-system.md` — documentación.

## Migraciones nuevas — aplicar EN ORDEN en Supabase SQL Editor

Todas idempotentes, con RLS por `professional_id`.

1. `0028_professional_branding_extended.sql`
2. `0029_professional_locations_and_pricing.sql`
3. `0030_questionnaire_templates_and_responses.sql`
4. `0031_communication_templates.sql`
5. `0032_consultations.sql`
6. `0033_payments.sql`

> El código nuevo lee las columnas/tablas de estas migraciones de forma
> **tolerante**: si aún no están aplicadas, Supabase devuelve `error` (no lanza)
> y la UI cae a valores por defecto sin romperse. La funcionalidad completa
> (finanzas, consultas, onboarding, sedes/tarifas, plantillas) requiere
> aplicarlas.

## Decisiones de diseño

- **Cream sobre dark**: el cream `#F5EFE4` es el fondo principal; el dark queda
  solo para el CTA final del landing y como tema opcional per-nutri.
- **Big Shoulders sobre Cormorant**: headlines de impacto y números display en
  Big Shoulders; Inter Tight para títulos, Geist para body. Cero italic
  editorial.
- **Hub + drill-down sobre tabs puras** en la ficha de paciente: tab Resumen es
  un dashboard con 3 quick cards; el resto del detalle vive en tabs.
- **"Iniciar consulta" como acción primaria** independiente de cita previa
  (consulta ad-hoc). Consultas y citas son entidades separadas.
- **Tokens hex + alias shadcn**: se migró Tailwind a CSS vars directas para que
  los componentes no reescritos hereden el look cream sin tocarlos.

## Decisiones técnicas notables

- `Big_Shoulders` (no `Big_Shoulders_Display`): Google Fonts fusionó la familia
  y `next/font/google` exporta `Big_Shoulders`.
- Gráfico de finanzas en SVG/CSS propio (sin recharts) para no tocar el
  lockfile.
- QR del onboarding vía imagen (`api.qrserver.com`) porque `qrcode.react` no
  está instalado.
- Fuentes display alternativas per-nutri (Fraunces / DM Serif) registradas en
  el dashboard layout; `display_font` override de `--font-display`.

## Pendiente / mejoras futuras

- Aplicar las 6 migraciones en Supabase (paso manual del dueño).
- Upload real de logo/foto a Storage (hoy son inputs de URL en Settings).
- Precarga de respuestas del onboarding completado dentro de `patients` sin
  sobreescribir lo cargado manualmente.
- OAuth real para apps de videollamada (hoy solo selector de app default).
- Reemplazar el `<img>` del QR por `qrcode.react` si se decide instalarlo.
- Las plantillas de cuestionario en Settings son hoy solo lectura (falta el
  editor visual de pasos).
