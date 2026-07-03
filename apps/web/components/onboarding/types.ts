// Tipos compartidos del onboarding asincrónico (Etapa 8).
//
// La forma EXACTA de `sections` viene del jsonb sembrado por la migración 0030:
// un arreglo de pasos, cada uno con id/title/estimated_minutes/fields[].
// Cada field tiene key/label/type y, según el type, options/min/max.

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "chips"
  | "slider"
  | "radio_cards"
  | "radio";

export type OnboardingField = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  min?: number;
  max?: number;
};

export type OnboardingSection = {
  id: string;
  title: string;
  estimated_minutes?: number;
  fields: OnboardingField[];
};

// Valor de una respuesta individual. chips → string[]; el resto → string/number.
export type ResponseValue = string | number | string[] | null;

// Mapa key → value. Anidado por sección no es necesario: las keys son únicas
// dentro del cuestionario sembrado, así que un mapa plano alcanza.
export type ResponsesMap = Record<string, ResponseValue>;

// Resultado del RPC get_onboarding_by_token (una sola fila).
export type OnboardingByToken = {
  response_id: string;
  status: "sent" | "in_progress" | "completed" | "expired";
  responses: ResponsesMap | null;
  steps_completed: number;
  total_steps: number;
  sections: OnboardingSection[] | null;
  template_name: string | null;
  brand_name: string | null;
  logo_url: string | null;
  accent_color: string | null;
  display_font: string | null;
  full_name: string | null;
};

// ── Narrowing seguro de un jsonb desconocido a OnboardingSection[] ──────
// El RPC devuelve `sections` como jsonb; lo validamos en runtime para no usar
// `any` y respetar noUncheckedIndexedAccess.
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const FIELD_TYPES: ReadonlySet<string> = new Set<FieldType>([
  "text",
  "textarea",
  "number",
  "select",
  "chips",
  "slider",
  "radio_cards",
  "radio",
]);

function parseField(raw: unknown): OnboardingField | null {
  if (!isRecord(raw)) return null;
  const { key, label, type } = raw;
  if (typeof key !== "string" || typeof label !== "string") return null;
  const fieldType: FieldType =
    typeof type === "string" && FIELD_TYPES.has(type)
      ? (type as FieldType)
      : "text";

  const options =
    Array.isArray(raw.options) &&
    raw.options.every((o): o is string => typeof o === "string")
      ? raw.options
      : undefined;

  const min = typeof raw.min === "number" ? raw.min : undefined;
  const max = typeof raw.max === "number" ? raw.max : undefined;

  return { key, label, type: fieldType, options, min, max };
}

export function parseSections(raw: unknown): OnboardingSection[] {
  if (!Array.isArray(raw)) return [];
  const sections: OnboardingSection[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const { id, title } = item;
    if (typeof id !== "string" || typeof title !== "string") continue;
    const estimated_minutes =
      typeof item.estimated_minutes === "number"
        ? item.estimated_minutes
        : undefined;
    const fields = Array.isArray(item.fields)
      ? item.fields
          .map(parseField)
          .filter((f): f is OnboardingField => f !== null)
      : [];
    sections.push({ id, title, estimated_minutes, fields });
  }
  return sections;
}

// Narrowing del jsonb `responses` a ResponsesMap.
export function parseResponses(raw: unknown): ResponsesMap {
  if (!isRecord(raw)) return {};
  const out: ResponsesMap = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" || typeof v === "number") {
      out[k] = v;
    } else if (
      Array.isArray(v) &&
      v.every((x): x is string => typeof x === "string")
    ) {
      out[k] = v;
    }
  }
  return out;
}

// Etiquetas en castellano para opciones conocidas (heredadas de patient-form).
export const OPTION_LABELS: Record<string, string> = {
  // gender
  female: "Femenino",
  male: "Masculino",
  other: "Otro / prefiere no decir",
  // goal
  lose_weight: "Bajar de peso",
  gain_muscle: "Ganar músculo",
  maintain: "Mantener",
  health: "Salud general",
  sports: "Deporte / rendimiento",
};

export function optionLabel(value: string): string {
  return OPTION_LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}
