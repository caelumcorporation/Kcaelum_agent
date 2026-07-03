# Modo autónomo — Plataforma Nutri (instrucciones para Claude Code)

> **Cómo usar:**
> 1. Usa **un solo terminal** para el modo autónomo (no lo combines con otras
>    instancias corriendo en paralelo: los commits chocarían).
> 2. Activa el auto-aceptar de ediciones: presiona **Shift+Tab** hasta que abajo
>    diga **"accept edits on"**. Así Claude Code no te pide permiso por cada
>    archivo.
> 3. Pega el bloque de abajo (desde `=== PEGAR DESDE AQUÍ ===`) y déjalo trabajar.
> 4. Te detendrá **solo** para lo peligroso (lista de guardarraíles). Revisa los
>    commits cuando termine el lote.

---

=== PEGAR DESDE AQUÍ ===

Vas a trabajar en **modo autónomo** en este repo (Plataforma Nutri). Respóndeme
en **castellano neutro, sin voseo**, y sigue siempre las convenciones de
`CLAUDE.md`.

## Cómo quiero que trabajes

- Avanza por el backlog de abajo **en orden, sin detenerte a pedirme permiso por
  cada edición**. Sé exhaustivo; tómate el contexto y el tiempo que necesites.
- Después de **cada** tarea terminada: corre `pnpm typecheck` (y `pnpm build` si
  la tarea es grande), arregla lo que rompas, y haz un **commit** con mensaje
  claro (`feat:` / `fix:` / `chore:`). Cada tarea = un commit = un punto de
  restauración.
- Tras cada commit, escribe una línea de resumen (qué hiciste + hash) y sigue con
  la siguiente tarea **sin esperarme**.
- Si una tarea depende de algo que aún no existe, créalo o reordena; no te
  bloquees.
- Commitea **solo los archivos de la tarea en curso** (no `git add .` a ciegas si
  hay cosas no relacionadas sin commitear).

## Guardarraíles (NO negociable — protege el trabajo y los datos)

**Detente y pregúntame ANTES de:**

- Cualquier operación que **borre o pierda datos**: `DROP` de tablas/columnas,
  `DELETE` masivos, migraciones destructivas, vaciar seeds.
- `git reset --hard`, `git push --force`, borrar ramas o reescribir historia.
- Borrar archivos en masa o mover carpetas grandes.
- Tocar, exponer o cambiar secretos (`.env*`, llaves) o **aflojar** políticas
  RLS / seguridad.
- Cualquier cosa **irreversible** que no se pueda deshacer con un `git revert`.

Para todo lo demás (escribir/editar código, crear archivos, **migraciones
aditivas**, instalar dependencias normales): adelante, sin preguntar.

## Si una decisión de arquitectura es ambigua

No te bloquees: elige la opción más estándar y mantenible, **documenta tu
decisión** en `docs/` (un párrafo: qué elegiste y por qué) y sigue. Yo la reviso
después por los commits.

## Backlog (en orden)

1. **[hardening]** Validar `food_id` contra el catálogo antes del INSERT en
   `plans/actions.ts`, con fallback a `custom_name` si no existe. *(Si ya se hizo
   en otra sesión, sáltala.)*
2. **[hardening]** Persistir la respuesta cruda del modelo en
   `agent_actions.payload.raw_response`.
3. **[adaptativo]** Incluir las últimas 3-5 mediciones del paciente en el prompt
   del Plan Generator (primer paso hacia un motor adaptativo).
4. **[polish]** Desactivar el botón "Enviar por WhatsApp" en
   `plans/[planId]/page.tsx` cuando el paciente no tiene `whatsapp_number`, con
   tooltip explicativo. Evita el falso "enviado".
5. **[Etapa 2 — la grande]** Armador de planes por **intercambios** con macros en
   tiempo real, persistido en `meal_plans/meals/meal_items`. Primero inspecciona
   `foods` y `household_measures`, diseña el modelo de datos de grupos de
   intercambio y **documenta la decisión en `docs/`**. Modelo conceptual: grupos
   de intercambio con macros por porción estándar (almidones, proteína magra,
   grasas, frutas, verduras, lácteos, menestras) y, dentro de cada grupo, el
   nutricionista elige el alimento específico (de `foods`) con su medida casera.
   La UI debe seguir el estilo claro/menta de la app (NO el tema oscuro de
   prototipos). Macros en vivo vs el objetivo del plan, contador de porciones por
   comida.
6. **[Etapa 3]** Antropometría clínica: extender `measurements` (o tabla nueva)
   para pliegues, perímetros y Σ6 con percentiles (referencia Holway). Aditivo,
   sin romper lo existente. Por paciente, en su ficha.
7. **[Etapa 4]** Lista de compras generada desde el plan (con rotación de
   proteínas: pollo → carne → pescado → huevo → menestras) + mejorar la salida
   del plan con la marca del nutricionista, lista para enviar por el Daily Coach.

Empieza por la tarea 1 y avanza hasta terminar todo el backlog. Al final, dame un
**resumen general** y la **lista de commits** que hiciste.

=== FIN ===
