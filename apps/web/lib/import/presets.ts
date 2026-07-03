// Presets de mapeo de columnas por plataforma de origen + auto-detección y
// normalizadores de valores. Usado por el importador genérico de pacientes.

export type PatientField =
  | "full_name"
  | "email"
  | "phone"
  | "whatsapp_number"
  | "birth_date"
  | "gender"
  | "initial_weight_kg"
  | "height_cm"
  | "target_weight_kg"
  | "goal"
  | "notes";

export type ImportSource =
  | "almendra"
  | "fitia"
  | "nutrium"
  | "csv_generic"
  | "xlsx_generic"
  | "other";

export type ImportPreset = {
  name: string;
  source: ImportSource;
  // columnaOrigen (label exacto del preset) → campo de paciente.
  columnMap: Record<string, PatientField>;
  // patrones por campo para auto-detectar el header del archivo subido.
  hints: Partial<Record<PatientField, RegExp[]>>;
};

// Campos destino con etiqueta legible (para el selector del paso de mapeo).
export const PATIENT_FIELD_LABELS: Record<PatientField, string> = {
  full_name: "Nombre completo",
  email: "Email",
  phone: "Teléfono",
  whatsapp_number: "WhatsApp",
  birth_date: "Fecha de nacimiento",
  gender: "Sexo",
  initial_weight_kg: "Peso inicial (kg)",
  height_cm: "Altura (cm)",
  target_weight_kg: "Peso objetivo (kg)",
  goal: "Objetivo",
  notes: "Notas",
};

// Hints genéricos reutilizables (es/en).
const GENERIC_HINTS: Partial<Record<PatientField, RegExp[]>> = {
  full_name: [/nombre\s*completo/i, /^nombre/i, /full\s*name/i, /paciente/i],
  email: [/correo/i, /e-?mail/i],
  phone: [/tel[eé]fono/i, /phone/i, /celular/i, /m[oó]vil/i],
  whatsapp_number: [/whatsapp/i, /wsp/i, /wpp/i],
  birth_date: [/nacimiento/i, /birth/i, /f\.?\s*nac/i, /fecha\s*nac/i],
  gender: [/sexo/i, /g[eé]nero/i, /gender/i],
  initial_weight_kg: [/peso\s*inicial/i, /peso\s*\(kg\)/i, /^peso$/i, /weight/i],
  height_cm: [/altura/i, /talla/i, /estatura/i, /height/i],
  target_weight_kg: [/peso\s*objetivo/i, /peso\s*meta/i, /target\s*weight/i],
  goal: [/objetivo/i, /meta/i, /goal/i],
  notes: [/notas?/i, /observaci/i, /comentar/i, /notes/i],
};

export const PRESETS: ImportPreset[] = [
  {
    name: "Almendra",
    source: "almendra",
    columnMap: {
      "Nombre completo": "full_name",
      Email: "email",
      "Teléfono": "phone",
      WhatsApp: "whatsapp_number",
      "Fecha de nacimiento": "birth_date",
      Sexo: "gender",
      "Peso inicial": "initial_weight_kg",
      Altura: "height_cm",
      Objetivo: "goal",
    },
    hints: GENERIC_HINTS,
  },
  {
    name: "Fitia",
    source: "fitia",
    columnMap: {
      Nombre: "full_name",
      Correo: "email",
      Celular: "phone",
      "Fecha de nacimiento": "birth_date",
      Género: "gender",
      Peso: "initial_weight_kg",
      Estatura: "height_cm",
      "Peso meta": "target_weight_kg",
      Objetivo: "goal",
    },
    hints: GENERIC_HINTS,
  },
  {
    name: "Nutrium",
    source: "nutrium",
    columnMap: {
      Name: "full_name",
      Email: "email",
      Phone: "phone",
      "Date of birth": "birth_date",
      Gender: "gender",
      Weight: "initial_weight_kg",
      Height: "height_cm",
      Goal: "goal",
      Notes: "notes",
    },
    hints: GENERIC_HINTS,
  },
  {
    name: "CSV genérico",
    source: "csv_generic",
    columnMap: {},
    hints: GENERIC_HINTS,
  },
  {
    name: "Excel genérico",
    source: "xlsx_generic",
    columnMap: {},
    hints: GENERIC_HINTS,
  },
  {
    name: "Otro",
    source: "other",
    columnMap: {},
    hints: GENERIC_HINTS,
  },
];

export function presetBySource(source: string): ImportPreset | undefined {
  return PRESETS.find((p) => p.source === source);
}

// Dadas las cabeceras del archivo, propone un mapa header→campo combinando el
// columnMap explícito del preset y los hints (regex). El nutri puede ajustarlo.
export function autoDetectMap(
  headers: string[],
  preset: ImportPreset | undefined,
): Record<string, PatientField | ""> {
  const map: Record<string, PatientField | ""> = {};
  const usados = new Set<PatientField>();

  for (const header of headers) {
    const limpio = header.trim();
    let field: PatientField | "" = "";

    // 1) Match exacto contra el columnMap del preset.
    if (preset) {
      const exact = Object.entries(preset.columnMap).find(
        ([col]) => col.toLowerCase() === limpio.toLowerCase(),
      );
      if (exact) field = exact[1];
    }

    // 2) Hints (regex) si aún no hay match.
    if (!field) {
      const hints = preset?.hints ?? GENERIC_HINTS;
      for (const [campo, regexes] of Object.entries(hints) as [
        PatientField,
        RegExp[],
      ][]) {
        if (usados.has(campo)) continue;
        if (regexes.some((re) => re.test(limpio))) {
          field = campo;
          break;
        }
      }
    }

    if (field) usados.add(field);
    map[header] = field;
  }

  return map;
}

// ---------- Normalizadores de valores ----------

export function normGender(raw: unknown): "female" | "male" | "other" | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (!v) return null;
  if (/^(f|fem|femenino|mujer|female|w)/.test(v)) return "female";
  if (/^(m|masc|masculino|hombre|male|h)/.test(v)) return "male";
  return "other";
}

export function normGoal(raw: unknown): string | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (!v) return null;
  if (/(baj|perd|p[eé]rdida|lose|deficit|adelga)/.test(v)) return "lose_weight";
  if (/(m[uú]sculo|masa|gain|volumen|aumenta)/.test(v)) return "gain_muscle";
  if (/(mant|maintain)/.test(v)) return "maintain";
  if (/(salud|health|bienestar)/.test(v)) return "health";
  if (/(deport|sport|rendimiento|atleta)/.test(v)) return "sports";
  return null;
}

export function normNumber(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  // Acepta "70,5" y "70.5".
  const cleaned = String(raw).replace(",", ".").replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

// Devuelve fecha en formato YYYY-MM-DD o null. Acepta DD/MM/YYYY, D-M-YYYY,
// YYYY-MM-DD y serial de Excel.
export function normDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  const v = String(raw).trim();

  // ISO YYYY-MM-DD.
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  // DD/MM/YYYY o DD-MM-YYYY.
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(v);
  if (dmy) {
    const d = dmy[1]!.padStart(2, "0");
    const m = dmy[2]!.padStart(2, "0");
    let y = dmy[3]!;
    if (y.length === 2) y = `20${y}`;
    const dn = Number(d);
    const mn = Number(m);
    if (dn >= 1 && dn <= 31 && mn >= 1 && mn <= 12) return `${y}-${m}-${d}`;
  }

  return null;
}

export function cleanText(raw: unknown, max = 2000): string | null {
  if (raw == null) return null;
  const v = String(raw).trim();
  if (!v) return null;
  return v.slice(0, max);
}
