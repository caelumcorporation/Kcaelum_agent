# Prompt para Claude Code — Error amistoso del slug en Configuración (parallel-safe)

> **Cómo usar:** va en el **terminal derecho** (el que ya terminó el landing).
> Diseñado para no cruzarse con el modo autónomo que corre en el otro terminal.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones de
`CLAUDE.md`.

## ⚠️ Restricción de paralelismo

Otra instancia de Claude Code corre **en modo autónomo** sobre el resto del repo.
En esta tarea **SOLO** puedes tocar:

- `apps/web/app/(dashboard)/dashboard/settings/actions.ts`
- `apps/web/app/(dashboard)/dashboard/settings/page.tsx` (solo si hace falta para
  mostrar el mensaje, y solo esta página)

**No toques nada más.** Al commitear, agrega solo esos archivos (no `git add .`).

## Problema

En `settings/actions.ts`, la función `updateProfile` ya normaliza el slug bien
(`normalizeSlug`), pero cuando el `public_slug` ya existe, el `update` a
`professionals` falla por la restricción `unique` y el código hace:

```ts
if (error) {
  redirect("/dashboard/settings?error=" + encodeURIComponent(error.message));
}
```

Eso muestra el **mensaje crudo de Postgres** (algo como "duplicate key value
violates unique constraint…"), feo y confuso para el nutricionista.

## Qué construir

En `updateProfile`, mejora el manejo de error **sin cambiar la lógica que ya
funciona**:

1. Si el error es una **violación de unicidad** (código Postgres `23505` →
   `error.code === "23505"`), redirige con un mensaje amistoso, por ejemplo:
   > "Ese enlace público ya está en uso. Elige otro."
   (En esta tabla el único campo único que puede chocar es `public_slug`, así que
   tratar `23505` como "slug ocupado" es correcto.)
2. Si el usuario escribió algo en el campo de slug pero al normalizar queda vacío
   (puros caracteres inválidos), redirige con:
   > "El enlace público no es válido. Usa letras, números y guiones."
3. Para cualquier **otro** error inesperado, en vez del mensaje crudo, usa uno
   genérico amistoso (ej. "No se pudo guardar. Inténtalo de nuevo.") y opcional-
   mente loguea el real con `console.error`.

Mantén el flujo de éxito tal cual (`revalidatePath` + `redirect("…?ok=1")`), y
no envuelvas `redirect()` en try/catch.

## Verificación (antes de decir que terminaste)

1. `cd apps/web && pnpm typecheck` pasa (ignora errores en archivos fuera de
   `settings/`: son del otro agente en paralelo).
2. Probar a mano: con dos cuentas/profesionales, intentar guardar un slug ya
   tomado debe mostrar "Ese enlace público ya está en uso. Elige otro." y NO el
   mensaje de Postgres.
3. Solo tocaste archivos de `settings/`.
4. Commitea solo esos archivos con un mensaje tipo
   "fix: mensaje amistoso cuando el slug público ya está en uso".
5. Muéstrame el diff.

=== FIN ===
