-- 0082_professional_phone_consolidate.sql
-- Consolidación de teléfono del profesional: el form del perfil fusionó los dos
-- campos "Teléfono" y "WhatsApp" en uno solo (whatsapp_number, formato E.164).
-- La columna `phone` queda DEPRECADA (NO se elimina, por compatibilidad), pero
-- el form ya no la escribe.
--
-- Migración one-time: copia `phone` -> `whatsapp_number` para los profesionales
-- que tenían número en `phone` pero no en `whatsapp_number`, así no pierden el
-- contacto al dejar de editarse `phone`.
--
-- Idempotente: solo afecta filas con whatsapp_number NULL/vacío y phone no vacío.

update public.professionals
set whatsapp_number = phone
where (whatsapp_number is null or btrim(whatsapp_number) = '')
  and phone is not null
  and btrim(phone) <> '';
