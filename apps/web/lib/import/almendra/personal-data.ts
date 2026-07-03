// ============================================================
// Parser de la sección "Datos Personales" de Almendra.
//
// Al copiar el formulario de datos personales de Almendra, el portapapeles
// entrega pares "Etiqueta: valor" en líneas sueltas. Este parser los normaliza
// y mapea a columnas reales de public.patients (verificadas contra las
// migraciones 0001 + 0061). Campos sin columna dedicada (país de residencia)
// se exponen aparte para que la action los guarde como nota.
// ============================================================

import {
  type ParseResult,
  normalizeLabel,
  splitLines,
  splitKeyValue,
  stripParenSuffix,
  parseDdMmYyyy,
} from "./types";

export type Gender = "male" | "female" | "other";
export type CivilStatus =
  | "soltero"
  | "casado"
  | "conviviente"
  | "divorciado"
  | "viudo"
  | "otro";
export type DocumentType = "dni" | "ce" | "passport" | "other";

// Solo columnas que SÍ existen en public.patients (whitelist de escritura).
export type ParsedPersonalData = {
  full_name?: string;
  gender?: Gender;
  birth_date?: string; // ISO YYYY-MM-DD
  civil_status?: CivilStatus;
  document_number?: string;
  document_type?: DocumentType;
  occupation?: string;
  whatsapp_number?: string;
  email?: string;
  // Sin columna dedicada en patients → la action lo guarda como nota.
  country?: string;
};

// Etiqueta normalizada de Almendra → clave interna que sabemos manejar.
type FieldKey =
  | "nombre"
  | "apellido"
  | "sexo"
  | "fecha_nacimiento"
  | "estado_civil"
  | "documento"
  | "ocupacion"
  | "pais"
  | "telefono"
  | "email";

const LABEL_MAP: Record<string, FieldKey> = {
  nombre: "nombre",
  nombres: "nombre",
  apellido: "apellido",
  apellidos: "apellido",
  sexo: "sexo",
  genero: "sexo",
  "fecha de nacimiento": "fecha_nacimiento",
  "f. nacimiento": "fecha_nacimiento",
  nacimiento: "fecha_nacimiento",
  "estado civil": "estado_civil",
  documento: "documento",
  "documento de identidad": "documento",
  dni: "documento",
  ocupacion: "ocupacion",
  profesion: "ocupacion",
  "pais de residencia": "pais",
  pais: "pais",
  telefono: "telefono",
  celular: "telefono",
  movil: "telefono",
  whatsapp: "telefono",
  email: "email",
  correo: "email",
  "correo electronico": "email",
};

function mapGender(raw: string): Gender | null {
  const v = normalizeLabel(raw);
  if (/^(hombre|masculino|varon|m)$/.test(v)) return "male";
  if (/^(mujer|femenino|f)$/.test(v)) return "female";
  if (v === "") return null;
  return "other";
}

function mapCivilStatus(raw: string): CivilStatus | null {
  const v = normalizeLabel(raw);
  if (v.startsWith("solter")) return "soltero";
  if (v.startsWith("casad")) return "casado";
  if (v.startsWith("convivien") || v.startsWith("union")) return "conviviente";
  if (v.startsWith("divorciad") || v.startsWith("separad")) return "divorciado";
  if (v.startsWith("viud")) return "viudo";
  if (v === "") return null;
  return "otro";
}

// Clasifica el documento por su forma: 8 dígitos → DNI peruano, 9 dígitos →
// carné de extranjería, alfanumérico → pasaporte. Solo dígitos cuenta.
function classifyDocument(raw: string): {
  number: string;
  type: DocumentType;
} | null {
  const cleaned = raw.replace(/[\s.\-]/g, "").trim();
  if (cleaned === "") return null;
  if (/^\d{8}$/.test(cleaned)) return { number: cleaned, type: "dni" };
  if (/^\d{9}$/.test(cleaned)) return { number: cleaned, type: "ce" };
  if (/^[a-zA-Z0-9]+$/.test(cleaned))
    return { number: cleaned, type: "passport" };
  return { number: cleaned, type: "other" };
}

// Normaliza a algo cercano a E.164: conserva un "+" inicial y los dígitos.
// "+51 993656792" → "+51993656792". Si no trae "+" y son 9 dígitos que
// empiezan en 9 (móvil peruano), antepone el prefijo +51.
function normalizePhone(raw: string): string | null {
  const trimmed = stripParenSuffix(raw).trim();
  if (trimmed === "") return null;
  const hasPlus = trimmed.trimStart().startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits === "") return null;
  if (hasPlus) return `+${digits}`;
  if (/^9\d{8}$/.test(digits)) return `+51${digits}`;
  return digits;
}

export function parse(rawText: string): ParseResult<ParsedPersonalData> {
  const lines = splitLines(rawText);
  if (lines.length === 0) {
    return {
      ok: false,
      error: "Pega primero los datos personales copiados de Almendra.",
    };
  }

  const parsed: ParsedPersonalData = {};
  const warnings: string[] = [];
  const ignoredLines: string[] = [];

  let nombre = "";
  let apellido = "";

  for (const line of lines) {
    const kv = splitKeyValue(line);
    if (!kv) {
      ignoredLines.push(line);
      continue;
    }
    const [rawKey, rawValue] = kv;
    const field = LABEL_MAP[normalizeLabel(rawKey)];
    const value = stripParenSuffix(rawValue);
    if (!field || value === "") {
      if (!field) ignoredLines.push(line);
      continue;
    }

    switch (field) {
      case "nombre":
        nombre = value;
        break;
      case "apellido":
        apellido = value;
        break;
      case "sexo": {
        const g = mapGender(value);
        if (g) parsed.gender = g;
        break;
      }
      case "fecha_nacimiento": {
        const iso = parseDdMmYyyy(rawValue);
        if (iso) parsed.birth_date = iso;
        else
          warnings.push(
            `Fecha de nacimiento "${value}" no tiene formato DD/MM/AAAA; se omitió.`,
          );
        break;
      }
      case "estado_civil": {
        const cs = mapCivilStatus(value);
        if (cs) parsed.civil_status = cs;
        break;
      }
      case "documento": {
        const doc = classifyDocument(value);
        if (doc) {
          parsed.document_number = doc.number;
          parsed.document_type = doc.type;
        }
        break;
      }
      case "ocupacion":
        parsed.occupation = value;
        break;
      case "pais":
        parsed.country = value;
        break;
      case "telefono": {
        const phone = normalizePhone(rawValue);
        if (phone) parsed.whatsapp_number = phone;
        break;
      }
      case "email":
        parsed.email = value.toLowerCase();
        break;
    }
  }

  const fullName = [nombre, apellido].filter((s) => s !== "").join(" ").trim();
  if (fullName !== "") parsed.full_name = fullName;

  // Warnings de campos esperados ausentes (no bloquean, solo informan).
  if (!parsed.full_name) warnings.push("No se detectó Nombre/Apellido.");
  if (!parsed.gender) warnings.push("No se detectó Sexo.");
  if (!parsed.email) warnings.push("No se detectó Email.");

  const detected = Object.keys(parsed).length;
  if (detected === 0) {
    return {
      ok: false,
      error:
        "No se detectó ningún campo conocido. Copia el bloque de datos personales (Nombre, Apellido, Sexo, etc.).",
    };
  }

  return { ok: true, parsed, warnings, ignoredLines };
}
