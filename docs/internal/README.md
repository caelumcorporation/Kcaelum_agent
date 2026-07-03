# docs/internal — prompts y artefactos de proceso

Aquí viven los **prompts maestros** que se usaron para guiar a Claude Code en
las distintas sesiones de construcción del repo. NO son documentación del
producto; son input del proceso, conservados como referencia histórica para
saber qué se le pidió a la herramienta en cada etapa.

## Inventario

- `PROMPT-MAESTRO-claude-code.md` — el prompt fundacional (Pasos 1-7) para
  hacer el repo autocontenido.
- `PROMPT-modo-autonomo.md` + `PROMPT-modo-autonomo-2.md` — los dos lotes
  largos en modo autónomo (Bloque A-G del backlog).
- `PROMPT-cableado-daily-coach.md` — wiring del DailyCoachClient desde el
  dashboard.
- `PROMPT-enviar-plan-wsp.md` — activar el botón "Enviar plan por WhatsApp".
- `PROMPT-armador-1-calculadora.md` — Etapa 1 del armador (calculadora de
  requerimientos).
- `PROMPT-pdf-premium.md` — rediseño del PDF al estilo editorial + branding
  por nutri.
- `PROMPT-migrar-antropometria-html.md` — extender antropometría con tablas
  del HTML clínico (percentiles, ICC/ICT, ISAK).
- `PROMPT-landing-copy.md` — reposicionar el copy de la landing.
- `PROMPT-settings-slug.md` — mensaje amistoso cuando el slug está en uso.

## Para qué sirven

- Trazabilidad: si un commit dice "según PROMPT-X", podés ir al prompt y
  entender qué se pidió exactamente vs qué se entregó.
- Onboarding de futuros colaboradores: ver cómo se le habla a Claude Code
  para resultados consistentes en este repo.
- Reuso: los prompts del modo autónomo son plantillas reutilizables para
  futuras tandas grandes de trabajo.
