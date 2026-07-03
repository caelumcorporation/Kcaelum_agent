# Motor adaptativo v1 — método

Documenta el cálculo de `suggestCalorieAdjustment()` (en
`apps/web/lib/adherence/adaptive.ts`) y su justificación. Cubre el L2-T9 del
backlog. Es una **sugerencia** para el nutricionista — la plataforma nunca
ajusta el plan sola; muestra al nutri "tu paciente está bajando más lento /
más rápido de lo esperado, considerá X".

## Idea conceptual (inspirada en MacroFactor)

Las apps de coaching nutricional avanzadas (MacroFactor, Macros Inc., Renaissance
Periodization) miden la velocidad real de cambio de peso del paciente y la
comparan contra la meta semanal. Si la velocidad real difiere de la meta más allá
de cierta tolerancia, ajustan las calorías por una cantidad proporcional al gap.

La regla fisiológica que usamos: **7700 kcal ≈ 1 kg de grasa corporal**. Si el
paciente baja 0.5 kg/sem cuando la meta es 1 kg/sem, el déficit semanal es la
mitad del esperado; conviene sumar ~500 kcal/sem (≈ -70 kcal/día) para llegar a
la meta. Análogo para ganancia.

## Variables del cálculo

- **Velocidad real**: `Δpeso / Δdías × 7`, en kg/sem. Se calcula sobre las
  últimas N mediciones de peso (todas las fuentes: profesional o Daily Coach).
  N ≥ 2 obligatorio; idealmente N ≥ 3 para suavizar ruido.
- **Velocidad meta** (kg/sem según objetivo del paciente):
  - `lose_weight`: -0.75 (target seguro)
  - `gain_muscle`: +0.30
  - `sports`: +0.10
  - `maintain` / `health`: 0
- **Tolerancia** ±0.2 kg/sem. Si la velocidad real cae dentro de la banda, no
  se sugiere ajuste.
- **Gap**: `velocidad_real - velocidad_meta` (kg/sem).
- **Ajuste sugerido**: `-gap × 1100 kcal/día` (1100 ≈ 7700/7 redondeado), con
  cap en ±300 kcal/día para evitar saltos agresivos.

## Por qué no calculamos TDEE absoluto

MacroFactor estima el TDEE absoluto comparando calorías reportadas contra
cambio de peso. Eso requiere que el paciente registre **todas sus calorías**
con buena precisión. Como nuestro Daily Coach por ahora registra `meal_logs`
con descripción libre (sin kcal exactas), no podemos calcular TDEE real. Lo que
sí podemos hacer es: medir el **resultado** (cambio de peso) contra el
**objetivo**, e ir ajustando.

Esto es menos preciso que MacroFactor pero más robusto: no depende de que el
paciente sea exacto con sus números.

## Condiciones para emitir sugerencia

- Hay ≥ 2 mediciones de peso.
- Las mediciones cubren al menos **7 días** (sino el ruido domina la señal).
- El paciente tiene un plan activo con `total_calories > 0`.
- El paciente tiene `goal` definido.

Si alguna falla, no se muestra sugerencia (devuelve `null`).

## Limitaciones conocidas (v1)

- No considera composición corporal (pliegues, % grasa): un paciente puede
  bajar grasa y subir músculo sin que cambie el peso neto. v2 podría usar Σ6 o
  body_fat_percent.
- No diferencia día entrenamiento vs descanso (eso es L2-T10).
- No considera adherencia: si el paciente registró cero comidas, igual asume
  que cumplió el plan. Versión más fina podría ponderar por adherencia.
- Constante 1100 kcal/día es una aproximación; en pacientes muy pesados o
  muy livianos puede sobre/subestimar.

## Futuro

- v2: usar pliegues + ingesta reportada para estimar TDEE real.
- v3: integrar con `agent_actions` como `suggestion_adaptive` para que el
  Progress Analyst la persista semanalmente.
