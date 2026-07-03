# Rediseño visual KCAELUM NUTRITION (modo autónomo)

> **Cómo usar:**
> 1. Antes de empezar (tú): commitea cualquier diff pendiente; trabajo limpio.
> 2. **Una sola ventana** de Claude Code. Activa "accept edits on" (Shift+Tab).
> 3. Pega todo lo que sigue desde `=== PEGAR DESDE AQUÍ ===` y déjalo cocinar.
>    El lote es largo — varias etapas con un commit por etapa.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo. Respóndeme en **castellano neutro, sin voseo**. Sigue `CLAUDE.md`.

## Misión

Reposicionar la marca de **"Plataforma Nutri" → "KCAELUM NUTRITION"** y subir el
diseño visual y UX de la app a nivel **editorial-premium aspiracional**, con
landing oscuro cinematográfico (inspiración: stndrd.app — display caps masivo +
serif italic refinado + fondo dramático) y dashboard claro refinado para trabajo
sostenido. El brand tiene que sentirse cohesivo entre **landing → app → PDF
editorial** (el PDF ya está en este estilo: `docs/reference/Plan_alimentario_Milagros_Giglio.pdf`).

**Nota importante sobre el acento de color:** el PDF actual usa champagne gold
(`#C8A24B`) por default. En este rediseño cambiamos a **verde botánico profundo**
para toda la app y el landing. Ese mismo verde debe pasar a ser también el default
nuevo del PDF (`pdf_accent_color default` en la migración 0010) para mantener el
brand cohesivo entre web y entregable. Conserva la opción de que el nutri override
con su color propio.

## Sistema de diseño (tokens)

Antes de tocar componentes, define los tokens en
`apps/web/app/globals.css` y compártelos entre temas:

**Paleta — modo oscuro (landing, signin, signup, /n/[slug]):**
- `bg`: `#0B0B0C` (negro cálido, no puro)
- `bg-elevated`: `#161616`
- `fg`: `#EFE9DC` (off-white cálido)
- `fg-muted`: `#A8A096`
- `fg-faint`: `#6E6960`
- `border`: `#2A2622`
- `accent`: `#1F4E3D` (verde botánico profundo — clínico y refinado, sustituye al dorado)
- `accent-foreground`: `#EFE9DC`

**Paleta — modo claro (dashboard logueado):**
- `bg`: `#FBFAF7` (off-white cálido, no puro)
- `bg-elevated`: `#FFFFFF`
- `fg`: `#1A1A1A`
- `fg-muted`: `#5A554E`
- `fg-faint`: `#9A9489`
- `border`: `#E8E3DA`
- `accent`: `#0F3D33` (verde botánico aún más oscuro para legibilidad en claro)
- `accent-foreground`: `#FFFFFF`

**Tipografía** (registra con `next/font/google`):
- Display serif: **Cormorant Garamond** (variable `--font-display`) — para
  títulos grandes, nombres, eyebrows en italic. Mismo que el PDF.
- Body sans: **Inter** (variable `--font-sans`) — texto, UI, datos.
- Eyebrow caps: Inter con `letter-spacing` alto, `uppercase`, peso 500.
- Mono (data): **JetBrains Mono** (variable `--font-mono`) — solo para datos
  numéricos clave (macros, kcal).

**Escala tipográfica** (display caps editorial):
- Hero display: `clamp(64px, 12vw, 180px)` línea 0.9, Cormorant 600.
- Section display: `clamp(48px, 6vw, 96px)`, Cormorant italic.
- Eyebrow: 11px, letter-spacing 0.18em, uppercase, Inter 500.
- Body: 16px Inter, line-height 1.65.

**Otros:**
- Radius: `--radius` 6px (más sutil que el shadcn por defecto).
- Sombras: muy sutiles, dejá respirar al diseño.

## Etapas (un commit por etapa)

### Etapa 1 — Rename de marca a KCAELUM NUTRITION
Reemplaza en TODO el repo:
- "Plataforma Nutri" → "KCAELUM NUTRITION" (forma larga)
- "Plataforma Nutri" en logos / nav → "KCAELUM" (forma corta)
- `plataforma-nutri` en paquetes/scripts: déjalos como están (rompería el
  monorepo); el rebrand es solo de cara al usuario y los metadatos.
Toca: `app/layout.tsx` (metadata), CLAUDE.md, README.md, BRIEF.md,
componentes del landing (navbar, footer, hero), defaults de profesionales,
strings hardcoded en UI.
Commit: `feat(brand): rename a KCAELUM NUTRITION en UI y metadatos`.

### Etapa 2 — Design tokens + fuentes
Reescribe `apps/web/app/globals.css` con los tokens de arriba. Configura los
modos `:root` (claro) y `.dark` (oscuro). Registra Cormorant, Inter y
JetBrains Mono en `app/layout.tsx` con `next/font/google`. Actualiza
`tailwind.config.ts` para usar las variables CSS (extender colors,
fontFamily). Documenta el sistema en `docs/design-system.md` (un
párrafo por bloque + ejemplos de uso).
Commit: `feat(design): sistema de tokens KCAELUM + fuentes`.

### Etapa 3 — Landing rediseño cinematográfico (oscuro)
Aplica modo oscuro en el shell del landing (`app/page.tsx` o layout del
public root). Rediseña cada sección de `components/landing/`:
- **Navbar:** sutil, fondo translúcido con backdrop-blur al hacer scroll, nav en
  versalitas Inter, logo "KCAELUM" simbólico (puede ser solo la letra "K" en
  Cormorant italic o el wordmark — elige el más limpio).
- **Hero:** full viewport. Fondo: un `<div>` con gradiente oscuro + un
  placeholder cinematográfico (usá un fondo CSS con `radial-gradient` ahumado
  hasta que haya foto real). Headline en Cormorant 600 mayúsculas masivo —
  texto: **"EL ESTÁNDAR CLÍNICO."** (a una línea o dos). Sub en Cormorant
  italic más fino. CTAs limpios: primario verde botánico filled, secundario
  ghost con borde. Eyebrow arriba: "KCAELUM NUTRITION · PERÚ".
- **Marquee strip:** texto scrolling horizontal con
  `PLAN CLÍNICO · WHATSAPP · YAPE · INTERCAMBIOS · ANTROPOMETRÍA · ...` repetido,
  separado por bullets. Animación CSS infinita. En versalitas, Inter 500.
- **Beneficios (3 tarjetas):** estilo editorial — número grande en Cormorant
  italic (01, 02, 03), título en Cormorant, descripción en Inter, sin
  iconos saturados; o iconos finos tipo Lucide a 1px.
- **Cómo funciona (4 pasos):** layout magazine, columnas anchas, números
  display en Cormorant italic grandes, mucho aire.
- **Pricing:** tarjetas refinadas, fondo `bg-elevated`, borde sutil, el plan
  destacado con borde verde botánico en vez de pop visual estridente. Mantén las
  notas de "REFERENCIAL" que ya están.
- **CTA final:** display masivo + botón verde botánico.
- **Footer:** minimal, en versalitas, con "KCAELUM" en Cormorant italic
  centrado abajo.
Commit: `feat(landing): rediseño cinematográfico editorial KCAELUM`.

### Etapa 4 — Dashboard refresh (claro refinado)
Aplica modo claro al shell del dashboard (`(dashboard)/layout.tsx`). Mantén
estructura actual pero refina:
- **Sidebar:** fondo `bg-elevated` (blanco puro), borde derecho sutil, logo
  "KCAELUM" en Cormorant italic arriba. Items en Inter 500, item activo con
  un trazo izquierdo verde botánico de 2px (no fondo coloreado).
- **Topbar/header del contenido:** título de página en Cormorant italic
  display, breadcrumb o eyebrow en versalitas.
- **Tarjetas:** `bg-elevated`, borde 1px `border`, padding generoso, sin
  sombras pesadas.
- **Tablas:** thead en versalitas Inter 500, tbody Inter 400, valores
  numéricos clave en JetBrains Mono.
- **Empty states:** ilustrativos con un eyebrow, un título Cormorant
  italic, una línea de body Inter, y un CTA ghost. Ej: "Aún no hay pacientes.
  Crea el primero para arrancar tu consulta."
- **Botones:** primary verde botánico filled, secondary outline, ghost para terciarios.
- **Inputs:** focus ring verde botánico fino.
Commit: `feat(dashboard): refresh visual claro refinado KCAELUM`.

### Etapa 5 — Componentes UI cohesivos
Actualiza `components/ui/` (button, card, input, label, select, table,
textarea) para usar tokens KCAELUM y la nueva tipografía. Mantén la API de
los componentes (no rompas usos existentes), solo cambia estilos y variantes.
Agrega una variante `display` al Button (para CTAs grandes) y una variante
`editorial` al Card (con padding/borde refinado).
Commit: `feat(ui): componentes base con tokens KCAELUM`.

### Etapa 6 — Personalización por nutricionista (extender la 0010)
Hoy `professionals` tiene `pdf_theme`, `pdf_accent_color`, `pdf_tagline`.
Agrega:
- Migración aditiva `0018_app_branding.sql` con
  `app_theme text default 'light'` (valores: `light` / `dark`),
  `app_accent_color text` (override del dorado por nutri; null = usa el default
  de marca).
- En `(dashboard)/layout.tsx`, lee el `app_theme` del profesional logueado y
  aplica la clase `.dark` cuando corresponda. Si el `app_accent_color` está
  seteado, inyecta una `<style>` con `--accent: <hex>`.
- En `settings/page.tsx`: agrega controles (un selector light/dark y un input
  de color con preview en vivo). Extiende `updateProfile` en `settings/actions.ts`.
- Al final del lote: dame la lista de migraciones nuevas a aplicar (`0018`).
Commit: `feat(branding): tema y color de acento por nutricionista`.

### Etapa 7 — Documentación
Actualiza `docs/design-system.md` con tokens, fuentes, ejemplos de cada
componente, y la guía de personalización del nutri. Actualiza `CLAUDE.md`
sección "Convenciones del código" para mencionar el sistema KCAELUM.
Commit: `docs: sistema de diseño KCAELUM`.

## Reglas globales
- Commit por etapa con mensaje claro. Si una etapa rompe `pnpm typecheck`,
  arregla antes de commitear.
- Migraciones siempre **aditivas e idempotentes**. Tú no puedes aplicarlas;
  consolídalas al final.
- **No rompas funcionalidad existente** — el rediseño es de estilo y
  jerarquía, no de lógica. Si un cambio toca un Server Action o una
  validación, pausa y pregúntame.
- No bajes fuentes locales (ya hay drama con eso) — usa `next/font/google`
  para todo.
- Verifica visualmente con `pnpm dev` que el landing y al menos una página
  del dashboard se vean bien antes de commitear cada etapa.

## Al final dame
- Lista de commits (hash + título).
- Lista de migraciones a aplicar en Supabase.
- Capturas o descripción de cómo quedó el landing y el dashboard.
- Lo que quedó ambiguo o pendiente.

=== FIN ===
