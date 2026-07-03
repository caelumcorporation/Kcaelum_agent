# Prompt para Claude Code — Reescribir el copy del landing (parallel-safe)

> **Cómo usar:** este prompt va en el **segundo terminal**, mientras el modo
> autónomo corre en el otro. Está diseñado para tocar SOLO el landing y no
> cruzarse con el backlog del autónomo.
>
> **Antes de correrlo:** en este terminal, commitea primero el trabajo del botón
> de WhatsApp si sigue sin commitear (`plans/[planId]/actions.ts` y
> `plans/[planId]/page.tsx`).

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones de
`CLAUDE.md`.

## ⚠️ Restricción de paralelismo (IMPORTANTE)

Otra instancia de Claude Code está corriendo **en modo autónomo** sobre el resto
del repo. Para no chocar, en esta tarea **SOLO** puedes tocar:

- `apps/web/components/landing/*` (navbar, hero, benefits, how-it-works, pricing,
  cta, footer)
- `apps/web/app/page.tsx` (solo si hace falta)

**NO toques nada más.** En especial: nada de `plans/`, `foods`, `measurements`,
`components/dashboard/`, `packages/`, `supabase/migrations/` ni `docs/`.
Al commitear, agrega **solo** archivos de `components/landing/` (y `app/page.tsx`
si lo editaste). **No uses `git add .`.**

## Objetivo

Mejorar el copy del landing para que (a) **no mencione competidores** y (b)
venda la propuesta de valor real del producto. NO rediseñes el layout ni cambies
estilos: **solo el texto** (y mantén el estilo claro/menta actual).

### 1. Quitar el nombre del competidor

En `components/landing/benefits.tsx` hay un título que dice "Todo lo que Almendra
te cobra caro, integrado y mejor". **Quita la palabra "Almendra"** y, en general,
no nombres a ningún competidor en ningún lado. Reemplázalo por un título
orientado al beneficio (ej. "Todo tu consultorio en un solo lugar" o similar).
Verifica con grep que no quede ninguna mención a "Almendra" en el landing.

### 2. Posicionamiento (la historia que debe contar)

El diferenciador del producto, en orden:

1. **Coach por WhatsApp con IA:** los pacientes hablan con agentes por WhatsApp;
   registran comidas, peso y dudas; el nutricionista decide y los agentes
   ejecutan. (El hero ya apunta a esto — mantenlo.)
2. **Planes clínicos de verdad:** armado por intercambios, antropometría y macros,
   no solo "una dieta en PDF".
3. **Hecho en Perú / LATAM:** cobros locales (Yape, Plin, Culqi) y catálogo de
   alimentos peruanos.
4. **Te ahorra tiempo:** planes en segundos, seguimiento que no se pierde entre
   chats.

Reescribe los textos de cada sección (benefits, how-it-works, cta, navbar/footer
si aplica) para reforzar esta historia, en un tono claro, profesional y cercano
(castellano neutro peruano, sin voseo).

### 3. Qué NO inventar

- **No inventes precios finales.** El modelo de precio aún no está decidido. En
  `pricing.tsx`, deja la estructura/textos como placeholders razonables (o lo que
  ya haya) y NO pongas cifras como si fueran definitivas. Si hay números hoy,
  márcalos claramente como ejemplo.
- **No inventes estadísticas, logos ni testimonios** ("+2,000 nutricionistas",
  etc.). Si hay placeholders, déjalos como placeholders.
- **No cambies el nombre del producto.** Usa el que ya está en el código.

## Verificación (antes de decir que terminaste)

1. `cd apps/web && pnpm typecheck` pasa (ignora errores en archivos fuera del
   landing: son del otro agente en paralelo).
2. `grep -ri "almendra" apps/web/components/landing apps/web/app/page.tsx` no
   devuelve nada.
3. No tocaste ningún archivo fuera de `components/landing/` y `app/page.tsx`.
4. Commitea SOLO esos archivos con un mensaje tipo
   "copy: reposicionar landing y quitar mención a competidor".
5. Muéstrame un resumen de qué cambiaste por sección.

=== FIN ===
