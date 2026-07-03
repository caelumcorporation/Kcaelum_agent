// Validaciones de formato reutilizables para feedback inline en los forms.
// No tocan backend; solo dan señal visual en tiempo real.

export type DocumentType = "dni" | "ce" | "passport" | "other";

/** Email con regex básico (un solo `@`, un punto en el dominio). */
export function isValidEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Valida el número de documento según su tipo.
 * Vacío = válido (el documento es opcional); la obligatoriedad la decide el form.
 *   dni      → 8 dígitos
 *   ce       → 9 dígitos
 *   passport → 6 a 12 alfanuméricos
 *   other    → cualquier cosa no vacía
 */
export function isValidDocument(
  type: DocumentType | string | null | undefined,
  value: string | null | undefined,
): boolean {
  const v = (value ?? "").trim();
  if (!v) return true;
  switch (type) {
    case "dni":
      return /^\d{8}$/.test(v);
    case "ce":
      return /^\d{9}$/.test(v);
    case "passport":
      return /^[A-Za-z0-9]{6,12}$/.test(v);
    default:
      return v.length > 0;
  }
}

/** Texto de ayuda con el formato esperado por tipo de documento. */
export function documentHint(
  type: DocumentType | string | null | undefined,
): string {
  switch (type) {
    case "dni":
      return "8 dígitos";
    case "ce":
      return "9 dígitos";
    case "passport":
      return "6 a 12 caracteres alfanuméricos";
    default:
      return "";
  }
}
