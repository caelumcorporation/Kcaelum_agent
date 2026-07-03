# PROMPT — Bugs jornada 26 jun · Lote A (9 bugs chicos · TURBO)

> **Cómo usar (modo turbo):**
> 1. Árbol git limpio. Lotes anteriores pusheados a main.
> 2. Cierra Claude Code (Ctrl+C dos veces).
> 3. Relanza: `claude --dangerously-skip-permissions`
> 4. Pega lo que está debajo de `=== PEGAR DESDE AQUÍ ===`.
> 5. Estimado: 4-6h. Sin migraciones nuevas (excepto consolidación opcional de teléfono profesional).
>
> ⚠️ Bypass activo. Recovery vía `git revert`. Commits frecuentes.
>
> **NO incluye:** la reconstrucción de la tabla unificada de Antropometría
> (bug #10). Eso va en `PROMPT-bugs-jornada-26jun-B.md` aparte, después
> de que este termine y se pushee.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en castellano neutro peruano, sin voseo, sin argentinismos.
Sigue `CLAUDE.md` y `/docs/handoff-context.md`.

**Contexto:** 9 bugs chicos detectados en producción en sesión del 26 jun.
Ninguno toca antropometría ni plan builder. Cada bloque es independiente.
Sin migraciones obligatorias.

## ANTES DE CUALQUIER COSA — Verifica el estado del repo

```
pwd && git branch --show-current && git log --oneline -10 && git status -s && pnpm typecheck
```

Tienes que estar en `main` con árbol limpio y typecheck verde.

Si ves commits que ya hicieron parte de este backlog
(`fix(jornada-26jun):`, `feat(perfil-nutri):`, `feat(packs-modal):`,
`feat(agenda-click):`, `feat(galeria-comparar):`), continúa desde donde
quedaste.

## MODO TURBO — guardarraíles

### ✅ HAZ sin preguntar:
- Ediciones, refactors, división en sub-componentes, componentes UI nuevos
  reusables.
- `git add <files>`, `git commit`, `git status`, `git log`, `git diff`.
- `pnpm install`, `pnpm typecheck`, `pnpm build`, `pnpm lint`.
- `grep`, `find`, `cat`, `head`, `tail`.
- Documentar decisiones en `docs/handoff-context.md`.

### ⛔ DETENTE Y PREGÚNTAME ANTES DE:
- `git reset --hard`, `git push --force`, reescribir historia.
- DROP TABLE/COLUMN, TRUNCATE, DELETE FROM sin WHERE.
- Tocar `apps/web/components/dashboard/antropometria/*` (otro lote dedicado
  para el bug #10).
- Tocar `apps/web/components/dashboard/consultations/*`, plan builder,
  landing.
- Modificar fórmulas de `lib/anthropometry/*` (validadas).

### Reglas de avance:
- Commit por bloque (`fix(jornada-26jun): bloque N - ...`).
- No `git add .`. Solo archivos de la tarea.
- Castellano peruano neutro siempre.

---

## LOTE A1 — Quick wins visuales (3 bugs, ~45min)

### Bloque 1 · Botón "Enviar por WhatsApp" → texto corto
- **Pantalla:** header del perfil del paciente (`/dashboard/patients/[id]`).
- **Fix:** cambiar el label del botón de "Enviar por WhatsApp" a solo
  **"WhatsApp"** (texto). Mantener el ícono actual + el verde botánico
  (`var(--accent)`) + el `<Link>` con `wa.me/<phone>`. Tooltip opcional
  al hover: "Enviar mensaje por WhatsApp".
- **Archivo:** buscar el botón en `apps/web/app/(dashboard)/dashboard/patients/[id]/page.tsx`
  o en el componente de header del perfil que lo contenga.

### Bloque 2 · BmiChart: grilla guía
- **Pantalla:** gráfico de Clasificación IMC en tab Antropometría.
- **Fix:** agregar grilla al SVG del `BmiChart` para poder leer fácilmente
  las coordenadas peso/talla del punto del paciente.
  - Líneas verticales cada 10 kg (40, 50, ..., 150).
  - Líneas horizontales cada 0.05 m (1.40, 1.45, ..., 2.20).
  - Estilo: `stroke="var(--border)"`, `stroke-width="0.5"`,
    `stroke-dasharray="2,2"`, `opacity="0.5"`.
  - Rendear ANTES de los polígonos de color (capas inferiores) para
    que no compitan visualmente.
  - Labels de ejes ya existentes se mantienen.
- **Archivo:** `apps/web/components/dashboard/antropometria/bmi-chart.tsx`.

### Bloque 3 · Banners: quitar fade gradient horrible
- **Pantallas:** dashboard home — banner amarillo de progreso "40% configurada"
  + banner marquee negro "+5 PACIENTES ESTA SEMANA".
- **Problema:** ambos tienen `mask-image` / `linear-gradient` en bordes que
  difumina el contenido. Banner negro corta texto a la mitad. Banner cream
  deja "manchas" borrosas sobre el fondo.
- **Fix:**
  - **Banner progreso** (NO es marquee): quitar el fade completamente.
    Borde nítido. Si hay overflow horizontal, que se corte limpio.
  - **Banner marquee** (`dashboard-marquee.tsx`): reducir el fade de
    ~60-80px a **8px máximo** por lado. O eliminarlo si el carrusel ya
    tiene overflow controlado por padding.
- **Archivos:**
  - Banner progreso: probablemente `apps/web/app/(dashboard)/dashboard/page.tsx`
    o `<AccountProgressBanner>` (buscar).
  - Banner marquee: `apps/web/components/dashboard/dashboard-marquee.tsx`.

**Verificación Lote A1:** Visual en `/dashboard` y en perfil de paciente.

---

## LOTE A2 — Finanzas siempre con charts (1 bug, ~30min)

### Bloque 4 · Eliminar empty state grande, renderear charts vacíos inline
- **Pantalla:** `/dashboard/finances`.
- **Hoy:** si no hay payments, se muestra solo `<EmptyStateCard>` "Aún no
  registraste cobros" y los charts ya construidos (`<FinancesKpis>`,
  `<IncomeChart>`, `<PaymentMethods>`) NO se renderean. Decisión Bruno:
  cambiar lógica.
- **Fix:**
  - Eliminar el guard `if (no payments) return <EmptyStateCard>` en
    `apps/web/app/(dashboard)/dashboard/finances/page.tsx`.
  - Renderear SIEMPRE los 3 componentes:
    - `<FinancesKpis>`: con valores en 0 / "—" cuando no hay data.
    - `<IncomeChart>`: con barras vacías (o un placeholder de barras
      grises sutiles) + leyenda inline "Aún sin datos · registra tu
      primer pago".
    - `<PaymentMethods>`: con donut/lista vacíos + CTA "Registra tu
      primer pago".
  - El botón "+ Registrar pago" del header sigue siendo el CTA principal.
  - Ajustar cada componente para que acepte data vacía sin romperse y
    tenga su propio empty state interno.
- **Archivos:**
  - `apps/web/app/(dashboard)/dashboard/finances/page.tsx`.
  - `apps/web/components/dashboard/finances/finances-kpis.tsx`.
  - `apps/web/components/dashboard/finances/income-chart.tsx`.
  - `apps/web/components/dashboard/finances/payment-methods.tsx`.

**Verificación Lote A2:** entrar a `/dashboard/finances` con BD vacía →
ver los 3 componentes renderados con sus empty states inline.

---

## LOTE A3 — Perfil del nutri (2 bugs, ~1.5h)

### Bloque 5 · Form rediseño: fusionar Teléfono+WhatsApp + País dropdown + Ciudad dropdown
- **Pantalla:** Configuración · Perfil profesional (`/dashboard/settings`).

#### 5.1 — Fusionar Teléfono + WhatsApp en un solo campo
- Hoy: 2 campos separados. Mayoría usa el mismo número.
- Reemplazar con UN campo "WhatsApp" (con label opcional "También se usa
  como teléfono de contacto").
- Usar selector de país con banderita (PE 🇵🇪 +51 por default).
- **Reusar el componente `<PhoneInput>` del form de paciente.** Si no
  está extraído como reusable, extraerlo a `components/ui/phone-input.tsx`
  y migrar ambos call sites (paciente + profesional) al mismo.
- Persistir en formato E.164 (`+51954092424`).
- **Migración opcional:** verificar si `professionals` tiene `phone` +
  `whatsapp_number` separados. Si sí:
  - Mantener `whatsapp_number` como columna canónica.
  - Dejar `phone` como columna deprecada (NO drop) que el form ya no toca
    pero existe en BD por compatibilidad.
  - Si el profesional tenía dato en `phone` pero no en `whatsapp_number`,
    hacer un UPDATE SQL one-time en una migración nueva
    `00XX_professional_phone_consolidate.sql` que copia `phone` →
    `whatsapp_number` donde este último esté NULL.

#### 5.2 — País: dropdown con banderita + búsqueda
- Reemplazar el input texto "PE" por componente nuevo
  `<CountrySelect>` en `apps/web/components/ui/country-select.tsx`.
- Lista mínima: LATAM completo (PE, AR, CL, UY, PY, BO, EC, CO, VE, BR, MX,
  GT, HN, SV, NI, CR, PA, CU, DO, PR) + USA + España.
- Cada opción: banderita emoji + nombre + código ISO (ej. "🇵🇪 Perú · PE").
- Búsqueda por nombre (combobox tipo shadcn).
- Default: PE.
- Persistir el código ISO 2 letras en BD (`patients.country` o donde sea).

#### 5.3 — Ciudad: dropdown dependiente del país
- Componente nuevo `<CitySelect>` en `apps/web/components/ui/city-select.tsx`.
- Recibe prop `country: string` (ISO 2 letras).
- Si `country === "PE"`: lista hardcoded con las 24 capitales departamentales:
  Lima Metropolitana, Arequipa, Cusco, Trujillo, Chiclayo, Piura,
  Iquitos, Huancayo, Chimbote, Tacna, Pucallpa, Cajamarca, Sullana, Ica,
  Juliaca, Huánuco, Ayacucho, Puno, Tarapoto, Tumbes, Talara, Huaraz,
  Chincha, Paita, Huacho, Cerro de Pasco, Moquegua, Abancay, Moyobamba,
  Puerto Maldonado, Chachapoyas, Huamanga. Más opción "Otra ciudad…" que
  abre input libre.
- Si `country !== "PE"`: solo opción "Otra ciudad…" con input libre
  (lista global de ciudades sería pesada — futuro).
- Estilo consistente con shadcn `<Select>` v8.

- **Archivos:**
  - Form del profesional: `apps/web/app/(dashboard)/dashboard/settings/...`
    (verificar el componente exacto — puede ser
    `professional-profile-form.tsx`).
  - Componentes nuevos en `apps/web/components/ui/`: `phone-input.tsx`
    (si no existía extraído), `country-select.tsx`, `city-select.tsx`.

### Bloque 6 · "Slug público" → "Tu enlace público"
- Mismo form profesional.
- Cambiar label `Slug público (/n/[tu-slug])` por **`Tu enlace público`**
  (con asterisco si es obligatorio).
- Debajo del input, hint dinámico en `font-mono text-xs text-ink-faint`:
  `Tu página queda en: /n/{valor-escrito}` (se actualiza en vivo;
  placeholder `/n/[tu-enlace]` si vacío).
- Mantener placeholder del input (`maria-garcia`).
- NO renombrar la columna en BD (sigue siendo `slug` o `public_slug`).
- **Archivo:** mismo form del bloque 5.

**Verificación Lote A3:** entrar a `/dashboard/settings`, ver:
- 1 solo campo "WhatsApp" con bandera (no 2 campos separados).
- País como dropdown con búsqueda.
- Ciudad como dropdown dependiente.
- Label "Tu enlace público" con hint dinámico.

---

## LOTE A4 — Modales reusables (2 bugs, ~1.5h)

### Bloque 7 · "Nuevo pack" como modal en lugar de página
- **Pantalla:** `/dashboard/packages`.
- **Hoy:** botón "+ Nuevo pack" navega a `/dashboard/packages/new` con
  form full-page. Se siente antiguo, pierde contexto de la lista.
- **Fix:**
  - Convertir el form actual (`packages/new/page.tsx`) en un componente
    cliente reusable, ej. `<PackForm>` en
    `apps/web/components/dashboard/packages/pack-form.tsx`.
  - Montarlo dentro de un `<Dialog>` de shadcn en la página
    `/dashboard/packages/page.tsx`.
  - Trigger: el botón "+ Nuevo pack" abre el modal.
  - Server action queda igual.
  - Al guardar éxito: cierra modal + `revalidatePath('/dashboard/packages')`
    + toast "Pack creado".
  - Al cancelar / click fuera: cierra sin guardar.
  - Lo mismo aplica para EDITAR pack: el row clickeable abre el mismo
    `<Dialog>` con el form en modo edit + datos prellenados.
  - La ruta `/dashboard/packages/new` puede deprecarse (redirect 308 a
    `/dashboard/packages?action=new` o eliminar). Decidir.

### Bloque 8 · Agenda: click directo en celda hora×día → nueva consulta
- **Pantalla:** `/dashboard/appointments` (vista Semana / Día).
- **Hoy:** grilla es solo display. Crear cita requiere botón "Agendar"
  arriba + llenar fecha/hora manual.
- **Fix:**
  - Hacer la grilla del calendario interactiva.
  - Hover sobre celda vacía → fondo `var(--cream-soft)` + cursor pointer
    + tooltip pequeño "Crear consulta · Mar 23 · 10:00".
  - Click en celda vacía → abre modal "Nueva consulta" con **fecha y
    hora pre-rellenadas** según el slot clickeado. El profe solo
    completa: paciente, tipo de consulta, duración (default 30 min),
    notas opcionales.
  - Si la celda ya tiene una cita, click muestra la cita existente (NO
    crea una nueva encima).
  - El modal reusa el mismo flujo del botón "Agendar" actual.
- **Archivos:** `apps/web/app/(dashboard)/dashboard/appointments/`
  (verificar componente de grilla + form de creación).

**Verificación Lote A4:**
- En `/dashboard/packages`, click "+ Nuevo pack" → abre modal, no navega.
- En `/dashboard/appointments`, click en una celda vacía del calendario
  → abre modal con esa fecha/hora rellenada.

---

## LOTE A5 — Galería before/after (1 bug, ~2h)

### Bloque 9 · Slider comparativo entre primera y última foto del mismo ángulo
- **Pantalla:** Galería del perfil paciente · tab Reporte.
- **Hoy:** las fotos se muestran como cards independientes (Frente / Perfil /
  Espalda) con su fecha.
- **Fix:**
  - Agregar a la galería un botón **"Comparar evolución"** o una sección
    **"Comparativa visual"** que abre un componente nuevo
    `<PhotoComparator>`.
  - El componente recibe `photos: PhotoMeta[]` agrupadas por ángulo.
  - Por cada ángulo (Frente / Perfil / Espalda):
    - Selector de "Foto A (antes)" y "Foto B (después)" desde la lista
      de fotos disponibles para ese ángulo. Default: primera (más vieja)
      y última (más nueva).
    - Render: las 2 fotos superpuestas en el mismo contenedor con un
      **divider arrastrable horizontal** en el centro. Al arrastrar el
      divider, se revela progresivamente la foto B sobre la A (patrón
      "before/after slider" clásico).
    - Etiquetas: fecha de cada foto en su esquina (A en izquierda, B en
      derecha).
  - Implementación: SVG/HTML nativo con `clip-path: inset()` controlado
    por la posición del cursor o un `<input type="range">` invisible.
    NO usar librería externa si se puede evitar.
  - Mobile: el divider funciona con touch.
- **Archivos:**
  - Galería actual: `apps/web/components/dashboard/patients/gallery-view.tsx`
    (verificar).
  - Componente nuevo: `apps/web/components/dashboard/patients/photo-comparator.tsx`.

**Verificación Lote A5:**
- Abrir galería de un paciente con 2+ fotos del mismo ángulo.
- Click "Comparar evolución" → ver slider con foto antigua a la izquierda
  y reciente a la derecha. Arrastrar divider revela progresivamente.

---

## Verificación final — criterio de "hecho"

1. `pnpm typecheck` verde.
2. `pnpm --filter web build` verde.
3. `pnpm lint` sin warnings nuevos.
4. `git status -s` limpio.
5. Manual en producción tras push:
   - Botón WhatsApp dice "WhatsApp" no "Enviar por WhatsApp".
   - BmiChart con grilla guía visible.
   - Banners sin fade horrible.
   - Finanzas muestra los 3 charts incluso sin payments.
   - Form profesional con 1 sólo campo WhatsApp + país/ciudad dropdowns +
     "Tu enlace público".
   - Click en "Nuevo pack" abre modal.
   - Click en celda de agenda abre modal con fecha/hora rellenadas.
   - Galería tiene "Comparar evolución" con slider before/after.

## REPORTE FINAL

```markdown
# Resumen del lote — Bugs jornada 26 jun · Lote A

## Tareas completadas (con commits)
- ✅ Bloque 1 — <hash> botón WhatsApp short
- ✅ Bloque 2 — <hash> BmiChart grilla
- ✅ Bloque 3 — <hash> banners sin fade
- ✅ Bloque 4 — <hash> finanzas charts siempre rendean
- ✅ Bloque 5 — <hash> perfil nutri rediseño form
- ✅ Bloque 6 — <hash> Tu enlace público
- ✅ Bloque 7 — <hash> packs modal
- ✅ Bloque 8 — <hash> agenda click directo
- ✅ Bloque 9 — <hash> galería slider comparativo

## Tareas bloqueadas
- 🟡 <si hubo>

## Migraciones para aplicar (Bruno corre en Supabase)
- 00XX_professional_phone_consolidate.sql (si aplicó migrar phone → whatsapp_number)

## Decisiones documentadas
- `docs/handoff-context.md`: <breve>

## Lo que quedó pendiente
- Bug #10 tabla unificada de Antropometría → PROMPT-bugs-jornada-26jun-B.md
- <otros si los hubo>

## Sugerencia de próximo paso
Validar visualmente en producción y lanzar Lote B (tabla unificada
antropometría v4).
```

=== FIN ===
