# Prompt para Claude Code — Completar la antropometría desde el HTML de referencia

> **Cómo usar:** pega lo de abajo en Claude Code. NO necesita migración de base de
> datos (usa columnas que ya existen tras la `0009`). Es aditivo.

---

=== PEGAR DESDE AQUÍ ===

Respóndeme en **castellano neutro, sin voseo**. Sigue las convenciones de
`CLAUDE.md`.

## Contexto

En `docs/reference/nutri_jc_v4.html` hay una herramienta clínica de referencia
(prototipo de un nutricionista). Ya migramos lo grande (armador por intercambios,
pliegues, lista de compras, PDF). Falta **completar la evaluación antropométrica**
con tres piezas que están en ese HTML y que aún NO están en la app. Todo lo que
sigue usa columnas que **ya existen** en `measurements` (pliegues de la `0009`,
`waist_cm`, `hip_cm`) y `patients.height_cm` — **no crees migraciones nuevas**.

Primero **lee** `docs/reference/nutri_jc_v4.html` (sobre todo el `<script>`: las
constantes `HOLWAY`, `PCTS`, `S6`, `PLIEGUES`, y las funciones `calcSigma`,
`calcIndices`, `setIsak`) para tomar los valores y fórmulas EXACTOS de ahí. Y
revisa la implementación actual de antropometría (el componente
`anthropometry-fields.tsx` y la página de mediciones) para no duplicar.

## Qué agregar

### 1. Percentiles Σ6 (Holway / ARGOREF)
El HTML ya calcula Σ6 en vivo, pero los percentiles quedaron pendientes en la app.
Tráelos: usa los valores de referencia `HOLWAY` (hay arreglo para `M` y para `F`)
y los `PCTS = [5,15,25,50,75,85,95]` que están en el HTML. Replica la lógica de
`calcSigma`: dado el Σ6 y el sexo del paciente, clasifica en el percentil
correspondiente y muéstralo con un badge (P5–P95) y un texto interpretativo
(óptimo / P75+ / P85+, etc.), igual que el prototipo. Marca claramente que es una
referencia aproximada.

### 2. Índices ICC e ICT
Replica `calcIndices` del HTML:
- **ICC** (índice cintura-cadera) = `waist_cm / hip_cm`, con badge de riesgo por
  sexo (hombre: <0.90 ok, <1.0 medio, ≥1.0 alto; mujer: <0.80 ok, <0.85 medio,
  ≥0.85 alto).
- **ICT** (índice cintura-talla) = `waist_cm / height_cm`.
Muéstralos en vivo cuando haya cintura/cadera/talla, como en el prototipo.

### 3. Selector de protocolo ISAK (1 / 2 / 3)
Si el form de pliegues no lo tiene ya, agrega el selector ISAK 1 / ISAK 2 (8
pliegues) / ISAK 3 (11 pliegues) que muestra/oculta los pliegues extra, según la
constante `PLIEGUES` del HTML.

### Opcional (si es rápido y no agrega complejidad)
Diámetros óseos del HTML (biepicondíleo, biestiloideo, etc.). Si requieren nuevas
columnas, **NO lo hagas** en esta tarea (sería otra migración) — solo déjalo
anotado como pendiente.

## Reglas
- Todo aditivo. No rompas el form básico de mediciones ni el flujo existente.
- Los cálculos (Σ6, percentiles, ICC, ICT) son **en vivo en la UI**; no hace falta
  persistir los índices (se derivan de los datos guardados).
- Diseño claro/menta de la app, no el tema oscuro del prototipo.
- No crees migraciones nuevas en esta tarea.

## Verificación (antes de decir que terminaste)
1. `pnpm typecheck` pasa.
2. Con un paciente con sexo + pliegues cargados: aparece el Σ6 con su percentil.
3. Con cintura/cadera/talla: aparecen ICC e ICT con sus badges de riesgo.
4. El selector ISAK muestra/oculta los pliegues correctos.
5. Muéstrame un resumen de los archivos tocados.

=== FIN ===
