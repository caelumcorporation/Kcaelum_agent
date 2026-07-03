# Spec funcional — Cuestionario de Reporte Semanal (portable a Kcaelum / Next.js + Supabase)

> Extracto **funcional** del cuestionario de `forms.brunonutricion.com/v2` (PHP nativo) para reimplementarlo en la plataforma Kcaelum (Next.js 15 + Supabase). Cubre el flujo, todos los campos con sus validaciones y rangos, el pipeline de fotos, el comparador antes/después y el modelo de datos. **No incluye la parte estética** — solo la lógica de trabajo.
>
> Fuente de verdad: `index.php` (render + campos) y `enviar.php` (validación server-side). Todos los rangos y opciones de este documento están tomados literalmente de ahí.

---

## 1. Visión general del flujo

El cuestionario es un **reporte semanal** que llena un paciente autenticado. Es un wizard de pasos en una sola página (estado en cliente; un único POST/Server Action al final). Tiene dos modalidades que ramifican todo el formulario:

- **`completo`** (5–8 min): todos los pasos.
- **`solo_medidas`** (2–3 min): salta los pasos 4 y 5 (alimentación, sueño/estrés). Esos campos quedan `null`.

Pasos:

| Paso | Sección | Aparece cuando |
|---|---|---|
| 1 | Bienvenida + identidad + tipo de reporte | siempre |
| 2 | Peso corporal | siempre |
| 3 | Medidas antropométricas | siempre |
| 4 | Alimentación y plan | solo si `tipo = completo` |
| 5 | Sueño y estrés | solo si `tipo = completo` |
| 6 | Fotos de control | siempre |
| 7 | Confirmación (pantalla de gracias) | tras envío exitoso |

La barra de progreso refleja el total real de pasos según la modalidad (6 pasos en `completo`; en `solo_medidas` se omiten 4 y 5).

**Reglas de cómputo server-side (no confiar en el cliente):**
- `semana_plan` se calcula en el servidor a partir de `fecha_inicio` del paciente (semanas transcurridas + 1). Si no hay `fecha_inicio`, default `1`.
- `fecha_reporte` = fecha del servidor (`current_date`).
- La modalidad y todos los rangos se re-validan en el servidor; el front es solo conveniencia.

---

## 2. Lógica condicional (resumen)

1. **Sexo femenino** → aparece el campo `periodo` (requerido) en el paso 1, con su comentario opcional.
2. **`tipo_reporte`**:
   - `completo` → pasos 4 y 5 activos y sus campos marcados requeridos según la tabla.
   - `solo_medidas` → pasos 4 y 5 se omiten; sus campos van `null`.
3. **Follow-ups (textarea opcional)**: cada pregunta de tipo "pill" con respuestas negativas tiene un comentario opcional que se revela cuando se elige una opción negativa. Es **siempre opcional**, solo cambia su visibilidad. (Las opciones negativas se listan por campo en la sección 4.)
4. **Medidas secundarias "skip"**: `brazo_relajado`, `brazo_contraido`, `muslo` tienen checkbox "No tomé esta medida esta semana" → quedan `null`. Las primarias (`cintura`, `cadera`) son **obligatorias siempre**.

---

## 3. Campos por paso (numéricos y de texto)

Tipos: `pill` = selección única entre opciones; `number` = decimal con rango; `textarea` = texto libre con máximo de caracteres.

### Paso 1 — Bienvenida e identidad

| Campo | Tipo | Requerido | Opciones / rango | Notas |
|---|---|---|---|---|
| *(display)* nombre, código, fecha, semana del plan | — | — | — | Solo lectura, viene del perfil del paciente |
| `periodo` | pill | sí *(solo si sexo femenino)* | `con_periodo`, `premenstrual`, `no` | Etiquetas: "Sí, con período" / "Días previos" / "No" |
| `periodo_comentario` | textarea | no | máx **2000** | Follow-up de `periodo` (negativas: `con_periodo`, `premenstrual`) |
| `tipo_reporte` | pill | sí | `completo`, `solo_medidas` | Ramifica todo el formulario |

### Paso 2 — Peso corporal

| Campo | Tipo | Requerido | Rango | Notas |
|---|---|---|---|---|
| `peso_min` | number | no* | **20–300** kg | Peso más bajo de la semana |
| `peso_max` | number | no* | **20–300** kg | Peso más alto; debe ser ≥ `peso_min` |
| `frecuencia_pesaje` | pill | sí | `diario`, `interdiario`, `pocos_dias`, `no_corresponde`, `no_lo_hice`, `omitido` | Permite reportar sin pesarse |
| `peso_comentario` | textarea | no | máx **2000** | Contexto del peso |

\* El peso puede quedar `null` si el paciente eligió una `frecuencia_pesaje` que indica que no se pesó. Validación: si ambos vienen, `peso_min ≤ peso_max`.

### Paso 3 — Medidas antropométricas (cm)

| Campo | Tipo | Requerido | Rango | Notas |
|---|---|---|---|---|
| `cintura` | number | **sí** | **30–200** | Obligatoria |
| `cadera` | number | **sí** | **40–200** | Obligatoria |
| `brazo_relajado` | number | no (skip) | **15–80** | Marcable como "no tomada" → `null` |
| `brazo_contraido` | number | no (skip) | **15–80** | idem |
| `muslo` | number | no (skip) | **25–120** | idem |

Enlace a guía: `guia-medidas.pdf` (instructivo de medición). En Kcaelum, servir desde Storage o `/public`.

### Paso 4 — Alimentación y plan *(solo `completo`)*

| Campo | Tipo | Requerido (en completo) | Opciones / rango | Follow-up (opcional) |
|---|---|---|---|---|
| `hambre` | pill | sí | `mucha_hambre`, `hambre_normal`, `poca_hambre`, `inapetencia` | `hambre_detalle` (máx **1000**) |
| `relacion_comida` | pill | sí | `excelente`, `muy_buena`, `buena`, `regular`, `mala`, `muy_mala` | `relacion_comida_comentario` (2000) · negativas: `regular`,`mala`,`muy_mala` |
| `energia` | pill | sí | `muy_alta`, `alta`, `media`, `baja`, `muy_baja` | `energia_comentario` (2000) · negativas: `baja`,`muy_baja` |
| `motivacion` | pill | sí | `mucha`, `alta`, `media`, `poca`, `ninguna` | `motivacion_comentario` (2000) · negativas: `poca`,`ninguna` |
| `precision_dieta` | pill | sí | `siempre`, `casi_siempre`, `a_veces`, `poco` | `precision_comentario` (2000) · negativas: `a_veces`,`poco` |
| `horarios` | pill | sí | `siempre`, `casi_siempre`, `a_veces`, `no` | `horarios_comentario` (2000) · negativas: `a_veces`,`no` |
| `adaptacion` | pill | sí | `muy_facil`, `facil`, `regular`, `dificil`, `muy_dificil` | `adaptacion_comentario` (2000) · negativas: `dificil`,`muy_dificil` |
| `digestivo` | pill | sí | `regular`, `irregular`, `estrenimiento`, `diarrea` | `digestivo_comentario` (2000) · negativas: `irregular`,`estrenimiento`,`diarrea` |
| `agua` | number | sí | **0–10** L | — |
| `alimentos` | textarea | no | máx **3000** | Alimentos a añadir/retirar |
| `extra` | textarea | no | máx **5000** | Comentario libre |

### Paso 5 — Sueño y estrés *(solo `completo`)*

| Campo | Tipo | Requerido (en completo) | Opciones / rango | Follow-up (opcional) |
|---|---|---|---|---|
| `horas_sueno` | number | sí | **0–24** (paso 0.5) | — |
| `calidad_sueno` | pill | sí | `excelente`, `muy_buena`, `buena`, `regular`, `mala`, `muy_mala` | `calidad_sueno_comentario` (2000) · negativas: `regular`,`mala`,`muy_mala` |
| `estres` | pill | sí | `muy_bajo`, `bajo`, `medio`, `alto`, `muy_alto` | `estres_comentario` (2000) · negativas: `alto`,`muy_alto` |

### Paso 6 — Fotos de control

| Campo | Tipo | Requerido | Notas |
|---|---|---|---|
| `foto_frente` | file (image) | sí | Una por ángulo |
| `foto_perfil` | file (image) | sí | |
| `foto_espalda` | file (image) | sí | |

Detalles del pipeline de fotos en la sección 5.

---

## 4. Resumen de validaciones (server-side, autoritativo)

- **Numéricos**: rechazar fuera de rango (ver tablas). `peso_min ≤ peso_max` si ambos presentes.
- **Obligatorios mínimos**: `cintura`, `cadera` siempre; `tipo_reporte` siempre; `frecuencia_pesaje` siempre; `periodo` si sexo femenino. En `completo`: todos los pills del paso 4 y 5 + `agua` + `horas_sueno`.
- **Texto**: truncar/validar a los máximos indicados; sanitizar (escape al renderizar).
- **Pills**: validar contra la lista cerrada de opciones (no aceptar valores arbitrarios).
- **`tipo` debe ser** `completo` o `solo_medidas`, si no → error 400.
- **`semana_plan`, `fecha_reporte`**: calculados en servidor, ignorar lo que mande el cliente.

---

## 5. Pipeline de fotos (clave)

Comportamiento original a preservar: *"Las fotos se comprimen automáticamente en tu dispositivo antes de enviarse. No se guardan en ningún servicio externo."*

**Cliente (Next.js):**
1. Al seleccionar cada foto, **comprimir en el navegador** (p.ej. `browser-image-compression`): `maxWidthOrHeight: 2000`, target ~ 0.3–1 MB. Mostrar estado "Lista (XXX KB)" por ángulo (como el original).
2. No subir aún; juntar las 3 y enviar todo en el submit.

**Servidor (Route Handler / Server Action):**
3. Validar **MIME real** por magic bytes (no por el header del cliente). Permitidos: `image/jpeg`, `image/png`, `image/webp`.
4. **Re-codificar con `sharp`** para: quitar EXIF (geolocalización, modelo de cámara), garantizar que es imagen real, y redimensionar a **máx 2000 px** por lado. Calidad JPEG 85. (Equivale al re-encode con GD del original.)
5. Enforce **tamaño máximo 5 MB** por foto, también **después** de re-codificar.
6. Subir el buffer resultante a **Supabase Storage** (bucket privado), no al filesystem.
7. Registrar fila en `reportes_fotos` (ver modelo).

**Ruta de almacenamiento sugerida en Storage** (bucket privado `reportes-fotos`):
```
{professional_id}/{patient_id}/{reporte_id}/{tipo}.{ext}
```
Las imágenes nunca se sirven públicas: se entregan con **signed URLs** de TTL corto.

**Aprendizaje del bug que ya arreglamos en la app PHP:** si implementas autosave de borrador (localStorage), **nunca guardes tokens** (CSRF/sesión) en el borrador — solo los valores de los campos. En la app PHP, restaurar un `csrf_token` viejo desde el borrador causaba "Token de seguridad inválido" al reabrir desde WhatsApp. En Next.js + Supabase la protección CSRF la dan las cookies `SameSite` + el framework; igual aplica la regla: el borrador solo lleva data del formulario.

---

## 6. Comparador antes / después

Objetivo: que el paciente (y el profesional) vean su evolución comparando dos reportes.

**Selección:** elegir dos reportes del mismo paciente (por fecha o semana). Default: el más reciente vs. el primero, o vs. el inmediato anterior.

**Vista de fotos:** mostrar los 3 ángulos emparejados (frente/perfil/espalda) lado a lado A vs. B; opción de slider de comparación (overlay con divisor arrastrable). Cargar con **signed URLs** del bucket privado.

**Vista de métricas (deltas):** tabla con el valor A, valor B y la diferencia, con flecha e interpretación de color. Campos a comparar:
- Peso (`peso_min`, `peso_max`, y promedio).
- `cintura`, `cadera`, `brazo_relajado`, `brazo_contraido`, `muslo`.
- Índices derivados (ver sección 7): **ICC**, **ICT**, **IMC** (si hay talla).
- De `completo`: `agua`, `horas_sueno`, y los cualitativos (`energia`, `motivacion`, etc.) mostrados como cambio de etiqueta.

**Interpretación:** en pérdida de grasa, ↓ de cintura e ICC es favorable. No emitir diagnóstico — solo mostrar la variación y, si acaso, la banda de referencia (sección 7). La lectura clínica es del nutricionista.

---

## 7. Índices y valores de referencia (derivados, no se guardan)

Se calculan al vuelo a partir de las medidas + el perfil del paciente (talla, sexo, edad). **Son referencia poblacional, no diagnóstico.**

**ICC — índice cintura/cadera** = `cintura / cadera`
- Hombre: <0.90 normal · 0.90–1.00 vigilancia · >1.00 riesgo alto
- Mujer: <0.80 normal · 0.80–0.85 vigilancia · >0.85 riesgo alto

**ICT — índice cintura/talla** = `cintura / talla`
- <0.5 saludable (ambos sexos) · 0.5–0.6 sobrepeso central · >0.6 obesidad central

**IMC** = `peso(kg) / talla(m)²` (clasificación OMS)
- <18.5 bajo peso · 18.5–24.9 normal · 25–29.9 sobrepeso · 30–34.9 obesidad I · 35–39.9 obesidad II · ≥40 obesidad III
- *Caveat:* el IMC no distingue masa grasa de magra; en deportistas usar Σ6/percentiles.

**Σ6 (sumatoria 6 pliegues, Yuhasz) + percentiles Holway/ARGOREF 2010** — solo si a futuro capturas pliegues. Pliegues: tricipital, subescapular, supraespinal, abdominal, muslo frontal, pantorrilla medial. Percentiles (P50 referencia general): hombre 65.6 mm, mujer 91.5 mm. Interpretación: <P25 óptimo/deportivo, P25–P75 normal, >P85 exceso de grasa.

> Caveat clínico: rangos de referencia poblacional general (OMS, ARGOREF/Holway, ISAK). La decisión clínica es del nutricionista. Para población deportiva específica hacen falta tablas especializadas.

---

## 8. Modelo de datos (Supabase / Postgres)

Dos tablas nuevas. RLS aislada por `professional_id` (convención del repo) **más** acceso del propio paciente. Detalle en SQL: `0018_reportes_semanales.sql` (verificar el número correlativo real antes de aplicar).

### `reportes_semanales`
- `id uuid pk`
- `patient_id uuid` → paciente dueño del reporte
- `professional_id uuid` → para aislamiento RLS
- `tipo text` check `completo|solo_medidas`
- `semana_plan int`, `fecha_reporte date`
- Peso: `peso_min numeric(5,2)`, `peso_max numeric(5,2)`, `frecuencia_pesaje text`, `peso_comentario text`
- Medidas: `cintura numeric(5,2) NOT NULL`, `cadera numeric(5,2) NOT NULL`, `brazo_relajado/brazo_contraido/muslo numeric(5,2)`
- Período: `periodo text`, `periodo_comentario text`
- Completo (todos nullable): `hambre, hambre_detalle, relacion_comida, relacion_comida_comentario, energia, energia_comentario, motivacion, motivacion_comentario, precision_dieta, precision_comentario, horarios, horarios_comentario, digestivo, digestivo_comentario, adaptacion, adaptacion_comentario, alimentos, extra, calidad_sueno, calidad_sueno_comentario, estres, estres_comentario`, `agua numeric(4,2)`, `horas_sueno numeric(4,2)`
- `created_at`, `updated_at timestamptz`

### `reportes_fotos`
- `id uuid pk`
- `reporte_id uuid` → FK a `reportes_semanales` (on delete cascade)
- `patient_id uuid`, `professional_id uuid` (para RLS sin join)
- `tipo text` check `frente|perfil|espalda`
- `storage_path text` (ruta en bucket privado), `size_bytes int`, `mime text`, `width int`, `height int`
- `created_at timestamptz`

Las constraints `CHECK` de rango van en la migración para defensa en profundidad. Los índices/derivados (ICC, ICT, IMC) se calculan en la capa de app, no se almacenan.

---

## 9. Notas de implementación en Next.js + Supabase

- **Submit**: Server Action o Route Handler con `multipart/form-data` (por las fotos). Validación con `zod` (esquema que refleje la sección 3/4). Re-cálculo de `semana_plan` con la `fecha_inicio` del paciente.
- **Auth**: Supabase Auth. El paciente solo crea/lee sus reportes; el profesional lee los de sus pacientes (RLS).
- **Storage**: bucket privado + signed URLs para mostrar fotos. Subida desde el server tras re-encode con `sharp`.
- **Borrador**: opcional, autosave en localStorage **solo de campos** (ver aprendizaje §5).
- **Accesibilidad/UX del wizard**: misma lógica de pasos, follow-ups y skips; la estética se rehace con tu design system.
