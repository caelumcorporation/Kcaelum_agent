# Brief para Claude Design — Workflow de consulta mejorado

> **Para pegar en Claude Design** después de cargar el documento maestro
> (`docs/MASTER-DOCUMENT.md`) y el HTML del catálogo
> (`docs/reference/kcaelum-app-completa.html`).
>
> Resultado esperado: mockups navegables de 5-6 nuevas pantallas/componentes
> que se sumarán al catálogo de KCAELUM Nutrition.

---

## Contexto

Estamos mejorando el workflow de consulta del nutricionista en KCAELUM Nutrition. Hoy la consulta tiene un stepper de 5 pasos (Anamnesis · Mediciones · Plan · Pago · Próxima cita), pero hay 4 gaps de UX importantes que arreglar.

Mantén el sistema visual v8 locked: cream `#F5EFE4` base, acento verde botánico `#1F4E3D`, Big Shoulders Display + Inter Tight + Geist + Geist Mono. Sin emojis (excepto donde se indique).

---

## Pantallas a diseñar

### 1. **Timer flotante de consulta activa** (sidebar persistente)

**Qué es**: cuando el nutri inicia una consulta y navega a otra pantalla (Alimentos, Ficha de otro paciente, Finanzas, etc.), debe ver un **indicador flotante** del tiempo de consulta en curso. Como el "active call indicator" de Google Meet / WhatsApp.

**Ubicación**: en el sidebar izquierdo, entre el avatar del nutri y el item "Configuración", o flotante encima del sidebar.

**Diseño**:
- Círculo de 56 px, border verde botánico de 2 px.
- Dentro: tiempo en `MM:SS` (font display Big Shoulders 700, 14-16 px).
- Pulse sutil del border (mismo verde botánico).
- Color del border cambia por duración:
  - **Verde** 0-30 min (consulta normal).
  - **Amarillo** 30-60 min (atención).
  - **Rojo** +60 min (consulta larga).
- Debajo del círculo: nombre del paciente (truncado a 12 chars) en mono 10 px.
- Tooltip al hover: "Consulta con María Quispe — 12 minutos · click para volver".
- Click → navega a `/dashboard/consultations/[id]` (vuelve al stepper).
- Click derecho → menú con: Pausar consulta · Finalizar · Ir a la consulta.

**Estados a diseñar**:
- Sin consulta activa → invisible.
- Consulta de 0-30 min → verde.
- Consulta de 35 min → amarillo.
- Consulta de 1h 12 min → rojo.
- Sidebar colapsado (mobile) → solo el círculo, sin nombre.

---

### 2. **Panel de notas flotantes con 3 tabs** (durante consulta)

**Qué es**: panel lateral derecho durante la consulta donde el nutri:
- Escribe notas internas en vivo (autoguardado cada 5 seg).
- Ve el historial de consultas previas del paciente.
- Ve respuestas de cuestionarios pasados.

**Ubicación**: drawer/panel lateral derecho del stepper de consulta. Ya existe ahí el contexto del paciente (medición anterior + plan vigente + banderas clínicas). Ahora el panel tiene **2 secciones**:
- Arriba: el contexto que ya existe (mantener).
- Abajo: **el módulo de notas con 3 tabs** (nuevo).

**Diseño del módulo de notas**:

Header del módulo:
- Eyebrow mono uppercase "NOTAS DE ESTA CONSULTA".
- Botón ícono pequeño en esquina para minimizar/expandir.
- Indicador de autoguardado: "Guardado hace 3 seg" en mono 10 px color faint.

3 tabs horizontales (estilo tab clásico):
- **Esta consulta** (activa por default).
- **Anteriores**.
- **Cuestionarios**.

**Tab 1 — "Esta consulta"**:
- Textarea grande (min 240 px alto, expansible).
- Placeholder: "Lo que el paciente cuenta, observaciones, ideas para el plan…".
- Autoguardado cada 5 seg (visible en el header del módulo).
- Markdown básico (listas, negritas).
- Atajo `Cmd+/` → enfoca el textarea.
- Atajo `Cmd+Shift+T` → inserta `[14:23]` al cursor.
- Tags rápidos con `#`: `#importante`, `#seguir`, `#siguiente-consulta`.

**Tab 2 — "Anteriores"**:
- Timeline reverso de TODAS las consultas previas del paciente.
- Cada item del timeline (card cream con border sutil):
  - Header: ícono calendario · fecha (ej. "15 jun 2026") · tipo (ej. "Control mensual · Virtual").
  - Snippet de las notas (3 líneas con ellipsis): "Refirió bajón de energía martes/miércoles…".
  - Tags clínicos detectados: cintura −2 cm · peso −1.2 kg · cumplimiento 78%.
  - CTA "Ver detalle ↓" → expande inline mostrando todo (anamnesis + mediciones + plan que se le asignó).
- Filtros arriba del timeline: por tipo (todas / primera / control) · rango de fechas.
- Estado vacío: "Primera consulta con este paciente — todavía no hay historial."

**Tab 3 — "Cuestionarios"**:
- Lista de cuestionarios completados por el paciente (onboarding inicial + reportes semanales).
- Cada card:
  - Header: ícono cuestionario · tipo (ej. "Reporte semanal · semana 16-22 jun") · fecha de completado.
  - Resumen visual: peso, adherencia, top 3 síntomas reportados.
  - CTA "Ver respuestas completas →" → modal con todas las respuestas estructuradas.
- Estado vacío: "Aún no hay cuestionarios completados."

**Estados a diseñar**:
- Tab "Esta consulta" vacía (placeholder visible).
- Tab "Esta consulta" con 3 párrafos escritos + indicador "Guardado hace 2 seg".
- Tab "Anteriores" con 4 consultas previas (timeline).
- Tab "Anteriores" vacía (primera consulta).
- Tab "Cuestionarios" con 2 reportes semanales + 1 onboarding.
- Módulo minimizado (solo header + chevron).

---

### 3. **Anamnesis diferencial: Primera consulta vs Seguimiento**

**Qué es**: el primer paso del stepper ("Anamnesis") muestra distintos campos según sea primera consulta o consulta de seguimiento.

**Detección automática**: si el paciente no tiene consultas previas → tipo = "primera". Sino → tipo = "seguimiento". El nutri puede override con un toggle en la parte superior del paso.

**Diseño A — Anamnesis de Primera consulta**:

Header del paso:
- Eyebrow mono "PASO 1 · ANAMNESIS · PRIMERA CONSULTA".
- H2 Big Shoulders "Conozcamos a María".
- Toggle pequeño a la derecha: "¿Es primera consulta? [Sí] · No".

Campos (en cards o secciones colapsables):

**Motivo de consulta** (textarea grande):
- Label "¿Por qué viene a consulta?".
- Placeholder: "Sus palabras: motivos, objetivos, expectativas…".

**Historia médica** (sección):
- Enfermedades actuales (chips multi-select + textarea libre).
- Hospitalizaciones / cirugías (textarea estructurado: "Fecha · Motivo").
- Medicamentos actuales (textarea: "Nombre · dosis · frecuencia").
- Alergias (chips: lácteos, frutos secos, mariscos, gluten + libre).

**Antecedentes familiares** (chips multi-select):
- Diabetes, hipertensión, obesidad, cáncer, dislipidemia, hipotiroidismo, infarto, ACV, otro.

**Hábitos actuales** (cards mini):
- Alimentación típica (textarea: "describe un día normal").
- Ejercicio: chips (sedentario · ligero · moderado · intenso · atleta).
- Sueño: input numérico (horas) + slider de calidad 1-10.
- Estrés: slider 1-10.
- Alcohol: chips (no · ocasional · semanal · diario).
- Tabaco: chips (no · ocasional · diario).

**Tratamientos previos**:
- ¿Has visitado a otro nutricionista? (sí/no).
- ¿Has hecho otras dietas? (textarea libre).
- ¿Tomas suplementos? (textarea).

**Objetivos del paciente** (textarea):
- "¿Qué espera lograr?".

**Expectativas y plazos**:
- "¿En cuánto tiempo?" (mes / 3 meses / 6 meses / 1 año / sin urgencia).

Banner en la parte superior si hay cuestionario completado:
- "ℹ️ El paciente completó el cuestionario de onboarding el 18 jun. **[Pre-llenar campos]** → reemplaza vacíos con respuestas del cuestionario."

**Diseño B — Anamnesis de Seguimiento**:

Header del paso:
- Eyebrow mono "PASO 1 · ANAMNESIS · CONTROL".
- H2 Big Shoulders "¿Cómo se sintió María?".
- Toggle "¿Es primera consulta? Sí · [No]".

Campos (los actuales del mockup):

**Relato de la semana** (textarea):
- "Cómo se sintió, energía, apetito, adherencia percibida…".

**Síntomas** (chips multi-select):
- Energía baja, mal sueño, hambre constante, ansiedad, digestión pesada, estreñimiento, antojos dulces, dolor de cabeza, irritabilidad.

**Cumplimiento del plan reportado**: slider 0-100% con label dinámico.

**Cambios en medicación** (textarea):
- "Nuevos medicamentos, suspensiones, dosis…".

Quick action arriba: **"Copiar anamnesis de consulta anterior"** → pre-rellena los campos con la última anamnesis y el nutri solo edita lo que cambió.

Banner si hay alerta:
- "⚠️ Adherencia bajó 30% esta semana vs la anterior. Conversar."

**Estados a diseñar**:
- Anamnesis primera consulta — vacía.
- Anamnesis primera consulta — pre-llenada desde cuestionario (campos con texto + indicador "Desde cuestionario").
- Anamnesis seguimiento — vacía.
- Anamnesis seguimiento — pre-llenada con datos de consulta anterior.

---

### 4. **Alertas contextuales en el stepper**

**Qué es**: en cada paso del stepper de consulta, mostrar 1-2 alertas inteligentes según el contexto del paciente.

**Ubicación**: banner debajo del stepper, arriba del card del paso activo.

**Diseño**:
- Card de 56-72 px de alto, border-left 4 px del color del tipo de alerta.
- Ícono al inicio.
- Texto principal (negrita) + sub-texto explicativo.
- CTA inline (link subrayado).

**Tipos de alertas**:

**Tipo info (azul/verde claro)**:
- "ℹ️ **El paciente completó el cuestionario el 18 jun.** Pre-llenar anamnesis →".
- "ℹ️ **El paciente tiene plan vigente desde hace 38 días.** Considerar renovar →".

**Tipo atención (amarillo cream)**:
- "⚠️ **No tienes peso registrado en 45 días.** Tomar medición ahora →".
- "⚠️ **El plan vence en 3 días.** Renovar o ajustar →".

**Tipo crítico (rojo suave)**:
- "🚨 **Adherencia bajó 40% en las últimas 2 semanas.** Conversar →".
- "🚨 **El paciente reportó síntomas críticos en su último reporte.** Ver →".

**Estados a diseñar**:
- Sin alertas (campo vacío, ningún banner).
- 1 alerta info.
- 1 alerta atención.
- 1 alerta crítica.
- 3 alertas apiladas (priorizadas por severidad).

---

### 5. **Tab "Mi historial" en el portal del paciente**

**Qué es**: nueva sección del portal del paciente donde puede ver su evolución cronológica con su nutri.

**Ubicación**: nueva tab/sección en el portal del paciente (junto a "Mi plan", "Mediciones", "Mensajes").

**Diseño**:

Header:
- Eyebrow mono "MI HISTORIAL".
- H1 Big Shoulders "Tu evolución con Dra. Ana".
- Sub: "Aquí ves todo lo que han trabajado juntos."

Secciones:

**Consultas**:
- Timeline reverso.
- Cada item: fecha + tipo (Primera/Control) + tipo de modalidad (virtual/presencial/cuestionario) + resumen de 1 línea: "Bajaste 1.2 kg, ajustamos cantidades de carbo".
- NO mostrar notas internas del nutri (esas son privadas).

**Tus mediciones**:
- Gráfico de evolución de peso (los últimos 3 meses).
- Cards con: peso actual vs inicial, cintura, cadera, IMC.

**Tus planes**:
- Plan vigente destacado en card oscura.
- Planes anteriores en lista colapsada ("Ver planes anteriores ↓").

**Tus reportes semanales**:
- Lista cronológica reverso.
- Cada uno: fecha + síntomas reportados + cumplimiento.
- Click → ver respuestas completas.

**Estados a diseñar**:
- Paciente con 6 consultas + 10 reportes + 3 planes (lleno).
- Paciente nuevo con 1 consulta + 0 reportes + 1 plan (mínimo).
- Paciente sin nada todavía (recién registrado, antes de primera consulta).

---

## Variantes y casuísticas obligatorias

Para cada pantalla, mostrá AL MENOS:

1. Estado con data realista.
2. Estado vacío.
3. Estado mobile (donde aplique).
4. Estado de hover/foco en los controles importantes.
5. Estado de error (si la pantalla puede fallar — ej. error al cargar historial).

## Datos peruanos a usar

Para los ejemplos, usa nombres y data peruana:
- Nombres: María Quispe, Bruno Chávez, Joaquín Camborda, Carmen Mamani, Mariana Vega, Carlos Mamani.
- Alimentos en notas: quinua, palta, lomo saltado, ceviche, anticuchos, pollo a la brasa.
- Moneda: S/ (soles).
- Fechas: formato "15 jun 2026".

## Reglas

1. **CERO emojis** en UI excepto donde se indique explícitamente (alertas usan ⚠️ 🚨 ℹ️, el portal del paciente usa emojis sutiles).
2. **CERO voseo argentino** en copy (sin "hacé", "tenés", "andá", "decime"). Usa siempre formas de "tú": haz, tienes, anda, dime.
3. **Castellano peruano neutro**.
4. **Sistema visual v8 LOCKED** — no rediseñar paleta, tipografía ni componentes base.

## Output esperado

Organizá los artboards en una carpeta nueva del proyecto Claude Design:

```
KCAELUM · Workflow consulta v2/
├── 1 · Timer flotante (5 estados)
├── 2 · Notas flotantes con tabs (8 estados)
├── 3 · Anamnesis Primera consulta (4 estados)
├── 4 · Anamnesis Seguimiento (3 estados)
├── 5 · Alertas contextuales (5 estados)
└── 6 · Mi historial del paciente (3 estados)
```

Al terminar, exporta cada pantalla como HTML standalone y avísanos para sumarlos a `docs/reference/screens/workflow-consulta-v2/` del repo. Esos archivos los usaremos como spec visual para que Claude Code los implemente pixel-perfect.
