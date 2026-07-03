# Cómo arrancar el proyecto en Claude Code

## Antes de abrir Claude Code

1. Crea la carpeta del proyecto:
   ```bash
   mkdir ~/plataforma-nutri
   cd ~/plataforma-nutri
   ```

2. Copia estos tres archivos dentro de la carpeta:
   - `BRIEF.md` (la visión completa)
   - `schema.sql` (la base de datos completa)
   - `PRIMER-PROMPT.md` (este archivo)

3. Inicializa Git:
   ```bash
   git init
   git add .
   git commit -m "Initial brief and schema"
   ```

4. Abre Claude Code:
   ```bash
   claude
   ```

---

## Primer prompt — copiar y pegar tal cual

Cuando estés dentro de Claude Code, pega esto exacto:

```
Hola. Vamos a construir un SaaS para nutricionistas (estilo Almendra pero mejor).

PASO 1: Lee con atención el archivo BRIEF.md. Ese archivo tiene la visión
completa del producto, los diferenciadores, los 5 agentes de IA, el stack,
las fases y la estructura de carpetas. Después lee schema.sql para ver toda
la base de datos.

Cuando termines de leer, NO empieces a codear todavía. Hazme un resumen de
3 párrafos confirmando que entendiste:
- Qué estamos construyendo y para quién
- Cuál es el diferenciador principal vs Almendra
- Cuál es el alcance de la Fase 1 (MVP)

Después espera mi luz verde para empezar a montar el esqueleto del monorepo.
```

---

## Segundo prompt — después de su confirmación

Cuando Claude Code te confirme que entendió, pégale esto:

```
Perfecto. Ahora monta el esqueleto inicial del monorepo, en la carpeta actual.
Específicamente:

1. Crea pnpm-workspace.yaml y package.json raíz para un monorepo con apps/* y packages/*
2. Crea apps/web como Next.js 15 con TypeScript, Tailwind CSS y shadcn/ui inicializado
3. Crea apps/mobile como app Expo con TypeScript y expo-router
4. Crea packages/types con el typescript de tipos compartidos (vacío por ahora)
5. Crea packages/agents con un index.ts que exporte los 4 agentes (vacíos, solo el scaffold):
   onboarding-agent, plan-generator, progress-analyst, recipe-assistant
6. Crea packages/integrations/daily-coach/ con scaffolds vacíos para client.ts, webhook.ts, types.ts y README.md (este es el cliente para integrar con nuestro Daily Coach externo ya existente)
7. Crea supabase/migrations/ y copia ahí el schema.sql renombrado a 0001_initial_schema.sql
8. Crea .env.example con todas las variables del BRIEF.md sección 9 (incluye las 3 del Daily Coach)
9. Crea .gitignore apropiado para Next.js + Expo + node_modules + .env.local
10. Crea README.md con instrucciones de cómo correr el proyecto localmente

NO instales todavía. Solo crea los archivos y muéstrame el árbol de carpetas
final con `tree -L 3 -I node_modules`. Después dime qué comando uso para hacer
`pnpm install` correctamente.

IMPORTANTE: Antes de cualquier paso, pídeme aprobación si vas a correr comandos
que descarguen muchas dependencias o modifiquen el sistema.
```

---

## Tercer prompt — después de armar el esqueleto

```
Ahora instala las dependencias (yo te doy luz verde para pnpm install) y
verifica que la web corre con `pnpm --filter web dev`. Si todo compila,
pasamos a la siguiente fase.
```

---

## Cuarto prompt — Supabase

```
Vamos a configurar Supabase. Yo ya creé el proyecto en supabase.com con
región São Paulo. Mi NEXT_PUBLIC_SUPABASE_URL es [PEGA TU URL] y mi
NEXT_PUBLIC_SUPABASE_ANON_KEY es [PEGA TU ANON KEY].

1. Crea .env.local en apps/web con estas variables
2. Instala @supabase/supabase-js y @supabase/ssr en apps/web
3. Crea apps/web/lib/supabase/ con los clientes server, client y middleware
   siguiendo el patrón oficial de Supabase para Next.js App Router
4. Crea el middleware de Next.js para refrescar sesiones

Después dame el SQL del archivo supabase/migrations/0001_initial_schema.sql
para que yo lo pegue en el SQL Editor de Supabase.
```

---

## Quinto prompt — Landing y Auth

```
Vamos con la primera pantalla visible. Construye:

1. Landing pública en app/(public)/page.tsx con:
   - Hero: título grande, subtítulo, CTA "Empezar gratis"
   - 3 columnas explicando los 3 beneficios clave (planes IA, WhatsApp, pagos)
   - Sección "Cómo funciona" con 4 pasos
   - Sección de precios con los 4 planes del BRIEF.md
   - Footer

2. Página de signup en app/(auth)/signup/page.tsx
3. Página de login en app/(auth)/login/page.tsx

Estilo: minimalista, moderno tipo Linear/Cal.com. Usa shadcn/ui para los
componentes (button, input, card). Paleta neutra con un color de acento
verde menta (#10b981). Mobile-first.

Después de mostrarme el resultado, hacemos signup de prueba y veremos que
se crea correctamente en Supabase.
```

---

## Reglas que tienes que recordarle a Claude Code

Después de cada bloque grande, recuérdale estas reglas si las olvida:

1. **No instales dependencias sin pedir permiso primero.**
2. **TypeScript estricto, sin `any`.**
3. **Server Components por default, `"use client"` solo cuando hace falta.**
4. **RLS activado en TODAS las tablas (ya está en el schema).**
5. **Nunca commitees `.env.local`.**
6. **Cuando agregues prompts de agentes IA, ponlos en `packages/agents/<agent>/prompt.ts`, NUNCA hardcoded sueltos.**
7. **Haz commits frecuentes con mensajes claros en imperativo (`feat: add patient form` en vez de `added patient form`).**
8. **Si una decisión técnica no es obvia, pregúntame antes de tomarla.**

---

## Después del MVP

Cuando tengas Fase 1 funcionando, los siguientes prompts serán:

- "Implementa el Plan Generator Agent en packages/agents/plan-generator"
- "Conecta WhatsApp Cloud API y crea el webhook entrante"
- "Implementa el flujo de Culqi para cobros con Yape"
- "Crea la app móvil del paciente con login y vista del plan"

Pero no te apures, paso a paso. **El error más grande en estos proyectos
es querer hacer todo a la vez.** Una feature a la vez, probada, mergeada,
y luego la siguiente.
