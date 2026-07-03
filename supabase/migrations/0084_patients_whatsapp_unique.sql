-- 0084_patients_whatsapp_unique.sql
-- Constraint suave contra pacientes duplicados (C1).
--
-- Índice único parcial: previene 2 pacientes ACTIVOS (archived_at IS NULL) con
-- el mismo WhatsApp para el mismo profesional. Los archivados quedan exentos,
-- de modo que archivar un paciente permite volver a crearlo con el mismo número.
--
-- Aditiva y no destructiva. Si ya existen duplicados activos, la creación del
-- índice fallará: correr primero la query informativa del bloque 3 y limpiar a
-- mano antes de aplicar esta migración.

create unique index if not exists patients_professional_whatsapp_unique
  on public.patients (professional_id, whatsapp_number)
  where archived_at is null and whatsapp_number is not null;
