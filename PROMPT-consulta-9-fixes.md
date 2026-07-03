# Lote Consulta · 9 fixes UX (chips + sticky + cronómetro + toggle + comidas + % grasa + bug medidas)

> **Cómo usar:**
> 1. NO otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 4-5h CC.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "configurá", "agregá". Usa formas de "tú": haz, tienes, anda/ve, dime, fíjate, abre, pega, configura, agrega.

## Misión

Bruno está usando la pantalla de consulta y detectó 9 fricciones reales. Este lote las cierra TODAS sin romper nada existente.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio. Lee:
- `apps/web/app/(dashboard)/dashboard/patients/[id]/consulta/` (o el path donde vive la consulta).
- `apps/web/components/dashboard/consulta/` (componentes del wizard).
- `apps/web/components/dashboard/patient-form/` (form de ficha con chips de enfermedades).

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto, cero `any`.
3. Sistema visual v8 LOCKED (cream + verde botánico).
4. NO romper la persistencia existente; mejorarla.
5. Server Components por default; Client solo donde haya interactividad real.

## Bloque 1 — Chips con opción "Otro" (manual)

### 1.1 Componente `<ChipsWithOther />`

`apps/web/components/ui/chips-with-other.tsx`:
- Props: `options: string[]`, `value: string[]` (selected), `onChange`, `placeholder` (para input "Otro").
- Renderiza chips estándar + chip "+ Otro" al final.
- Click en "+ Otro" → abre input inline → al pulsar Enter, agrega el texto como chip custom seleccionado (con styling igual pero con icono "×" para quitar).
- Permite múltiples chips custom.

### 1.2 Aplicar en TODOS los grupos de chips de la ficha

Grupos identificados (verifica que no falte ninguno):
- ENFERMEDADES ACTUALES
- ALERGIAS
- ANTECEDENTES FAMILIARES
- PLAZO ESPERADO (con behavior especial — ver Bloque 3)
- Cualquier otro chip-list de la ficha clínica.

### 1.3 Persistencia

Los chips custom se guardan como strings normales en el mismo array de la columna existente. No requiere migración (los arrays ya aceptan strings arbitrarios).

Commit: `feat(consulta): chips con opcion "Otro" + input manual para enfermedades/alergias/antecedentes`.

## Bloque 2 — Panel derecho sticky (CONTEXTO / MEDICIÓN / NOTAS)

### 2.1 Layout del wizard de consulta

El panel derecho (con tarjetas CONTEXTO, MEDICIÓN ANTERIOR, NOTAS DE ESTA CONSULTA) debe:
- `position: sticky; top: 80px;` (debajo del header).
- `max-height: calc(100vh - 100px);` con `overflow-y: auto` interno.
- Al scrollear la columna izquierda, el panel queda visible.

### 2.2 Ajustar tarjeta "NOTAS DE ESTA CONSULTA"

Es la más importante de mantener siempre visible. Si el contenido total del panel excede el viewport, las tarjetas CONTEXTO y MEDICIÓN se compactan (colapsables con caret), pero NOTAS siempre visible y expandida por default.

Commit: `feat(consulta): panel derecho sticky con CONTEXTO/MEDICION/NOTAS siempre visible`.

## Bloque 3 — Plazo esperado con opción manual

### 3.1 En la sección "PLAZO ESPERADO"

Opciones fijas actuales: 3 meses · 6 meses · 1 año · Sin urgencia.

Agregar chip "+ Personalizado" que al hacer click abre un mini-form inline:
- Input numérico (1-365).
- Select de unidad (días / semanas / meses / años).
- Botón "Guardar" → reemplaza el chip "+ Personalizado" por chip "Personalizado: 8 semanas" (con × para borrar).

### 3.2 Guardar en BD

Columna `objective_timeframe text` ya existe (verifica). Si es "personalizado", guarda como "8 weeks", "45 days", etc. — texto libre interpretable.

Commit: `feat(consulta): plazo esperado con opcion personalizado (numero + unidad)`.

## Bloque 4 — Cronómetro flotante (FAB)

### 4.1 Componente `<ConsultationTimer />`

Mover de su posición actual a un FAB (floating action button):
- `position: fixed; bottom: 24px; right: 24px;`.
- Z-index alto (50+).
- Círculo de 56-64px de diámetro con el tiempo en mono al centro.
- Click → menú con: "Pausar", "Reiniciar", "Ver detalle de la consulta".
- Color: ink en cream theme / cream en dark theme.

### 4.2 Drag opcional

Si es fácil agregar drag (con `react-draggable` o nativo), permite arrastrar el FAB a cualquier esquina. Persiste la posición en localStorage por usuario.

### 4.3 Animación al pausar/correr

- Corriendo: borde animado sutil (pulse cada 1s).
- Pausado: borde fijo.
- Tooltip al hover: "Consulta en curso · 04:53".

Commit: `feat(consulta): cronometro flotante FAB siempre visible con menu de acciones`.

## Bloque 5 — Toggle "¿Primera consulta?" con persistencia diferenciada (OPCIÓN D)

### 5.1 Cambiar el comportamiento del toggle

Hoy: al cambiar Sí → No (o viceversa), se borran campos de la sección "primera consulta" (antecedentes, alergias, medicamentos, etc.).

Nuevo: el toggle SOLO oculta/muestra campos. NUNCA borra data del estado ni de la BD.

### 5.2 Implementación

- Mover los campos exclusivos de "primera consulta" a una sección con `display: none` cuando `isFirstConsultation === false`, pero mantener el state intacto.
- Al volver a `true`, todos los valores reaparecen.
- La columna BD existente (`consultation_type` o `is_first_consultation`) sigue guardando el toggle, pero los campos individuales se guardan siempre.

### 5.3 Indicador visual

Agregar microtexto debajo del toggle: "Los campos llenados se mantienen si cambias esta opción."

### 5.4 Sub-bloque · Persistencia robusta entre tabs

Mientras refactorizas, asegúrate de que **TODOS los campos** del wizard de consulta:
- Se guardan en state local (React) inmediatamente al cambiar.
- Se persisten en BD vía debounced server action (cada 2s o al blur).
- Al cambiar de tab del wizard, NO se pierde nada.

Commit: `feat(consulta): toggle primera consulta con persistencia diferenciada (no borra data al cambiar)`.

## Bloque 6 — Botones "Ninguno" / "No aplica" en textareas clínicos

### 6.1 Componente `<TextareaWithQuickFill />`

`apps/web/components/ui/textarea-with-quick-fill.tsx`:
- Props: `quickFills: string[]` (ej. `["Ninguno", "No aplica"]`), resto igual a `<Textarea>`.
- Renderiza botones pequeños arriba a la derecha del textarea con los quickFills.
- Click → llena el textarea con ese valor + opcionalmente lo marca como "no editable" (con candado pequeño y "Editar").

### 6.2 Aplicar en

- MEDICAMENTOS ACTUALES → quickFills `["Ninguno"]`.
- CIRUGÍAS / HOSPITALIZACIONES → quickFills `["Ninguna", "No aplica"]`.
- Cualquier otro textarea clínico que típicamente esté vacío.

Commit: `feat(consulta): botones de quickfill "Ninguno"/"No aplica" en textareas clinicos`.

## Bloque 7 — Alimentación típica dividida en comidas (con hora)

### 7.1 Reemplazar el textarea único de "ALIMENTACIÓN TÍPICA"

Por una estructura repetible:
- Botón "+ Agregar comida" arriba.
- Cada comida = row con:
  - Input "Nombre" (default: "Comida N").
  - Input "Hora aprox." (HH:MM, time picker).
  - Textarea "Qué come".
  - Botón "×" para eliminar.
- Drag & drop para reordenar (opcional, si es rápido).

### 7.2 Persistencia

Columna nueva `typical_meals jsonb` en `patients` o `consultations` (según donde viva hoy "alimentación típica"). Estructura:

```json
[
  {"id": "...", "name": "Desayuno", "time": "07:30", "description": "Pan con palta y café"},
  {"id": "...", "name": "Almuerzo", "time": "13:00", "description": "Arroz con pollo y ensalada"}
]
```

### 7.3 Migración aditiva

Si la columna no existe, crear migración nueva (siguiente número correlativo) idempotente:

```sql
alter table public.patients
  add column if not exists typical_meals jsonb default '[]'::jsonb;
```

(Verifica primero dónde vive hoy "alimentación típica" — puede estar en `patients`, `consultations`, o una tabla anamnesis. Adapta la migración.)

Commit: `feat(consulta): alimentacion tipica dividida en comidas con hora + add/delete + persistencia jsonb`.

## Bloque 8 — % Grasa y Masa muscular calculados (read-only)

### 8.1 Quitar inputs manuales

% GRASA y MASA MUSCULAR (KG) hoy son inputs.

Cambiar a:
- **% GRASA**: select de método (Yuhasz · Siri · Brozek · DXA · BIA · Manual). Si elige fórmula → input read-only mostrando el resultado calculado. Si elige "Manual" → input editable.
- **MASA MUSCULAR (KG)**: calculada con Lee o similar. Read-only si hay datos suficientes; con label "Faltan datos para calcular" si no.

### 8.2 Componente `<CalculatedField />`

`apps/web/components/dashboard/anthropometry/calculated-field.tsx`:
- Props: `value`, `formula`, `dependencies` (array de qué inputs necesita), `manual` (boolean para override).
- Si hay todas las dependencies → calcula y muestra resultado + tooltip "Calculado con [fórmula]".
- Si faltan dependencies → muestra "Necesita: peso, talla, pliegues subescapular, etc."
- Si `manual === true` → input editable.

### 8.3 Reuso de fórmulas

Los archivos de fórmulas (Yuhasz, Siri, Brozek, Lee, Holway) probablemente ya existen en `packages/agents/src/anthropometry/` o `apps/web/lib/anthropometry/`. Verifica y reusa.

Commit: `feat(consulta): % grasa y masa muscular calculados con formulas (read-only, manual opcional)`.

## Bloque 9 — Bug "faltan medidas" al pasar a Hacer plan

### 9.1 Diagnosticar

Bruno reporta: lleno mediciones en la consulta, paso a "Hacer plan", sale alerta "faltan medidas".

Hipótesis:
- (a) Las mediciones se guardan en `consultations.measurements_snapshot` pero el plan builder lee de `measurements` (tabla independiente). Mismatch.
- (b) Las mediciones SÍ se guardan pero el validador del plan builder revisa el campo equivocado.
- (c) Las mediciones se guardan solo al "Finalizar consulta" pero "Hacer plan" se puede hacer antes de finalizar.

### 9.2 Fix

Una vez identificada la causa:
- Si es (a): unificar fuente de verdad. Las mediciones de la consulta DEBEN insertarse también en `measurements` (con `consultation_id` linkado), o el plan builder DEBE leer de `consultations.measurements_snapshot` si existe.
- Si es (b): corregir validador.
- Si es (c): persistir mediciones de inmediato al llenarlas (debounced), no esperar a finalizar.

### 9.3 Test manual

Después del fix, verifica el flujo:
1. Abre consulta de paciente.
2. Llena peso/talla/pliegues en tab "Antropometría".
3. Sin finalizar consulta, click "Hacer plan".
4. El plan builder debe abrirse SIN la alerta de "faltan medidas".

Commit: `fix(consulta): mediciones persisten al instante para que plan builder las vea sin finalizar consulta`.

## Bloque 10 — "Crear plan" debe ofrecer las 3 modalidades (IA · Intercambios · Manual)

### 10.1 Reproducir el bug

Hoy: en la card "PLAN VIGENTE DEL PACIENTE" o desde el wizard de consulta, click "Crear plan" → entra directo al flujo IA. Se saltea el selector.

Las 3 modalidades YA existen en el código (commits anteriores las implementaron):
- Por **IA** (Anthropic SDK genera el plan completo).
- Por **Intercambios** (armador con equivalencias).
- **Manual** (drag & drop de alimentos por comida).

### 10.2 Modal selector `<NewPlanMethodSelector />`

`apps/web/components/dashboard/plans/new-plan-method-selector.tsx`:
- Modal con 3 cards grandes (una por modalidad).
- Cada card: icono + título + descripción corta + bullet list de ventajas + botón "Elegir".
- Al elegir, navega a la ruta correspondiente (que ya existe):
  - IA → `/dashboard/patients/[id]/plans/new?method=ai`
  - Intercambios → `/dashboard/patients/[id]/plans/new?method=exchanges`
  - Manual → `/dashboard/patients/[id]/plans/new?method=manual`

### 10.3 Aplicar en TODOS los puntos de entrada de "Crear plan"

Buscar:
```bash
grep -rn "Crear plan\|Diseñar plan\|Nuevo plan\|crear-plan\|nuevo-plan\|new-plan" apps/web --include="*.tsx"
```

Reemplazar **CADA** botón por uno que abre el modal selector. No dejar ninguno suelto.

Puntos típicos identificados por Bruno:
- Card "Plan vigente del paciente" en ficha del paciente → "Crear plan".
- Botón "Diseñar plan" en wizard de consulta paso 3.
- Lista global de planes en `/dashboard/plans` → "Nuevo plan".
- Lista de planes del paciente (`/dashboard/patients/[id]/plans`) → "Nuevo plan" (✅ Bruno reportó este específicamente, está saltando directo a IA).
- Botón "Crear plan" en estado vacío "El paciente aún no tiene un plan activo".
- Cualquier "+ Nuevo plan" en quick actions o command palette (⌘K).
- Botón "Crear plan" en card de paciente desde dashboard home.

**Regla**: NINGÚN botón debe ir directo a `?method=ai` o a un flujo IA hardcoded. SIEMPRE abre primero el selector de 3 modalidades.

Para verificar, después del fix:
```bash
grep -rn "method=ai\|method=ia\|generateWithAI\|new-plan/ai" apps/web --include="*.tsx" | grep -v "method-selector"
```

Solo deberían quedar referencias dentro del componente del selector o de la página de generación IA, NUNCA en botones de entrada.

### 10.4 BUG ADICIONAL · ruteo roto

Bruno reporta (después del primer intento): el selector SÍ aparece, PERO al elegir cualquier modalidad termina en intercambios. Antes iba todo a IA, ahora va todo a intercambios. El selector NO está conectado correctamente a las 3 rutas.

#### Diagnóstico

Las 3 rutas deben existir y ser distintas:

```bash
# Verificar que existen las 3 rutas / componentes
ls -la apps/web/app/\(dashboard\)/dashboard/patients/\[id\]/plans/new/
# Esperado: page.tsx con tabs O subcarpetas ai/, exchanges/, manual/

grep -rn "method=ai\|method=exchanges\|method=manual" apps/web/app --include="*.tsx"
```

Si las 3 rutas existen pero el selector va siempre a intercambios:
- Revisar el `onClick` del modal selector — probablemente hardcodea `method=exchanges` en las 3 cards.

Si solo existe la ruta de intercambios (las otras 2 quedaron a medias):
- IA: crear `/dashboard/patients/[id]/plans/new?method=ai` que invoca el agente plan-generator de `packages/agents/src/plan-generator.ts` (ya implementado) y renderiza la respuesta editable.
- Manual: crear `/dashboard/patients/[id]/plans/new?method=manual` con drag & drop de alimentos por comida (sin estructura de intercambios, alimento libre con cantidad en gramos).

#### Fix en el modal selector

```tsx
const handleSelectMethod = (method: 'ai' | 'exchanges' | 'manual') => {
  setOpen(false);
  router.push(`/dashboard/patients/${patientId}/plans/new?method=${method}`);
};

// En cada card del modal:
<Card onClick={() => handleSelectMethod('ai')}>...</Card>          // NO 'exchanges'
<Card onClick={() => handleSelectMethod('exchanges')}>...</Card>
<Card onClick={() => handleSelectMethod('manual')}>...</Card>
```

#### Fix en la página del plan builder

`apps/web/app/(dashboard)/dashboard/patients/[id]/plans/new/page.tsx`:

```tsx
export default function NewPlanPage({ searchParams }: { searchParams: { method?: string } }) {
  const method = searchParams.method ?? 'exchanges';  // default si no viene query

  if (method === 'ai') return <AIGenerator patientId={patientId} />;
  if (method === 'manual') return <ManualBuilder patientId={patientId} />;
  return <ExchangesBuilder patientId={patientId} />;  // default
}
```

### 10.5 Recordar la última elección (opcional)

En localStorage por nutri, guardar el último método elegido y pre-resaltarlo en el modal la próxima vez (no auto-elegir, solo highlight visual).

Commit: `fix(plans): "Crear plan" abre selector con 3 modalidades funcionales (IA/Intercambios/Manual) - corregir ruteo roto que mandaba todo a intercambios`.

## Bloque 11 — Notas de consulta · chips de hashtag en nueva línea + Enter = bullet

### 11.1 Comportamiento actual (bug)

Hoy: en el textarea "NOTAS DE ESTA CONSULTA", al hacer click en chip `#importante`, `#seguir` o `#siguiente-consulta`, el hashtag se concatena inline con el texto anterior (ej. "creo que si salio todo bien #importante #importante"). Queda mezclado, ilegible.

### 11.2 Comportamiento esperado

**Inserción de hashtag**:
- Si el cursor está al final de una línea con texto → inserta `\n#importante ` (salto de línea ANTES del hashtag).
- Si el cursor está al inicio de una línea vacía → inserta `#importante ` (sin salto extra).
- Cursor queda DESPUÉS del hashtag y un espacio, listo para escribir.

**Enter automático tipo lista**:
- Al pulsar Enter en una línea que NO empieza con `-`, se inserta `\n- ` (nueva línea con bullet).
- Al pulsar Enter en una línea que SÍ empieza con `- ` y tiene contenido → siguiente línea también empieza con `- `.
- Al pulsar Enter en una línea con solo `- ` y vacía → quita el bullet y rompe la lista (comportamiento estándar de markdown editors).
- Al pulsar Enter después de un `#hashtag` → siguiente línea con `- `.

### 11.3 Componente `<NotesEditor />`

`apps/web/components/dashboard/consulta/notes-editor.tsx` (Client Component):
- Reemplaza el `<textarea>` actual de las notas de consulta.
- Maneja `onKeyDown` para Enter (lógica de bullet).
- Expone método `insertHashtag(tag: string)` para que los chips lo llamen.
- Mantiene cursor position correctamente después de cada inserción (usa `selectionStart` / `selectionEnd`).
- Conserva los atajos existentes: `⌘/` enfocar, `⌘⇧T` insertar marca de tiempo.

### 11.4 Persistencia

El contenido se guarda como text plano (con `\n` y guiones literales). No requiere migración. El renderizado en lecturas posteriores puede aplicar un parser simple que resalte hashtags en color accent.

### 11.5 Highlight de hashtags al renderizar (opcional pero deseado)

En vista de "Anteriores" y "Cuestion." (las otras tabs), renderiza el texto con un parser que:
- Detecta `#palabra` y los muestra con `color: var(--accent); font-weight: 600;`.
- Detecta líneas que empiezan con `- ` y las renderiza como `<li>` dentro de `<ul>` para visual de bullets.

Commit: `feat(consulta): notas con hashtags en nueva linea + Enter = bullet automatico + highlight de hashtags en lectura`.

## Bloque 12 — Antropometría adaptada según tipo de consulta (Virtual vs Presencial)

### 12.1 Lógica

Si `consultation.type === 'virtual'`, el formulario de antropometría debe mostrar SOLO medidas que el paciente puede tomarse en casa con cinta métrica + balanza.

**Permitidas en VIRTUAL** (paciente puede auto-medirse):
- Peso (kg) — balanza casera.
- Talla (cm) — autoreportada o medida en casa con cinta y pared.
- Circunferencia de cintura (cm) — cinta métrica, al ombligo.
- Circunferencia de cadera (cm) — cinta métrica, parte más prominente.
- Circunferencia de brazo relajado (cm) — opcional.
- Circunferencia de cuello (cm) — opcional.
- IMC, ICC, ICT — calculados a partir de las anteriores.

**Ocultas en VIRTUAL** (requieren equipo profesional o presencia física):
- Pliegues cutáneos (tríceps, subescapular, supraespinal, abdominal, muslo, pantorrilla, bíceps, axilar, etc.) → necesitan plicómetro + medirlo otra persona.
- Diámetros óseos (biestiloideo, biepicondíleo de fémur/húmero) → necesitan paquímetro.
- Bioimpedancia (BIA) → necesita equipo.
- Suma de pliegues / somatotipo Heath-Carter completo / Holway Σ6.

### 12.2 Implementación

En el componente del formulario de antropometría (probablemente `apps/web/components/dashboard/consulta/anthropometry-form.tsx`):

```tsx
const isVirtual = consultation.type === 'virtual';

// Sección "Medidas básicas" → siempre visible
// Sección "Pliegues cutáneos" → solo si !isVirtual
// Sección "Diámetros óseos" → solo si !isVirtual
// Sección "Bioimpedancia" → solo si !isVirtual
```

### 12.3 Banner explicativo en virtual

Arriba del formulario, banner sutil verde botánico:

> 💡 **Consulta virtual** · solo se muestran medidas que el paciente puede tomarse en casa con cinta y balanza. Para antropometría completa, agenda una consulta presencial.

Con link "Cambiar a presencial" que abre el modal de tipo de consulta.

### 12.4 Cálculos derivados disponibles

Aunque haya menos inputs, sí calcular y mostrar:
- IMC (kg/m²) — con peso y talla.
- ICC (cintura/cadera) — con ambas circunferencias.
- ICT (cintura/talla).
- Estimación de % grasa por método de **Deurenberg** (sólo con IMC + edad + sexo): apropiado cuando no hay pliegues.
- Estimación por **CUN-BAE** (Clínica Universidad de Navarra-Body Adiposity Estimator) — también solo con IMC + edad + sexo.

### 12.5 Override

Permitir override con botón "Mostrar todas las medidas (avanzado)" arriba a la derecha, por si el nutri sabe que el paciente tiene plicómetro casero o algún caso edge. Click → muestra TODO. Persistir la elección por consulta (no global).

Commit: `feat(consulta): antropometria adaptada a tipo virtual (solo cinta+balanza) + banner explicativo + override avanzado`.

## Bloque 13 — BUG CRÍTICO · Persistencia end-to-end de anamnesis a ficha clínica

### 13.1 Síntoma

Bruno llena TODA la anamnesis en el wizard de consulta (enfermedades, alergias, medicamentos, antecedentes familiares, hábitos, alcohol, tabaco, objetivos, plazo, etc.) y al ir a la ficha clínica del paciente, TODOS los campos aparecen vacíos ("—"):
- DATOS PERSONALES: edad —, género —, objetivo —, peso objetivo —, fuente —.
- SALUD: alergias —, condiciones médicas —, medicamentos —.
- PREFERENCIAS ALIMENTARIAS: le gustan —, no le gustan —.
- NOTAS: "Sin notas".

### 13.2 Hipótesis (verificar en orden)

**(a) La anamnesis se guarda en `consultations.anamnesis_snapshot` (jsonb) pero la ficha clínica lee de columnas individuales de `patients`**. Mismatch — el snapshot nunca se propaga a la ficha.

**(b) La server action de guardar anamnesis guarda solo en el local state, no llama a la mutación de BD**.

**(c) El "Guardar y continuar" del wizard solo persiste cuando llegas al final, no en cada paso**.

**(d) Se guarda pero en una tabla aparte (`anamnesis_history`) que la ficha clínica no consulta**.

### 13.3 Diagnóstico

```bash
# 1. Buscar dónde se guarda la anamnesis
grep -rn "anamnesis\|saveAnamnesis\|updateAnamnesis" apps/web --include="*.ts" --include="*.tsx"

# 2. Buscar de dónde lee la ficha clínica del paciente
grep -rn "DATOS PERSONALES\|SALUD\|PREFERENCIAS ALIMENTARIAS" apps/web --include="*.tsx"

# 3. Confirmar las columnas reales en la tabla patients
cat supabase/migrations/0001_*.sql | grep -A 50 "create table.*patients"
```

### 13.4 Fix · Single source of truth

La anamnesis del wizard debe escribir a las **columnas canónicas** de `patients` (no a un snapshot aislado). Si hay snapshot por consulta para historial, escribir EN AMBOS lados:

```typescript
// server action al "Guardar y continuar" en cada paso
await supabase
  .from('patients')
  .update({
    medical_conditions: data.enfermedades,           // chip array
    allergies: data.alergias,                        // chip array
    current_medications: data.medicamentos,
    family_history: data.antecedentes_familiares,
    food_likes: data.preferencias_alimentarias.likes,
    food_dislikes: data.preferencias_alimentarias.dislikes,
    objective: data.objetivo,
    target_weight_kg: data.peso_objetivo,
    objective_timeframe: data.plazo_esperado,
    activity_level: data.ejercicio,
    sleep_quality: data.sueno_calidad,
    sleep_hours: data.horas_sueno,
    stress_level: data.estres,
    alcohol_frequency: data.alcohol,
    tobacco_frequency: data.tabaco,
    previous_nutritional_treatments: data.tratamientos_previos,
    typical_meals: data.alimentacion_tipica,  // jsonb del Bloque 7
    updated_at: new Date().toISOString(),
  })
  .eq('id', patientId);

// Y SI hay snapshot por consulta, también:
await supabase
  .from('consultations')
  .update({ anamnesis_snapshot: data })
  .eq('id', consultationId);
```

### 13.5 Migración aditiva si faltan columnas

Si alguna de las columnas listadas NO existe en `patients`, crear migración nueva (siguiente número correlativo) idempotente con `add column if not exists`. NO romper datos existentes.

### 13.6 Persistencia incremental (autosave)

Cada cambio en el form debe disparar autosave (debounced 2s o al blur del campo):
- Hook `useAutosave(patientId, formData)` que llama la server action.
- Indicador visual en topbar: "Guardado hace X seg" o "Guardando…".
- Si pierdes conexión: indicador "Cambios sin guardar" + cola local que reintenta.

### 13.7 Tabs/pantallas afectadas por este bug (verificar TODAS después del fix)

Las siguientes pantallas leen de las columnas canónicas de `patients` y hoy muestran "—":

**Tab Resumen del paciente** (`/dashboard/patients/[id]` default):
- Card OBJETIVO + MOTIVACIÓN.
- Card FICHA CLÍNICA · RESUMEN → CONDICIONES DE SALUD, ALIMENTOS PREFERIDOS, EVITA / ALERGIAS.

**Tab Ficha clínica** (`/dashboard/patients/[id]/clinical` o equivalente):
- Card DATOS PERSONALES: edad, género, objetivo, peso objetivo, fuente.
- Card SALUD: alergias, condiciones médicas, medicamentos.
- Card PREFERENCIAS ALIMENTARIAS: le gustan, no le gustan.
- Card NOTAS: timeline (Bloque 15).

**Tab Notas** (Bloque 15).

**Plan builder** (`/dashboard/patients/[id]/plans/new`):
- Pre-llena con condiciones médicas, alergias, preferencias.
- Hoy dice "faltan medidas" (Bloque 9).

### 13.8 Test E2E manual

Después del fix, verifica EN ESTE ORDEN:
1. Abre consulta de paciente nuevo.
2. Llena paso 1 (anamnesis) entero: enfermedades, alergias, antecedentes, gustos, intolerancias, medicamentos, hábitos, objetivo, motivación, plazo, etc.
3. NO presiones "Guardar y continuar". Espera 3 segundos. Recarga la página.
4. La info debe seguir ahí (gracias al autosave).
5. Anda a **tab Resumen** del paciente. Todas las cards deben mostrar los datos, NO "—".
6. Anda a **tab Ficha clínica**. Debe mostrar TODO lo llenado, NO "—".
7. Anda a **tab Notas**. Debe mostrar lo escrito en NOTAS DE ESTA CONSULTA (Bloque 15).
8. Anda a **Mediciones**. Llena peso/talla. Vuelve atrás. La data sigue (Bloque 14).
9. Click "Hacer plan". El plan builder pre-rellena alergias/condiciones y NO dice "faltan medidas" (Bloque 9).

Commit: `fix(persistencia): anamnesis end-to-end · escribe a columnas canonicas de patients + autosave + sin perdida de data entre tabs`.

## Bloque 14 — Mediciones · cálculos automáticos + historial completo

### 14.1 Bug A · Marcadores corporales no se calculan auto

Cuando lleno peso + talla + pliegues + perímetros + diámetros, NO aparecen:
- % grasa calculado (Yuhasz / Siri / Brozek / Faulkner).
- Masa muscular calculada (Lee).
- Masa ósea (Rocha).
- Masa residual.
- Suma de pliegues (Σ6 Holway, Σ8 Faulkner).
- IMC, ICC, ICT.
- Somatotipo Heath-Carter (si hay todos los datos requeridos).

### 14.2 Fix

Componente `<AnthropometryCalculator />` Client Component que escucha cambios en los inputs y recalcula en tiempo real:

```tsx
const fatPercent = useMemo(() => {
  if (!weightKg || !heightCm || !triceps || !subscapular || !suprailiac || !abdominal) return null;
  return calculateFatYuhasz({ triceps, subscapular, suprailiac, abdominal, sex });
}, [weightKg, heightCm, triceps, subscapular, suprailiac, abdominal, sex]);
```

Reusa las fórmulas que YA están en `packages/agents/src/anthropometry/` o `apps/web/lib/anthropometry/` (las creaste antes — si no existen, crearlas con `nutrition-domain-helper`).

Cada resultado se renderiza en una card de "RESULTADOS CALCULADOS" debajo de los inputs, con:
- Valor + unidad.
- Tooltip "Calculado con fórmula X".
- Color según rango de referencia (verde/amarillo/rojo).

### 14.3 Bug B · Historial de mediciones no muestra detalles avanzados

Hoy: en lista de mediciones del paciente solo muestra peso/% grasa/masa muscular. Los perímetros, pliegues, diámetros, índices NO se ven.

### 14.4 Fix

Vista de medición individual `/dashboard/patients/[id]/measurements/[measurementId]`:
- Card "Básicos": peso, talla, IMC.
- Card "Composición corporal": % grasa (+ método), masa muscular, masa ósea, masa residual.
- Card "Perímetros": grid 4-col con todos los perímetros guardados.
- Card "Pliegues cutáneos": grid con todos los pliegues + suma de pliegues.
- Card "Diámetros óseos": si hay.
- Card "Índices clínicos": ICC, ICT, IMC, somatotipo.

Lista de mediciones del paciente: cada row clickeable abre la vista de medición individual. Agregar columna "Detalles" con número de campos llenados (ej. "16 medidas") para que el nutri sepa cuáles son completas.

### 14.5 Comparativa entre mediciones

Vista "Comparar" con selector de 2 fechas que muestra delta entre ambas:
- Peso: -3.0 kg (verde).
- % grasa: -2.1% (verde).
- Cintura: -4 cm (verde).
- Etc.

### 14.6 Persistencia

Verificar que la tabla `measurements` tenga TODAS las columnas necesarias. Si falta alguna (ej. los pliegues individuales como columnas separadas, o todos como jsonb), crear migración aditiva:

```sql
-- Si los pliegues NO existen como columnas:
alter table public.measurements
  add column if not exists skinfolds jsonb default '{}'::jsonb,
  add column if not exists perimeters jsonb default '{}'::jsonb,
  add column if not exists bone_diameters jsonb default '{}'::jsonb,
  add column if not exists calculated_indices jsonb default '{}'::jsonb;
```

Verifica primero el schema actual de `measurements` antes de crear migración.

Commit: `feat(mediciones): calculos automaticos de marcadores corporales en tiempo real + historial completo con todos los detalles + comparativa entre fechas`.

## Bloque 15 — Notas · timeline unificado entre consultas y ficha del paciente

### 15.1 Síntoma

Las notas que el nutri toma DENTRO de una consulta (en el panel derecho "NOTAS DE ESTA CONSULTA") NO aparecen después en la tab "Notas" de la ficha del paciente. Solo aparecen mientras la consulta está activa. La tab "Notas" muestra un formulario en blanco para "Nota interna" nueva, sin historial.

### 15.2 Diagnóstico

Hipótesis (verificar en orden):

**(a)** Las notas de consulta se guardan en `consultations.notes` (text/jsonb) y la tab "Notas" de la ficha lee de `patient_notes` (tabla separada). No hay unión.

**(b)** Las notas de consulta se guardan al "Finalizar consulta", pero el nutri pierde lo que escribió si no finaliza o si solo "Guardar y pausar".

**(c)** Las notas de consulta SÍ están en BD pero la query de la tab "Notas" filtra solo `patient_notes` y no incluye `consultations.notes`.

```bash
grep -rn "NOTAS DE ESTA CONSULTA\|consultation_notes\|patient_notes\|NOTA INTERNA" apps/web --include="*.tsx" --include="*.ts"
```

### 15.3 Fix · Timeline unificado de notas

La tab "Notas" del paciente debe mostrar un **timeline cronológico inverso** que incluya:
- Notas internas standalone (de `patient_notes` o equivalente).
- Notas de cada consulta pasada (de `consultations.notes` o equivalente), con header "Consulta del DD/MM/AAAA" + link a la consulta.
- Notas extraídas de mensajes WhatsApp marcados como nota (si aplica).

### 15.4 Componente `<NotesTimeline />`

`apps/web/components/dashboard/patient/notes-timeline.tsx`:
- Lista vertical con cards.
- Cada card: header con tipo (Nota interna / Consulta / WhatsApp) + fecha + autor + chips de hashtags detectados.
- Cuerpo: texto de la nota con highlight de hashtags + bullets renderizados.
- Filtros arriba: por tipo (toggle chips) + búsqueda por texto + filtro por hashtag.
- Botón "+ Nueva nota" arriba que abre el form existente.

### 15.5 Persistencia de notas EN VIVO (no esperar a finalizar consulta)

El componente `<NotesEditor />` del Bloque 11 debe autoguardar en `consultations.notes` cada 2 segundos (debounced) o al blur. Si la consulta no está "Finalizada", las notas igual son visibles en el timeline con badge "Consulta en curso".

### 15.6 Migración aditiva si hace falta

Si `consultations.notes` no existe como columna persistente independiente de la finalización, crear migración:

```sql
alter table public.consultations
  add column if not exists notes text,
  add column if not exists notes_updated_at timestamptz;
```

Verifica primero el schema actual antes de crear migración.

### 15.7 Test E2E manual

Después del fix:
1. Inicia consulta del paciente.
2. Escribe en NOTAS: "creo que va bien #importante".
3. Sin finalizar, "Guardar y pausar" la consulta.
4. Anda a ficha del paciente → tab Notas.
5. Debe aparecer card "Consulta en curso · hoy" con el texto y el hashtag #importante highlighted.
6. Vuelve a la consulta, agrega más. Vuelve a Notas → debe aparecer actualizado.
7. Finaliza la consulta. La card pasa a "Consulta del DD/MM/AAAA".

Commit: `feat(notas): timeline unificado en ficha del paciente (notas internas + consultas + autosave en vivo)`.

## Bloque 16 — Card "Últimas notas" en el header del perfil del paciente

### 16.1 Problema actual

En el perfil del paciente (tab Resumen por default), debajo del header con avatar + nombre + acciones rápidas (Próxima cita, Agendar mensaje, etc.) hay un **espacio vacío** que se desperdicia. Las notas tomadas en consultas pasadas son una de las cosas MÁS relevantes para retomar contexto y hoy quedan escondidas en una tab separada.

### 16.2 Card `<RecentNotesCard />`

`apps/web/components/dashboard/patient/recent-notes-card.tsx`:

Ubicación: ocupando el espacio vacío detectado, full-width o 2/3 del ancho debajo del header del paciente, antes de las cards de Objetivo/Ficha/Plan vigente.

Estructura:
- Header de la card: "ÚLTIMAS NOTAS" (label uppercase mono) + "Ver todas →" (link a la tab Notas) a la derecha.
- Cuerpo: lista vertical de las **3 notas más recientes** (mix de notas internas + notas de consultas) en orden cronológico inverso.
- Cada nota mini-row:
  - Avatar/icono pequeño + tipo (📋 Consulta del 23 jun · 📝 Nota interna · 💬 WhatsApp).
  - Snippet del texto (primeros 120 caracteres, con `…` si más).
  - Chips de hashtags detectados al final.
  - Hover: fondo cream-soft + cursor pointer (click → abre detalle).
- Si no hay notas: empty state amigable "Aún no hay notas. Las que tomes durante consultas o agregues acá aparecerán aquí." con CTA "+ Nueva nota".

### 16.3 Acciones rápidas inline

Botón "+" arriba a la derecha de la card → abre composer rápido de nota interna sin salir del Resumen. Modal pequeño con textarea + chips de hashtag + "Guardar" → refresca la card.

### 16.4 Reuso del timeline del Bloque 15

La card consume la misma data source que el `<NotesTimeline />` del bloque 15, solo limitada a 3 entries. Mismo parser de hashtags + bullets.

### 16.5 Performance

Query optimizada: índice por `patient_id, created_at desc` (ya debería existir o crear migración aditiva si no).

```sql
create index if not exists idx_consultations_notes_recent
  on public.consultations(patient_id, notes_updated_at desc)
  where notes is not null;

create index if not exists idx_patient_notes_recent
  on public.patient_notes(patient_id, created_at desc);
```

### 16.6 Test E2E manual

1. Termina una consulta donde escribiste notas.
2. Anda a perfil del paciente (tab Resumen).
3. La card "ÚLTIMAS NOTAS" debe mostrar la nota de esa consulta arriba.
4. Click "Ver todas" → abre tab Notas con timeline completo (Bloque 15).
5. Click "+" en la card → abre composer → guarda → la nota nueva aparece en la card.

Commit: `feat(perfil-paciente): card "Ultimas notas" en el espacio vacio del header con timeline rapido + composer inline`.

## Bloque 17 — Tabs del perfil · reorden por importancia + sticky al scroll

### 17.1 Reorden

Orden actual: Resumen, Ficha clínica, Chat, Planes, Mediciones, Adherencia, Reportes, Indicaciones, Notas.

**Nuevo orden** (de más usado a menos usado para retomar contexto del paciente):

1. **Resumen** — vista de aterrizaje (header + cards + card "Últimas notas" del Bloque 16).
2. **Ficha clínica** — datos clínicos completos.
3. **Mediciones** — historial antropométrico (Bloque 14).
4. **Reportes** — reportes semanales del paciente.
5. **Adherencia** — calendario de cumplimiento del plan.
6. **Planes** — planes vigentes + históricos.
7. **Indicaciones** — recomendaciones operativas (suplementos, horarios, ejercicios).
8. **Chat** — conversaciones del paciente.
9. **Notas** — timeline completo de notas (Bloque 15).

### 17.2 Tabs sticky al scroll

Hoy: al scrollear el contenido del perfil, la tab bar se pierde y hay que subir al top para cambiar de tab.

Fix: la barra de tabs debe ser `position: sticky; top: 0; z-index: 30;` con backdrop blur sutil o fondo cream sólido para que sea legible al pasar contenido por debajo.

### 17.3 Implementación

Componente probable: `apps/web/components/dashboard/patient/patient-tabs.tsx` o equivalente.

- Reordenar el array de tabs.
- Wrappear la tab bar en `<div className="sticky top-0 z-30 bg-bg/95 backdrop-blur border-b border-border">`.
- Verificar que el header del paciente (avatar + nombre + acciones rápidas) NO sea sticky también — solo las tabs.
- Si el header del paciente debe quedar visible siempre, hacer un patrón "collapsing header" (se reduce a una barra delgada con avatar pequeño + nombre + tabs al scrollear).

### 17.4 Test E2E manual

1. Abre perfil de paciente.
2. Scrollea hacia abajo (mucho contenido).
3. Las tabs siguen visibles arriba.
4. Click en otra tab desde el medio del scroll → cambia sin necesidad de subir.

Commit: `feat(perfil-paciente): tabs reordenadas por importancia + sticky al scroll`.

## Bloque 18 — Limpiar botón duplicado de "Enviar por WhatsApp"

### 18.1 Problema

En el perfil del paciente (probablemente en el header de acciones rápidas o en el card de plan vigente) hay dos botones de WhatsApp duplicados que hacen lo mismo (o uno está sin label claro). Bruno reporta que se siente "por gusto".

### 18.2 Diagnóstico

```bash
grep -rn "Enviar por WhatsApp\|whatsapp\|wa.me" apps/web/components/dashboard/patient --include="*.tsx"
grep -rn "Enviar por WhatsApp\|whatsapp\|wa.me" apps/web/app/(dashboard)/dashboard/patients --include="*.tsx"
```

Identificar los 2 botones, screenshot mental del header, y decidir cuál se queda.

### 18.3 Fix

Regla de UI: **un solo botón de WhatsApp por contexto**.

- Si hay un botón "Acciones rápidas" en el header del paciente, ahí va el botón "WhatsApp" único.
- Si hay otro botón en otra card (ej. en "Plan vigente · enviar plan por WhatsApp") es contextual diferente y se mantiene, pero asegurar que el label sea claro y específico (no "WhatsApp" genérico).

Ejemplos de labels específicos:
- En header: "Mensaje" (icono WhatsApp) → abre composer rápido.
- En card de plan vigente: "Enviar plan" (icono PDF + WhatsApp).
- En card de cita próxima: "Recordar cita" (icono campana + WhatsApp).

### 18.4 Audit completo

Después de quitar el duplicado, verificar que en TODO el perfil del paciente cada botón de WhatsApp tenga:
- Label específico de acción (no solo "WhatsApp").
- Tooltip que explique qué mensaje envía.
- Confirmación visual al enviar (toast del Bloque 3 del lote pulido).

Commit: `fix(perfil-paciente): un solo boton WhatsApp por contexto + labels especificos (mensaje/enviar plan/recordar cita)`.

## Bloque 19 — Plan builder por intercambios · selector contextual + unidades correctas

### 19.A Selector "Cualquiera del grupo" con sugerencias por tiempo de comida

#### Problema

Hoy en el plan builder por intercambios, en cada row el dropdown dice "— Cualquiera del grupo" como única opción default. Es demasiado genérico — el nutri necesita que esté pre-cargado con alimentos típicos del grupo Y del tiempo de comida (no se desayuna arroz típicamente, no se almuerza avena típicamente).

#### Fix

Componente `<ExchangeFoodSelector />` `apps/web/components/dashboard/plans/exchange-food-selector.tsx`:

- Cuando el nutri elige un grupo (Almidones / Proteína magra / Frutas / etc.) Y el tiempo de comida está definido (Desayuno / Almuerzo / Cena / Snack), el dropdown se pre-rellena con sugerencias contextuales:

| Grupo | Desayuno | Almuerzo / Cena | Snack |
|---|---|---|---|
| Almidones | Pan integral, avena, quinua, pan de molde, granola sin azúcar | Arroz blanco, arroz integral, papa, camote, yuca, fideos, quinua | Galletas integrales, tostadas, pop corn |
| Proteína magra | Huevo, claras, queso fresco, yogur griego | Pollo a la plancha, pescado blanco, atún en agua, pavo, tofu | Yogur griego, claras |
| Proteína grasa | Queso, salchicha de pavo | Carne molida, salmón, alitas, costilla | Frutos secos |
| Frutas | Plátano, manzana, papaya, fresa, mango | Piña, mandarina, naranja, melón | Manzana, plátano, frutos rojos |
| Verduras | — | Lechuga, espinaca, tomate, brócoli, zanahoria, betarraga | Apio, zanahoria baby |
| Grasas | Palta, aceite de oliva, frutos secos | Aceite de oliva, palta, aceitunas | Frutos secos, palta |
| Lácteos | Leche, yogur natural | Yogur natural | Leche, yogur |

(La tabla es referencial — Bruno puede ajustar en sub-card de Settings "Mi catálogo de intercambios" Bloque 7 del lote Almendra UX power).

- Las sugerencias se renderizan al tope del dropdown como "Sugeridos para este tiempo de comida" + el resto del catálogo del grupo abajo.
- Opción "— Cualquiera del grupo" sigue disponible al final como caso libre.

#### Persistencia

No requiere migración nueva — los alimentos sugeridos vienen del catálogo `foods` filtrados por `exchange_group` y un nuevo campo opcional `typical_meal_times text[]` que indica en qué comidas suele aparecer.

Migración aditiva si falta:

```sql
alter table public.foods
  add column if not exists typical_meal_times text[] default '{}';
```

Seed para los alimentos peruanos del catálogo (actualizar las migraciones de seed existentes en una NUEVA migración, no editar las viejas).

### 19.B Unidades correctas en intercambios · no "1 taza" genérico

#### Problema

Hoy el placeholder dice "Ej. 1 taza" para todos los alimentos. Eso es engañoso porque en intercambios:
- 1 intercambio de almidones ≠ "1 taza" para todos los alimentos.
- 1 taza de fresas = ~50 kcal.
- 1 taza de arroz cocido = ~200 kcal.
- Son DIFERENTES intercambios.

El sistema de intercambios funciona porque CADA alimento tiene una cantidad estándar que aporta lo mismo del macronutriente principal. Por ejemplo:
- 1 intercambio de almidón = 15 g de CHO.
- Eso son: 30 g de pan, 100 g de papa, 60 g de arroz cocido, 30 g de avena, etc.

#### Fix

Cuando el nutri elige un alimento específico del grupo (ej. "Avena"), el campo de cantidad se debe **auto-rellenar con la porción equivalente correcta** según la tabla de intercambios:

| Alimento | 1 intercambio = |
|---|---|
| Avena cruda | 30 g (≈ 1/3 taza) |
| Pan integral | 30 g (≈ 1 rebanada) |
| Arroz cocido | 60 g (≈ 1/3 taza) |
| Papa hervida | 100 g (≈ 1 unidad mediana) |
| Manzana | 130 g (≈ 1 unidad mediana) |
| Plátano | 80 g (≈ 1/2 unidad) |
| Pollo a la plancha | 30 g (≈ 1 onza) |
| Aceite de oliva | 5 g (≈ 1 cdta) |

- Si el nutri eligió "— Cualquiera del grupo": el campo queda con placeholder "1 intercambio = porción equivalente del grupo".
- Si el nutri eligió alimento específico: el campo muestra la equivalencia exacta + multiplicador editable (1, 2, 0.5, etc.).
- Tooltip al hover: "1 intercambio de avena cruda = 30 g (≈ 1/3 taza)".

#### Componente

`<ExchangeQuantityField />` que renderiza:
- Input numérico (multiplicador, ej. "2").
- Texto inline al lado: "intercambio(s) = 60 g (≈ 2/3 taza)" si hay alimento específico.
- Texto inline "intercambio(s)" sin equivalencia si es "cualquiera".

#### Tabla de equivalencias

Si la tabla `food_exchanges` o equivalente no existe, crear migración:

```sql
create table if not exists public.food_exchange_portions (
  id uuid primary key default gen_random_uuid(),
  food_id uuid not null references public.foods(id) on delete cascade,
  grams_per_exchange numeric(6,2) not null,
  household_measure text,  -- "1/3 taza", "1 rebanada"
  exchange_group text not null check (exchange_group in (
    'almidon','proteina_magra','proteina_grasa','fruta','verdura','grasa','lacteo','azucar'
  )),
  created_at timestamptz default now()
);

create index if not exists idx_food_exchange_portions_food on public.food_exchange_portions(food_id);
```

Seed las equivalencias estándar para los alimentos del catálogo peruano existente (40-60 alimentos típicos).

### 19.C Etiqueta de macros pre-calculada por intercambio

En el row, la chip "80 C15 P3 G1" debe representar lo que aporta 1 intercambio del alimento elegido (no del grupo genérico).

- Si es "— Cualquiera del grupo": muestra promedio del grupo o valor estándar del intercambio (ej. almidones = 80 kcal · 15g CHO · 3g PRO · 1g LIP).
- Si es alimento específico: muestra el valor REAL del alimento.

Recalcular en tiempo real al cambiar alimento o cantidad.

Commit: `feat(plans-intercambios): selector con sugerencias por tiempo de comida + unidades correctas por equivalencia + macros pre-calculadas`.

## Bloque 20 — Selects nativos → Select v8 (cream + verde botánico) en TODO el sistema

### 20.1 Problema

Los dropdowns `<select>` nativos del HTML usan el styling del SO/browser:
- Fondo blanco que rompe el tema cream.
- Item seleccionado con azul nativo (no el verde botánico `#1F4E3D`).
- Tipografía del sistema (no Geist).
- Border y sombras que rompen la consistencia visual v8.

Bruno reporta: "la forma en la que se deployea y como se ve es horrible".

### 20.2 Solución

Reemplazar TODOS los `<select>` nativos por componente `<Select />` de shadcn/ui (basado en Radix UI Select) con styling del sistema v8.

### 20.3 Componente `<Select />` v8

Si `apps/web/components/ui/select.tsx` no existe o no usa Radix, crear/actualizar:

```tsx
// Trigger
"flex h-10 w-full items-center justify-between rounded-md border border-border bg-bg px-3 py-2 text-sm font-body
ring-offset-bg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2
disabled:cursor-not-allowed disabled:opacity-50"

// Content (dropdown panel)
"relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border border-border bg-bg text-fg shadow-lg
data-[state=open]:animate-in data-[state=closed]:animate-out
data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"

// Item
"relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none
focus:bg-accent-glow focus:text-accent
data-[disabled]:pointer-events-none data-[disabled]:opacity-50
data-[state=checked]:bg-accent data-[state=checked]:text-bg"
```

(Adaptar tokens según `globals.css` v8: `--bg`, `--fg`, `--accent`, `--accent-glow`, `--border`, `--fg-muted`).

### 20.4 Reemplazar TODOS los `<select>` nativos

Buscar:

```bash
grep -rn "<select\|</select>" apps/web --include="*.tsx" | wc -l
```

Por cada uno, reemplazar:

```tsx
// ANTES
<select value={value} onChange={(e) => setValue(e.target.value)}>
  <option value="a">A</option>
  <option value="b">B</option>
</select>

// DESPUÉS
<Select value={value} onValueChange={setValue}>
  <SelectTrigger>
    <SelectValue placeholder="Elige una opción" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="a">A</SelectItem>
    <SelectItem value="b">B</SelectItem>
  </SelectContent>
</Select>
```

Casos típicos a revisar:
- Plan builder: grupos de alimentos, tiempos de comida, métodos de cocción.
- Calculadora: factor de actividad, objetivo, modo de macros.
- Ficha del paciente: género, fuente, objetivo.
- Antropometría: método de % grasa, calidad de sueño, intensidad de ejercicio.
- Settings: zona horaria, idioma, moneda.
- Cualquier filtro de lista.

### 20.5 Otros inputs nativos a revisar

Mientras estés en eso, audita y reemplaza también si están sin estilo v8:
- `<input type="date">` → `<DatePicker />` v8 (con Radix Popover + calendario custom).
- `<input type="time">` → `<TimePicker />` v8.
- `<input type="checkbox">` → `<Checkbox />` Radix con styling v8.
- `<input type="radio">` → `<RadioGroup />` Radix con styling v8.

(Estos son nice-to-have si te alcanza el tiempo; el `<select>` es prioridad #1).

### 20.6 Test visual

Después del fix, verifica en TODAS las pantallas que usan dropdowns:
- Color de fondo: cream `--bg`.
- Item hover: verde botánico glow `--accent-glow`.
- Item seleccionado: verde botánico sólido `--accent` con texto cream.
- Tipografía: Geist.
- Border radius consistente con el resto del sistema.

Commit: `feat(ui): reemplazar <select> nativos por Select v8 en todo el sistema (cream + verde botanico)`.

## Bloque 21 — Validación clínica del plan builder · completa con micronutrientes + objetivo del paciente

### 21.1 Problema

Hoy la sección "VALIDACIÓN CLÍNICA SUAVE" del plan builder muestra solo 4 cards (Calorías, Proteína, Grasa, Fibra) y 2 de ellas dicen "Sin objetivo de referencia previo" porque no toman los targets de la calculadora del paciente.

Además, falta evaluar nutrientes que sí deberían estar:
- Micronutrientes (calcio, hierro, vit D, B12, magnesio, zinc, potasio, sodio).
- Macros detallados (grasas saturadas, MUFA, PUFA, omega-3, colesterol, azúcares simples).
- Hidratación recomendada (mL/día).

### 21.2 Fix · Conectar con objetivo del paciente

Cuando el paciente tiene calculadora de requerimientos llenada (VCT + distribución de macros + objetivos clínicos), TODAS las cards deben mostrar:
- Valor actual del plan.
- Objetivo de referencia (del paciente, no genérico).
- % de cumplimiento.
- Banner verde si está en rango, amarillo si está cerca del límite, rojo suave si está fuera.

Si el paciente NO tiene calculadora:
- CTA inline "→ Definir objetivos del paciente en Antropometría" (link directo).
- Mientras tanto, usa rangos genéricos por edad/sexo (NRC, OMS).

### 21.3 Cards adicionales a agregar

**Sección macros detallados** (expandible, colapsada por default):
- Carbohidratos · g · % del VCT · g/kg de peso.
- Proteína · g · % del VCT · g/kg de peso.
- Grasa total · g · % del VCT.
- Grasas saturadas · g · % (objetivo: <10% del VCT).
- MUFA + PUFA · g · % (objetivo: 15-25%).
- Omega-3 EPA+DHA · g (objetivo: 0.25-0.5 g/día).
- Colesterol · mg (objetivo: <300 mg/día).
- Azúcares simples · g · % (objetivo: <10% del VCT).
- Fibra · g (objetivo: 25-38 g/día).

**Sección micronutrientes** (expandible, colapsada por default):
- Calcio · mg.
- Hierro · mg.
- Vitamina D · UI o μg.
- Vitamina B12 · μg.
- Magnesio · mg.
- Zinc · mg.
- Potasio · mg.
- Sodio · mg (objetivo: <2000 mg/día OMS).

Cada micronutriente: valor del plan + RDA según edad/sexo + % cumplimiento + chip de color (verde/amarillo/rojo).

**Sección hidratación**:
- Agua recomendada según peso y actividad (35 mL/kg base).
- Recordatorio de incluir en el plan (porque hoy NO se cuenta agua).

### 21.4 Lógica para planes por intercambios

El mensaje "No se calcula en planes por intercambios" para Fibra (y por extensión micros) es una limitación que se puede levantar:

- Si el row tiene alimento específico elegido (no "Cualquiera del grupo") → usar los valores reales del alimento del catálogo.
- Si el row es "Cualquiera del grupo" → usar valor PROMEDIO del grupo (precalculado del catálogo).

Así la validación clínica funciona incluso en planes por intercambios.

### 21.5 Componente `<ClinicalValidationPanel />`

`apps/web/components/dashboard/plans/clinical-validation.tsx`:
- Sección "VALIDACIÓN CLÍNICA SUAVE" con header explicativo (mantener "Las alertas no bloquean — solo señalan lo que conviene revisar.").
- Grid de cards principales (Calorías, Proteína, Grasa, Carbos, Fibra).
- Toggle "Mostrar análisis detallado" → expande las 3 sub-secciones (macros detallados + micronutrientes + hidratación).
- Footer con resumen: "✓ El plan calza con el objetivo del paciente." o "⚠ Revisar: proteína 15% por debajo del objetivo · sodio 30% por encima."

### 21.6 Datos del catálogo

Verifica que la tabla `foods` tenga TODAS las columnas necesarias para esto. Probable que falten:

```sql
alter table public.foods
  add column if not exists saturated_fat_g numeric(6,2),
  add column if not exists mufa_g numeric(6,2),
  add column if not exists pufa_g numeric(6,2),
  add column if not exists omega3_g numeric(6,3),
  add column if not exists cholesterol_mg numeric(6,1),
  add column if not exists simple_sugars_g numeric(6,2),
  add column if not exists calcium_mg numeric(6,1),
  add column if not exists iron_mg numeric(5,2),
  add column if not exists vitamin_d_iu numeric(6,1),
  add column if not exists vitamin_b12_ug numeric(5,2),
  add column if not exists magnesium_mg numeric(6,1),
  add column if not exists zinc_mg numeric(5,2),
  add column if not exists potassium_mg numeric(7,1),
  add column if not exists sodium_mg numeric(7,1);
```

Si los seeds de catálogo peruano no tienen estos valores → dejar `null` y mostrar "—" en el card cuando no se puede calcular (no romper la UI). Idealmente, el lote Almendra LATAM (#66) trae bases USDA con TODOS los nutrientes y resuelve esto a fondo.

### 21.7 Objetivo del paciente · persistencia

Verifica que cuando el nutri usa la calculadora de requerimientos, los targets calculados (VCT + macros + micros si aplica) se guarden en `patients` o en `plans.target_macros jsonb`:

```sql
alter table public.patients
  add column if not exists nutrition_targets jsonb default '{}'::jsonb;
-- Estructura: {vct: 1800, protein_g: 110, carbs_g: 200, fat_g: 60, saturated_max_g: 18,
--             sodium_max_mg: 2000, fiber_min_g: 30, calcium_min_mg: 1000, ...}
```

La validación del plan lee de ahí para comparar.

Commit: `feat(plans): validacion clinica completa con micros + macros detallados + objetivo del paciente conectado + fibra y micros en intercambios`.

## Bloque 22 — Vista del plan · más rica (donut macros + diferenciales) + bug PDF

### 22.1 Problema

Hoy la vista del plan se ve plana y poco diferenciada:
- 4 cards lineales con números planos (Calorías target, Proteína, Carbohidratos, Grasa).
- Cards de cada comida muestran solo "Almidones (3 porc.)" "0 g · 3 porciones" — sin alimentos específicos visibles, sin alertas, sin imagen.
- NO sale el donut/circulito de macros que se había diseñado.
- NO se está exportando el PDF correctamente (botón "Descargar PDF" probablemente roto).

### 22.2 Fix · Header con donut de macros

Reemplazar las 4 cards lineales por:
- **Card grande izquierda · Donut de macros** (P / C / G en %).
  - SVG nativo (no librería pesada).
  - Centro: VCT total en kcal.
  - Hover en cada segmento: tooltip "Proteína · 94 g · 24% del VCT · 376 kcal".
  - Colores: verde botánico (P) · cream-warm (C) · ámbar suave (G).
- **Card derecha · Resumen del paciente**: nombre del paciente, peso target, días del plan, próxima cita.
- **Card abajo · Comparación contra target**: "1,596 kcal · 100% del objetivo de 1,600 kcal · ✓ en rango".

### 22.3 Fix · Cards de cada comida más ricas

Por cada comida (Desayuno, Almuerzo, Cena, Snacks):
- Header: nombre + hora + chip kcal + chip macros (P/C/G).
- Lista de filas con alimentos específicos elegidos por el nutri (no solo "Almidones (3 porc.)"):
  - "Avena cruda · 30 g · 1/3 taza · 110 kcal" en mono.
  - "Huevo entero · 50 g · 1 unidad · 70 kcal".
  - Si es "Cualquiera del grupo": muestra "Almidón a elección · 3 porciones · 240 kcal" con icono distinto y CTA inline "Sugerir alimento".
- Mini-barra horizontal al final de cada card mostrando distribución de macros de ESA comida.
- Indicador de tiempo de cocción / dificultad si aplica.

### 22.4 Bug · Descargar PDF

Si el botón "Descargar PDF" hoy no funciona o devuelve un PDF vacío/roto:

Diagnosticar:
```bash
grep -rn "Descargar PDF\|generatePlanPDF\|@react-pdf" apps/web --include="*.tsx" --include="*.ts"
```

Causas comunes:
- (a) El endpoint `/api/plans/[planId]/pdf` no recibe los datos del plan correctamente.
- (b) `@react-pdf/renderer` está cargando fuentes desde jsDelivr con 404 (bug histórico documentado).
- (c) El componente `<PlanPDF />` no renderiza secciones que sí están en pantalla.

Fix:
- Usar `serverExternalPackages: ["@react-pdf/renderer"]` en `next.config.ts` (revisar).
- Para fuentes, usar `Font.register` con paths del FS local (`public/fonts/...`) NO jsDelivr.
- El PDF debe replicar la vista on-screen: header con donut (rasterizado), cards de comidas con alimentos específicos, footer con marca del nutri.

### 22.5 Bug · Enviar por WhatsApp

Verificar también que "Enviar por WhatsApp" funcione (probablemente comparte ese mismo flujo de PDF + abre wa.me con texto preformateado + link al PDF).

Commit: `feat(plans): vista enriquecida con donut macros + cards de comidas con alimentos especificos + fix PDF generation + fix WhatsApp share`.

## Bloque 23 — Vigencia editable del plan (rango de fechas)

### 23.1 Problema

El plan dice "Plan por intercambios — 23 jun. 2026" pero solo es la fecha de creación. NO se puede definir:
- Fecha de inicio (cuándo el paciente lo empieza).
- Fecha de fin (cuándo termina y se evalúa).
- Si es plan vigente "indefinido" o tiene un timeframe específico.

### 23.2 Fix · UI

En el header del plan, junto al título, agregar inputs editables:
- "Desde" → date picker v8.
- "Hasta" → date picker v8 (o checkbox "Sin fecha de fin" para indefinido).
- Auto-cálculo: "Plan de 28 días" debajo del rango.

Al crear plan nuevo, el rango default:
- Desde: hoy.
- Hasta: hoy + 30 días (configurable en Settings del nutri).

### 23.3 Migración aditiva

Si la tabla `plans` no tiene estos campos:

```sql
alter table public.plans
  add column if not exists starts_on date,
  add column if not exists ends_on date,
  add column if not exists is_open_ended boolean default false;

create index if not exists idx_plans_patient_dates
  on public.plans(patient_id, starts_on desc, ends_on desc);
```

Backfill: `update plans set starts_on = created_at::date where starts_on is null;`.

### 23.4 Plan vigente vs histórico

Lógica para determinar "plan vigente":
- Si `is_open_ended = true` Y no hay plan más reciente → vigente.
- Si `starts_on <= today <= ends_on` → vigente.
- Sino → histórico.

Cards del perfil del paciente deben usar esta lógica para "PLAN VIGENTE DEL PACIENTE".

### 23.5 Banner si el plan expiró

En la vista del plan, si `ends_on < today`:
- Banner amarillo arriba: "Este plan expiró el DD/MM. El paciente puede no estar siguiéndolo."
- CTA: "Crear plan nuevo" + "Extender vigencia".

### 23.6 Recordatorio automático

Si `ends_on` se acerca (3 días antes), generar alerta en el dashboard del nutri:
- "Plan de [paciente] termina en 3 días — agenda próxima cita."

(Esto opcional, solo si la infra de alertas ya existe; si no, dejar nota para otro lote).

Commit: `feat(plans): vigencia editable con desde/hasta + open-ended + banner expiracion + alerta proxima a vencer`.

## Bloque 24 — RESUCITAR Plan Deportistas (infra existe en migrations 0024+0025, falta UI completa)

### 24.1 Contexto

Las migraciones 0024 y 0025 implementaron TODA la infraestructura de planes deportistas:
- Tabla `athlete_profiles` (sport, level, phase, weight_class, competition_date, medical supervision flags).
- Columnas en `meal_plans`: `mode='basic'|'athlete'`, `athlete_profile_id`, `requires_medical_supervision`, disclaimer clínico.
- 10 sub-protocolos como jsonb: hydration, sodium, water_cut, carb_cycling, protein_detail, supplements, micronutrients_target, training_timing, recovery_indicators, body_composition_targets.
- Tipos en `apps/web/lib/plans/athlete-types.ts` (verificar que exista — si no, crearlo basado en los comentarios de la migración 0025).

**La UI nunca se cableó**. Es trabajo a medias que vale mucho cerrar — Almendra no tiene esto.

### 24.2 Plan de UI

#### 24.2.A Selector del plan builder · agregar modo deportista

El selector de 3 modalidades del Bloque #10 debe ser de **4 modalidades**:
1. Por IA.
2. Por intercambios.
3. Manual.
4. **Deportista** (nuevo) — con badge "AVANZADO" y descripción "Para atletas con protocolos clínicos: hidratación, ciclado de carbos, suplementos, water cut, timing pre/intra/post-workout".

Al elegir modo deportista, primero pide o crea el `athlete_profile` del paciente, luego abre el editor en modo athlete.

#### 24.2.B Form de perfil deportivo

`apps/web/components/dashboard/athlete/athlete-profile-form.tsx`:

- Deporte (select): fútbol · crossfit · levantamiento olímpico · fisicoculturismo · MMA · running · natación · triatlón · ciclismo · rugby · tenis · otro.
- Nivel: recreacional · amateur · semi-pro · pro.
- Fase: off-season · pre-season · competición · recuperación · peak week.
- Años entrenando.
- Próxima fecha de competencia.
- Categoría de peso (kg) si aplica.
- Peso target (kg).
- Toggle "Supervisión médica activa".
- Toggle "Coach con certificación auto-declarada".
- Notas.

Persiste en `athlete_profiles` con `professional_id = auth.uid()`.

#### 24.2.C Editor del plan en modo deportista

`apps/web/components/dashboard/plans/athlete-plan-editor.tsx`:

Layout 2 columnas:
- **Izquierda**: el plan builder normal (intercambios o manual, según sub-modo) — con macros adaptados a las recomendaciones deportistas.
- **Derecha**: panel de sub-protocolos colapsable.

Sub-protocolos (10 sub-tabs colapsables):

1. **Hidratación**: baseline mL/kg, pre/intra/post workout, sodio/potasio por litro, color de orina target.
2. **Sodio**: baseline mg/día, loading days pre-comp, depleting days pre-cut.
3. **Water cut** ⚠️ con disclaimer ISSN 2025 obligatorio + checkbox "Tengo supervisión médica" + nombre del médico. Si no se acepta → bloqueado.
4. **Ciclado de carbos**: high/medium/low days, distribución por velocidad (rápidos/medios/lentos).
5. **Proteína detallada**: g/kg, distribución por comida, pre-sleep, fuente (animal/vegetal), leucina target.
6. **Suplementos**: array con [active, dosis, timing, evidencia (A/B/C), notas].
7. **Micronutrientes target**: Fe, Vit D, B12, Ca, Mg, Zn, Vit C, A, folato, yodo, selenio.
8. **Timing de entrenamiento**: pre 2-3h, pre 30-60min, intra (CHO g/h + electrolitos), post 0-30min (CHO g/kg + proteína), post 1-2h.
9. **Indicadores de recuperación**: RPE tracking, horas de sueño target, HRV tracking, wellness questionnaire, día de check-in semanal.
10. **Composición corporal target**: % grasa, masa magra, cintura, notas específicas del deporte.

Cada sub-protocolo es un formulario que escribe al jsonb correspondiente de `meal_plans`. Mostrar precargados los defaults sensatos según deporte/nivel/fase.

#### 24.2.D Defaults inteligentes por deporte

`apps/web/lib/plans/athlete-defaults.ts`:

```typescript
export function getAthleteDefaults(sport: string, level: string, phase: string) {
  // ej. fisicoculturismo + pro + peak week:
  // - hydration: 40 mL/kg, water cut autorizado
  // - protein: 2.2 g/kg, leucina 2.5 g/comida
  // - carb cycling: high/low days
  // - suplementos: creatina, BCAA, beta-alanina
  // ...
}
```

Pre-llena los sub-protocolos al crear plan. El nutri ajusta lo que necesita.

#### 24.2.E Vista del plan en modo deportista

La vista del plan (Bloque #22) debe tener tab "Protocolo deportivo" si `mode === 'athlete'` que renderiza:
- Card hidratación con timeline visual.
- Card suplementos con tabla de timing.
- Card timing pre/intra/post entrenamiento.
- Card alertas clínicas si hay protocolos riesgosos (water cut, etc.).

#### 24.2.F Disclaimer clínico

Modal obligatorio al guardar un plan que tenga `water_cut` o protocolos con `requires_medical_supervision = true`:

```
⚠ Este plan incluye protocolos de alto riesgo (water cut, depleción de sodio).
Estos requieren supervisión médica activa según ISSN Position Stand 2025.

Confirmo que:
[ ] El paciente cuenta con supervisión médica activa.
[ ] He explicado los riesgos al paciente.
[ ] Asumo responsabilidad clínica.

Nombre del nutri (firma): [_____________]
[Cancelar] [Acepto y guardar]
```

Al aceptar: persiste `clinical_disclaimer_accepted_at = now()` y `clinical_disclaimer_accepted_by_name = nombre del nutri`.

#### 24.2.G Generador IA adaptado

Extender `packages/agents/src/plan-generator.ts` con un modo deportista que recibe el `athlete_profile` y genera plan con sub-protocolos pre-llenados. Si no se llega en este lote, dejar nota explícita en el código TODO para que IA en modo deportista no esté disponible (solo intercambios + manual + IA básica).

### 24.3 Migraciones

NO crear migraciones nuevas — las 0024 y 0025 ya cubren todo. Si descubres que falta algo, agregarlo como migración aditiva con el siguiente número correlativo.

### 24.4 Test E2E manual

1. Abre paciente que es deportista.
2. Crea perfil deportivo (deporte: crossfit, nivel: amateur, fase: pre-season).
3. Click "Crear plan" → selector → "Deportista".
4. Editor se abre con sub-protocolos del lado derecho, pre-llenados con defaults para crossfit/amateur/pre-season.
5. Activa "Water cut" → aparece disclaimer ISSN, no permite guardar sin firmar.
6. Guarda plan → aparece en lista de planes con badge "DEPORTISTA".
7. Vista del plan muestra tab "Protocolo deportivo" con secciones.

Commit: `feat(plans-athlete): UI completa de planes deportistas conectada a infra 0024+0025 (form perfil + editor con 10 sub-protocolos + defaults por deporte + disclaimer clinico + vista enriquecida)`.

## Bloque 25 — Exponer modo Deportista desde la CONSULTA y la FICHA (complementa Bloque 24)

### 25.1 Diferencia con Bloque 24

El bloque 24 cubre el modo deportista DENTRO del plan builder. Este bloque 25 lo expone en otros 3 contextos antes de llegar al plan:

1. Wizard de consulta (anamnesis).
2. Ficha clínica del paciente.
3. Header + filtros del perfil y lista de pacientes.

### 25.2 Toggle "¿Es deportista?" en el wizard de consulta

En el paso 1 de la consulta (Anamnesis), después de "OBJETIVO" y "PLAZO ESPERADO", agregar segmented toggle:

```
¿ES DEPORTISTA?    [ No ]  [ Sí ]
```

Mismo estilo que "¿Primera consulta?" del Bloque 5 (con persistencia diferenciada — al cambiar Sí → No no borra datos).

Al activar Sí, se expande inline la sección "DEPORTE Y ENTRENAMIENTO" con los campos mínimos del `athlete-profile-form.tsx` del Bloque 24:

- **Deporte principal** (Select v8): fútbol · crossfit · levantamiento olímpico · fisicoculturismo · MMA · running · natación · triatlón · ciclismo · rugby · tenis · halterofilia · otro.
- **Disciplina/Posición** · text (ej. "delantero", "fondo 10K", "powerlifting -83kg").
- **Frecuencia de entrenamiento** (Select): 1-2x/sem · 3-4x/sem · 5-6x/sem · diario · 2x/día.
- **Volumen semanal** · número + unidad (horas/sem · km/sem · sesiones/sem).
- **Nivel competitivo** (Select): recreativo · amateur · semi-pro · pro/élite.
- **Próxima competencia** · date opcional.
- **Categoría por peso** (kg) si aplica.

Persiste en `athlete_profiles` (tabla del 0024). Si el paciente ya tiene `athlete_profile`, pre-rellena.

Si el nutri quiere acceso a los 10 sub-protocolos clínicos desde la consulta, link "Configurar protocolos completos →" abre el `<AthleteModulesPanel />` del Bloque 24 en un drawer lateral o modal grande.

### 25.3 Toggle + sección en la Ficha Clínica del paciente

En `/dashboard/patients/[id]/clinical` (tab Ficha clínica), agregar nueva tarjeta "Perfil deportivo":

- Si `is_athlete = false`: card vacía con CTA "Marcar como deportista".
- Si `is_athlete = true`: card con datos del `athlete_profile` + botón "Editar perfil deportivo" → abre el form completo (modal o panel lateral) con los 10 sub-protocolos disponibles si quiere profundizar.

### 25.4 Badge "DEPORTISTA" en header del perfil

En el header del paciente (donde están avatar + nombre + acciones rápidas), si `is_athlete = true`:
- Chip pequeño verde botánico con icono dumbbell + texto "DEPORTISTA".
- Tooltip al hover: "Atleta · [Deporte] · [Nivel]".

### 25.5 Filtro y columna en lista de pacientes

En `/dashboard/patients`:
- Chip filtro "Deportistas" en la barra de filtros (junto a Activos / Archivados).
- Columna opcional "Deporte" (toggleable desde Settings → Preferencias de la tabla del nutri).

### 25.6 Cuestionarios pre-entrenamiento (opcional, ligado a Bloque 53 del repo)

Si el cuestionario de reporte semanal del paciente (task #53 completed) tiene sección de entrenamiento, mostrarla solo si `is_athlete = true`:
- RPE de la última sesión.
- Horas de sueño.
- HRV si tiene wearable.
- Wellness score.

### 25.7 Conexión con el plan builder (Bloque 24)

Cuando `is_athlete = true` y el nutri click "Crear plan":
- El selector del Bloque 10 muestra la 4ta opción "Deportista" **destacada** (badge "Recomendado para este paciente").
- Si elige Deportista → el editor pre-carga el `athlete_profile` del paciente sin pedirlo de nuevo.
- Si elige otra modalidad (IA / Intercambios / Manual) → la calculadora usa los rangos para deportistas en la validación clínica (Bloque 21).

### 25.8 Migración aditiva si falta `is_athlete`

Verificar:

```sql
-- Si la tabla patients no tiene el flag directo:
alter table public.patients
  add column if not exists is_athlete boolean default false;

create index if not exists idx_patients_is_athlete
  on public.patients(is_athlete) where is_athlete = true;
```

Si `athlete_profiles.patient_id` ya existe, el flag `is_athlete` se puede derivar (`exists in athlete_profiles`) o duplicar para queries rápidas. Decide según performance.

### 25.9 Test E2E manual

1. Crear paciente nuevo.
2. Iniciar consulta. En anamnesis, activar "¿Es deportista? Sí".
3. Aparece sección "DEPORTE Y ENTRENAMIENTO". Llenar deporte (crossfit) + disciplina + frecuencia + nivel.
4. Avanzar a paso de mediciones. Llenar normalmente.
5. Finalizar consulta.
6. Ir a ficha del paciente. Tab "Ficha clínica" debe mostrar card "Perfil deportivo" con los datos llenados.
7. Header del paciente: badge "DEPORTISTA · Crossfit · Amateur".
8. Lista de pacientes: filtro "Deportistas" lo encuentra.
9. Click "Crear plan" → selector → la opción "Deportista" tiene badge "Recomendado". Click → editor pre-carga el perfil sin pedirlo.

Commit: `feat(athlete): exponer modo deportista desde consulta + ficha + badge + filtro (complementa bloque 24 del plan builder)`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde.

## Reporte

`docs/reports/consulta-24-fixes.md` con tabla:
- Bloque · Antes · Después · Commit · Archivos modificados.

Commit final: `docs: reporte consulta 24 fixes (chips + sticky + cronometro + toggle + comidas + % grasa + bug medidas + plan selector + notas editor + antropometria virtual + persistencia anamnesis + mediciones calculos + notas timeline + card ultimas notas + tabs reorden sticky + whatsapp dedup + intercambios sugeridos y unidades + selects v8 + validacion clinica completa + vista plan con donut + vigencia plan + RESUCITAR plan deportistas)`.

=== FIN ===

---

⏱️ **Estimado: 4-5h CC**. Migración nueva: 1 (typical_meals jsonb), depende de donde viva hoy esa data.

## 📋 Notas para Bruno

- **Decisión clave aplicada**: opción D para el toggle "primera consulta" (persistencia diferenciada, no borra data).
- **Bug bloqueante**: el #9 (faltan medidas) es el más urgente — investiga si es a/b/c antes de aplicar fix.
- **Pre-flight**: confirma que en local funciona el wizard de consulta completo antes de lanzar (sino CC va a romper más cosas que arregla).
