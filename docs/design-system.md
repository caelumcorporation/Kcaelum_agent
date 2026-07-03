# Sistema de diseño — KCAELUM v8

Dirección visual aprobada tras 8 iteraciones de mockups. Fuente de verdad
visual: `docs/reference/kcaelum-visual-v8.html` (landing) y
`docs/reference/patient-detail-*.html` (ficha de paciente y workflows).

## Principios

- **Base cream cálida**, no dark fullscreen. El cream `#F5EFE4` domina landing y
  dashboard. Dark solo en CTA puntual o si el nutri elige tema oscuro.
- **Asimétrico**, no centrado (copy izquierda + dashboard preview derecha).
- **Acento verde botánico `#1F4E3D`** como único acento. Nada de dorado/azul.
- **CERO**: Cormorant/italic editorial, foto de comida en landing, dark
  cinematográfico como base.

## Tokens (`apps/web/app/globals.css`)

Los tokens v8 son la fuente de verdad. Los nombres shadcn (`--background`,
`--foreground`, etc.) son alias para que los componentes no reescritos hereden
el look cream.

| Token | Cream (default) | Dark |
|---|---|---|
| `--bg` | `#F5EFE4` | `#11100E` |
| `--bg-elevated` | `#FFFFFF` | `#1A1814` |
| `--bg-soft` | `#FBF7EC` | `#07060A` |
| `--fg` | `#1A1714` | `#EFE9DC` |
| `--fg-muted` | `#5C503F` | `#9C9588` |
| `--fg-faint` | `#9A8F76` | `#5C564C` |
| `--border` | `#E5DECE` | `#2A2620` |
| `--accent` | `#1F4E3D` | `#2A6B53` |
| `--accent-bright` | `#2A6B53` | `#3A8A6C` |
| `--radius` | `8px` | — |

El tema dark se activa con la clase `.dark` en `<html>` (lo inyecta el dashboard
layout cuando `professionals.app_theme = 'dark'`). El `accent_color` per-nutri se
inyecta como `<style>` sobreescribiendo `--accent`.

## Tipografía (`next/font/google`, registradas en `app/layout.tsx`)

| Rol | Fuente | Variable / Tailwind |
|---|---|---|
| Headlines de impacto + números display | **Big Shoulders Display** 500–900 | `--font-display` / `font-display` |
| Subtítulos / títulos de sección | **Inter Tight** 300–700 | `--font-display-sans` / `font-display-sans` |
| Body | **Geist** 300–700 | `--font-sans` / `font-sans` |
| Data, eyebrows, tablas | **Geist Mono** 400–500 | `--font-mono` / `font-mono` |

### Escala

- **Hero headline**: `font-display` 800, `clamp(56px,7.5vw,108px)`, leading 0.9,
  tracking `-0.025em`, UPPERCASE. Palabra destacada en `text-accent`.
- **Section title**: `font-display-sans` 600, `clamp(40px,5vw,72px)`, tracking
  `-0.04em`.
- **Sub**: `font-display-sans`/`font-sans` 400, 18px, leading 1.55, `text-ink-muted`,
  max-width ~480px.
- **Eyebrow pill**: clase `.kc-pill` (mono 11px, bg `accent-glow`, dot pulsante).
- **Eyebrow mono** (contexto de página): clase `.kc-eyebrow`.
- **Body**: `font-sans` 400, 16px, leading 1.6.
- **Números display**: `font-display` 800 (52–80px) o `font-mono` 500 (22–28px).
- **Tabla**: th `font-mono` 9px tracking `0.18em` UPPERCASE; td `font-sans` 12–13px.
- **Botones**: `font-sans` 500, 14px, padding `13px 22px`, radius 8px.

## Colores Tailwind extendidos

Aliases preferidos en código nuevo: `bg-cream`, `bg-surface`, `bg-surface-soft`,
`text-ink`, `text-ink-muted`, `text-ink-faint`, `text-accent`, `bg-accent`,
`text-accent-bright`, `border-border`.

## Clases utilitarias v8 (`@layer components` en globals.css)

- `.kc-pill` + `.kc-dot` — eyebrow pill con dot pulsante verde.
- `.kc-eyebrow` — eyebrow mono uppercase.
- `.kc-marquee` + `.kc-marquee-track` + `.kc-marquee-item` — strip mono animado.

Animaciones Tailwind: `animate-kc-pulse`, `animate-kc-scroll`.

## Componentes base (`components/ui/`)

- **Button**: `primary` (bg ink → hover bg accent), `secondary` (border sutil →
  hover border ink), `ghost`, `outline`, `link`. (Se mantienen `default`/`outline`
  como alias por compatibilidad.)
- **Card**: default + variante `featured` (gradiente sutil + sombra).
- **Inputs/Select/Textarea**: focus ring color accent, radius 8px, bg surface.
- **Table**: th mono uppercase, td geist.
