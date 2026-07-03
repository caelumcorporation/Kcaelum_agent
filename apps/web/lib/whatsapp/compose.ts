// Helpers para el modo "copy" de WhatsApp: sin Meta Business API, generamos
// links wa.me y resolvemos plantillas con variables {{...}}.

// Normaliza un teléfono a solo dígitos con código de país. Perú por defecto:
// un número local de 9 dígitos que empieza por 9 se prefija con 51.
export function normalizePhone(phone: string): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 9 && digits.startsWith("9")) {
    digits = `51${digits}`;
  }
  return digits;
}

// Genera https://wa.me/<phone>?text=<encoded>. Si no hay teléfono válido,
// devuelve un link de "enviar a cualquiera" con el texto pre-cargado.
export function composeWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizePhone(phone);
  const text = encodeURIComponent(message ?? "");
  return normalized
    ? `https://wa.me/${normalized}?text=${text}`
    : `https://wa.me/?text=${text}`;
}

// Reemplaza {{variable}} en el cuerpo de una plantilla. Las variables sin
// valor se dejan vacías (no se imprime el {{...}} crudo).
export function applyTemplate(
  templateBody: string,
  vars: Record<string, string | null | undefined>,
): string {
  return (templateBody ?? "").replace(
    /\{\{\s*([\w.]+)\s*\}\}/g,
    (_match, key: string) => {
      const value = vars[key];
      return value == null ? "" : String(value);
    },
  );
}
