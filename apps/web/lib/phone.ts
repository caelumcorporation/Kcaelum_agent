import { parsePhoneNumberFromString } from "libphonenumber-js";

// Validación y formato de teléfonos en formato E.164 (con prefijo +país).
// Lo usan el <PhoneInput /> y las validaciones inline de los forms.

export function isPhoneValid(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.isValid() ?? false;
}

export function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return "";
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.formatInternational() ?? phone;
}
