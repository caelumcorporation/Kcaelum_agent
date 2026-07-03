// Helper para convertir errores crudos de Supabase/Postgres en mensajes
// amistosos en castellano. Patrón seguido en updateProfile (slug).
//
// Si el código es desconocido, loguea el error real y devuelve un genérico.

type DbErrorLike = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
} | null;

export function friendlyDbError(
  error: DbErrorLike,
  context: string,
): string {
  if (!error) return "Ocurrió un error inesperado.";

  const code = error.code ?? "";
  const msg = error.message ?? "";

  // unique_violation
  if (code === "23505") {
    // El message típico es: 'duplicate key value violates unique constraint "..."'
    if (msg.includes("email")) {
      return `Ya existe ${context} con ese correo. Verifica el dato.`;
    }
    if (msg.includes("slug")) {
      return "Ese enlace público ya está en uso. Elige otro.";
    }
    if (msg.includes("whatsapp")) {
      return `Ya existe ${context} con ese número de WhatsApp.`;
    }
    return `Ya existe ${context} con esos datos. Verifica antes de continuar.`;
  }

  // foreign_key_violation
  if (code === "23503") {
    return "Referencia inválida: el registro al que apuntas no existe.";
  }

  // not_null_violation
  if (code === "23502") {
    return "Falta completar un campo obligatorio.";
  }

  // check_violation
  if (code === "23514") {
    return "Uno de los valores está fuera del rango permitido.";
  }

  // string_data_right_truncation
  if (code === "22001") {
    return "Uno de los textos es demasiado largo.";
  }

  // invalid input syntax
  if (code === "22P02") {
    return "Uno de los valores tiene un formato inválido.";
  }

  // Fallback: loguear y devolver genérico.
  console.error(`[${context}] DB error`, { code, msg, details: error.details });
  return `No se pudo guardar ${context}. Inténtalo de nuevo.`;
}
