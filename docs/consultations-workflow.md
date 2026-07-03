# Workflow de consulta

Flujo de atención de una consulta, desde que el nutri la inicia hasta que la
finaliza. Migración: `0032_consultations.sql`.

## Tipos de consulta (`consultation_type`)

- **virtual** — videollamada con app vinculada (`video_app`: meet/zoom/whereby/jitsi).
- **presencial** — en sede (`location_id` → `professional_locations`).
- **domicilio** — visita al paciente (`domicile_address`).
- **cuestionario** — asincrónica, vía link de onboarding.

## Estados (`consultation_status`)

`draft` → `in_progress` → `completed` (o `cancelled`).

## Iniciar consulta

Desde la ficha del paciente, botón **▶ Iniciar consulta** (siempre disponible,
ad-hoc o agendada). Abre el modal `StartConsultationModal`
(`components/dashboard/consultations/start-consultation-modal.tsx`) con 4 type
cards en grid 2×2 y un formulario contextual según tipo. El server action
`startConsultation` (`app/(dashboard)/dashboard/consultations/actions.ts`) crea
la fila e inicia el cronómetro (`started_at`), redirigiendo a la pantalla en
curso.

## Pantalla "Consulta en curso"

`app/(dashboard)/dashboard/consultations/[id]/page.tsx` →
`ConsultationWorkspace` (client). Topbar sticky con timer en vivo, "Guardar y
pausar" y "Finalizar consulta". Layout `1fr / 320px` (main + sidebar de
contexto). **Stepper horizontal de 5 pasos** (clickeables, no lineal estricto):

1. **Anamnesis** — relato de la semana, chips de síntomas, slider de
   cumplimiento 0-100 %, cambios en medicación. (`saveAnamnesis`)
2. **Mediciones** — reutiliza `<AnthropometryFields>`. Permite "Saltar este
   paso". (`saveConsultationMeasurement` → inserta en `measurements`)
3. **Plan** — muestra el plan vigente con CTAs "Ajustar plan actual" / "Crear
   nuevo plan".
4. **Pago** — ¿Cobraste? Sí / No (bono prepago) / Sí, pero después. Monto +
   método (lee `professionals.accepted_payment_methods`), monto sugerido desde
   `consultation_pricing`. Crea registro en `payments`.
   (`recordConsultationPayment`)
5. **Próxima cita** — quick options +15 / +30 días o fecha custom. Crea una
   `appointments` y guarda `next_appointment_id`. (`scheduleNextConsultation`)

El progreso se guarda en `consultations.steps_completed` (jsonb).

## Finalizar

`finalizeConsultation` marca `status='completed'`, `completed_at`, y notifica al
paciente por WhatsApp (vía Daily Coach, fire-and-forget) con un resumen.

## Decisión de diseño

"Iniciar consulta" es la acción **primaria** de la ficha y no depende de una
cita previa: la consulta puede ser ad-hoc. La cita (appointments) y la consulta
(consultations) son entidades separadas — una consulta puede o no derivar en
una próxima cita.
