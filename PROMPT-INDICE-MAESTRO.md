# Índice maestro de lotes pendientes — Plataforma Nutri

> **Para qué sirve este archivo:** ya tienes 7 archivos PROMPT separados listos
> para pasar a Claude Code, pero algunos dependen entre sí y otros se pueden
> correr en paralelo. Este índice te dice **en qué orden ejecutarlos**, qué
> tienes que tener configurado antes, y cuál es el único bloque que falta
> documentar (datos de estilo de vida).
>
> Este archivo NO se le pasa a Claude Code — es solo tu mapa de ruta.

---

## Mapa rápido

| # | Lote | Archivo | Estima CC | Depende de | Prerequisitos manuales |
|---|---|---|---|---|---|
| 1 | UX del wizard de consulta + plan builder + deportistas | `PROMPT-consulta-9-fixes.md` (25 bloques) | ~7h | — | Nada |
| 2 | Form de paciente: separar crear/editar + teléfono internacional + DNI + validaciones inline + autoguardado | `PROMPT-mejoras-ux-form-paciente.md` | 2-2.5h | — | Nada |
| 3 | Paridad Almendra LATAM: bases multi-país + cuentas vinculadas (Google/Zoom/PayPal) + % grasa configurable + FFQ + ISAK + PayPal + API Keys | `PROMPT-almendra-latam.md` | 4-5h | — | Google Cloud Console (OAuth + Calendar API), Zoom Marketplace, PayPal Developer. Pegar las 6 env vars en Vercel. |
| 4 | Almendra UX power: lista mejorada + widgets home + galería + campos propios + Meet auto-open + equivalencias custom | `PROMPT-almendra-ux-power.md` | 4-5h | Lote 3 (necesita OAuth Google ya implementado para Meet) | Nada extra (heredados del 3) |
| 5 | Calendario + Google sync bidireccional | `PROMPT-calendario-google-sync.md` | 5.5-6.5h | Lote 3 (OAuth Google) | Scope `calendar` ya marcado en Google Cloud |
| 6 | Pulido UX final: tooltips + skeletons + toasts + confirmaciones + atajos teclado | `PROMPT-pulido-ux-final.md` | 3h | — (puede ir al final) | Nada |
| 7 | Handoff Fase 2: los 10 bloques grandes documentados en `handoff-completo-2026-06-23.md` | `PROMPT-handoff-fase2-pendientes.md` | 5-6h | — | Lectura previa de los reportes mencionados |

**Total CC**: ~31-39 horas autónomas si se ejecuta todo. Separa por sesiones y revisa entre lote y lote.

---

## Dependencias visualizadas

```
                  ┌──────────────────────────────┐
                  │ Lote 1 — consulta + plan +   │
                  │         deportistas (indep)  │
                  └──────────────────────────────┘

                  ┌──────────────────────────────┐
                  │ Lote 2 — form paciente (indep)│
                  └──────────────────────────────┘

                  ┌──────────────────────────────┐
                  │ Lote 3 — Almendra LATAM      │
                  │ (OAuth + multi-país + FFQ)   │
                  └──────────────┬───────────────┘
                                 │
                ┌────────────────┼────────────────┐
                ▼                                 ▼
   ┌──────────────────────┐         ┌──────────────────────┐
   │ Lote 4 — UX power    │         │ Lote 5 — Calendario  │
   │ (necesita Meet)      │         │   + Google sync      │
   └──────────────────────┘         └──────────────────────┘

                  ┌──────────────────────────────┐
                  │ Lote 6 — Pulido UX (indep)   │
                  └──────────────────────────────┘

                  ┌──────────────────────────────┐
                  │ Lote 7 — Handoff Fase 2      │
                  │         (refactor cuidadoso) │
                  └──────────────────────────────┘
```

**Independientes (puedes lanzarlos en cualquier orden):** 1, 2, 3, 6, 7.
**Con dependencia dura:** 4 y 5 requieren que el 3 esté hecho (OAuth Google).

---

## Orden recomendado de ejecución

Pensado para que veas valor rápido y para que las dependencias caigan en su sitio:

1. **Lote 2 — form de paciente** (2-2.5h). Es el cambio que más vas a notar todos los días + libera la complejidad del form actual. Bajo riesgo.
2. **Lote 1 — consulta + plan + deportistas** (7h). Cierra las 25 correcciones acumuladas. Después de esto el flow de consulta queda limpio.
3. **Lote 3 — Almendra LATAM** (4-5h). Abre la puerta a competir en LATAM y desbloquea 4 y 5. **Antes de lanzar**, configura las env vars de Google/Zoom/PayPal en Vercel.
4. **Lote 4 — Almendra UX power** (4-5h). Widgets, galería, campos custom — diferenciación visible para el nutri.
5. **Lote 5 — Calendario + Google sync** (5.5-6.5h). Cierra la integración con Google Calendar.
6. **Lote 6 — Pulido UX** (3h). Capa final de calidad percibida (tooltips, skeletons, toasts). Mejor al final, sobre la versión "estable".
7. **Lote 7 — Handoff Fase 2** (5-6h). Refactor profundo, lo dejas para cuando tengas día limpio.

**Atajo si quieres ganancia rápida en 1 día:** Lote 2 + Lote 6 (5-5.5h total, ambos low-risk, ambos visibles para el nutri).

---

## Bloque faltante: datos de estilo de vida

Esto sí se traspapeló — está en la lista de prioridades (screenshot MEDIA) pero no llegó a ningún PROMPT. Te dejo el spec listo para que lo agregues al final del `PROMPT-mejoras-ux-form-paciente.md` (después del Bloque B) **o** lo corras como PROMPT independiente.

### Bloque B.5 (sugerido) — Datos de estilo de vida en form de edición

#### B.5.1 Migración 0052

`supabase/migrations/0052_patient_lifestyle_fields.sql`:

```sql
-- Datos de estilo de vida y antecedentes familiares
alter table public.patients
  add column if not exists blood_type text
    check (blood_type in (
      'O+','O-','A+','A-','B+','B-','AB+','AB-','desconocido'
    )),
  add column if not exists previous_surgeries jsonb default '[]'::jsonb,
    -- formato: [{ "name": "Apendicectomía", "year": 2018 }, ...]
  add column if not exists family_history jsonb default '{}'::jsonb,
    -- formato: { "diabetes": true, "hipertension": false, "cancer": true,
    --            "obesidad": false, "tiroides": false, "otro": "..." }
  add column if not exists is_pregnant boolean default false,
  add column if not exists is_breastfeeding boolean default false,
  add column if not exists pregnancy_weeks int,
  add column if not exists last_menstrual_period date;

-- Constraint: si is_pregnant es true, pregnancy_weeks debe estar entre 1 y 42
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'patients_pregnancy_weeks_valid'
  ) then
    alter table public.patients
      add constraint patients_pregnancy_weeks_valid
      check (
        is_pregnant = false
        or (pregnancy_weeks is null or pregnancy_weeks between 1 and 42)
      );
  end if;
end $$;
```

#### B.5.2 UI en el form de EDICIÓN del paciente

Agregar al `<PatientForm />` (el completo, no el mínimo de creación) una nueva sección colapsable **"Estilo de vida y antecedentes"**:

- **Grupo sanguíneo** (Select v8): O+ · O- · A+ · A- · B+ · B- · AB+ · AB- · Desconocido.
- **Cirugías previas** (textarea estructurada con repeater):
  - Cada fila: nombre de la cirugía + año (opcional).
  - Botón "+ agregar otra".
  - Guarda como array JSON en `previous_surgeries`.
- **Historia familiar** (checkboxes en grid 2 columnas):
  - Diabetes (madre/padre/abuelos).
  - Hipertensión.
  - Cáncer.
  - Obesidad.
  - Tiroides.
  - Otro (textarea libre).
  - Guarda como objeto JSON en `family_history`.
- **Si `gender = 'female'`**, mostrar sub-sección **"Salud reproductiva"**:
  - Toggle **¿Embarazo actual?** → si Sí: input `pregnancy_weeks` (semanas).
  - Toggle **¿Lactancia actual?**.
  - Fecha de la última menstruación (date input opcional).

#### B.5.3 Mostrar en ficha clínica

En `/dashboard/patients/[id]/clinical`, agregar card **"Antecedentes y estilo de vida"** con:

- Grupo sanguíneo.
- Cirugías previas (lista).
- Historia familiar (chips de las condiciones marcadas).
- Si embarazada: banner azul "Embarazo: semana X" en el header del paciente (similar al badge "DEPORTISTA").
- Si lactancia: chip "Lactancia activa".

#### B.5.4 Validación clínica del plan builder (conexión con Bloque 21 del Lote 1)

Si `is_pregnant = true`:
- En el plan builder, marcar advertencia "Paciente embarazada — requiere rangos especiales".
- Ajustar rangos de validación (kcal +300-500 según trimestre, folato ≥600µg, hierro ≥27mg).

Si `is_breastfeeding = true`:
- Advertencia "Paciente en lactancia — requiere rangos especiales".
- Ajustar rangos (kcal +500, calcio ≥1000mg).

Commit: `feat(patients): datos de estilo de vida (grupo sanguíneo + cirugías + historia familiar + embarazo/lactancia) + validación clínica especial`.

---

## Pre-flight checklist antes de cada lote

Antes de pasar cualquier PROMPT a Claude Code:

1. **Árbol limpio**: `git status -s` no devuelve nada (si hay cambios, commitéalos o stashéalos).
2. **No hay otro CC corriendo** en este repo (verificalo en otra terminal).
3. **Branch correcto**: estás en `main` (o en la feature branch que toca).
4. **Build verde local**: corre `pnpm typecheck && pnpm lint` antes de lanzar — si está roja, repáralo antes.
5. **Backup de la BD** si el lote tiene migración no trivial (los lotes 3 y 5 sí).
6. **Env vars seteadas** según la columna "Prerequisitos manuales" de la tabla.
7. **Lee el reporte del lote anterior** si existe (`docs/reports/*.md`) — a veces Claude Code reportó pendientes que conviene cerrar antes de seguir.

---

## Cómo aplicar las migraciones después de cada lote

Recuerda que Claude Code **NO aplica migraciones por ti** (solo las crea). Después de cada lote con migración:

1. Abre Supabase → SQL Editor.
2. Pega el contenido del archivo `supabase/migrations/00XX_*.sql` nuevo.
3. Ejecuta.
4. Verifica con un `select` rápido en la(s) tabla(s) afectada(s) que las columnas/tablas nuevas existen.
5. Push a main → espera deploy Vercel → smoke test.

Migraciones nuevas que crea cada lote (numeración tentativa, ajustar al estado real del repo):

- Lote 2 (form paciente): `0051_patient_new_fields.sql`.
- Lote 2 + Bloque B.5 (estilo de vida): `0052_patient_lifestyle_fields.sql`.
- Lote 3 (Almendra LATAM): `0054`, `0055-0060` (seeds opcionales), `0061`, `0062`, `0063`, `0064`, `0065`.
- Lote 4 (UX power): `0066`, `0067`, `0068`, `0069`.
- Lote 5 (Calendario): según lo que defina el PROMPT.

⚠️ Si Claude Code numera distinto porque ya hay migraciones nuevas en el repo, deja que él decida el número correlativo — no fuerces tú.

---

## Si quieres priorizar AHORA mismo

Mi recomendación, considerando que tienes ganas de cerrar deuda visible:

**Esta semana**:
- Lunes-martes: Lote 2 (form paciente, 2-2.5h) + aplicar migración 0051 + smoke test.
- Miércoles-jueves: Lote 1 (consulta + plan + deportistas, 7h) — el más grande pero el que más mueve la aguja UX.
- Viernes: Lote 6 (pulido UX, 3h) para cerrar la semana con la sensación de "todo se siente más pulido".

**Próxima semana**:
- Configurar Google Cloud + Zoom + PayPal (~1h tuyo).
- Lote 3 (Almendra LATAM).
- Después decide si vas con 4 (visible al nutri) o 5 (calendario, infra pesada).

**Cuando tengas día limpio sin reuniones**:
- Lote 7 (handoff fase 2). Refactor profundo, mejor sin interrupciones.

---

## TL;DR

- 6 archivos PROMPT ya armados + 1 bloque faltante (estilo de vida) documentado arriba.
- Lotes 4 y 5 dependen del 3 (OAuth Google).
- El resto son independientes — puedes elegir orden por valor percibido.
- **Empieza por el Lote 2**: low-risk, high-impact, te quita el dolor del form de paciente.
