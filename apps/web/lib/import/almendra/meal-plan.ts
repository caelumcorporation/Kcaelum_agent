// ============================================================
// Parser del "Plan alimenticio vigente" de Almendra.
//
// Al copiar la grilla de un plan, Almendra entrega texto plano: cabeceras de
// comida (con hora opcional entre paréntesis) seguidas de ítems con viñeta.
//
//   Desayuno (7:00 am)
//   - 2 tostadas de pan integral
//   - 1 huevo revuelto
//
// El parser detecta comidas por su nombre (mapeado a los meal_type reales de
// public.meals), extrae la hora y los ítems. El parseo de cantidad/unidad/
// alimento es best-effort y solo alimenta el preview: en la BD el plan se
// guarda como texto descriptivo (NO se matchea contra el catálogo — eso es
// Fase 3). Por eso meals.description recibe la lista de ítems crudos.
// ============================================================

import { type ParseResult, parseFirstNumber } from "./types";

// Los 6 meal_type válidos de public.meals (migración 0001).
export type MealType =
  | "breakfast"
  | "morning_snack"
  | "lunch"
  | "afternoon_snack"
  | "dinner"
  | "evening_snack";

export type ParsedMealItem = {
  raw: string;
  quantity?: number;
  unit?: string;
  food?: string;
};

export type ParsedMeal = {
  meal_type: MealType;
  name: string; // nombre original de la cabecera, ej. "Desayuno"
  time?: string; // hora extraída del paréntesis, ej. "7:00 am"
  items: ParsedMealItem[];
  description: string; // "- item1\n- item2" listo para meals.description
};

export type ParsedMealPlan = {
  meals: ParsedMeal[];
};

function normalize(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Mapea el nombre normalizado de una cabecera a un meal_type. El orden importa:
// los compuestos ("media manana"/"media tarde") se evalúan antes que los
// genéricos para no confundirlos.
function matchMealType(name: string): MealType | null {
  const n = normalize(name);
  if (n.includes("desayuno")) return "breakfast";
  if (n.includes("media manana") || n.includes("media-manana"))
    return "morning_snack";
  if (n.includes("media tarde") || n.includes("media-tarde"))
    return "afternoon_snack";
  if (n.includes("merienda") || n.includes("lonche")) return "afternoon_snack";
  if (n.includes("almuerzo") || n.includes("comida")) return "lunch";
  if (
    n.includes("antes de dormir") ||
    n.includes("recena") ||
    n.includes("nocturn") ||
    n.includes("antes de acostar")
  )
    return "evening_snack";
  if (n.includes("cena")) return "dinner";
  // "refrigerio"/"snack" sin franja explícita → no se asume franja horaria.
  return null;
}

const ITEM_BULLET = /^[-•*·]\s*/;
const UNIT_WORDS =
  "g|gr|grs|gramos|kg|ml|l|lt|taza|tazas|cucharada|cucharadas|cucharadita|cucharaditas|cda|cdas|cdta|cdtas|unidad|unidades|und|u|porcion|porciones|rebanada|rebanadas|pieza|piezas|vaso|vasos|lata|latas|filete|filetes";
const ITEM_QTY = new RegExp(
  `^(\\d+(?:[.,]\\d+)?)\\s*(${UNIT_WORDS})?\\b\\.?\\s*(.*)$`,
  "i",
);

// Best-effort: separa "150g pechuga pollo" en {qty:150, unit:"g", food:"…"}.
// Si no hay número inicial, deja todo como `food` sin cantidad.
function parseItem(rawLine: string): ParsedMealItem {
  const raw = rawLine.replace(ITEM_BULLET, "").trim();
  const m = raw.match(ITEM_QTY);
  if (m && m[1]) {
    const quantity = parseFirstNumber(m[1]) ?? undefined;
    const unit = m[2] ? m[2].toLowerCase() : undefined;
    const food = (m[3] ?? "").trim() || undefined;
    // Si no quedó alimento (ej. la línea era solo "2"), trátalo como crudo.
    if (food) return { raw, quantity, unit, food };
  }
  return { raw, food: raw };
}

// Separa una cabecera "Desayuno (7:00 am)" en nombre + hora.
function splitHeader(line: string): { name: string; time?: string } {
  const m = line.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (m && m[1]) {
    const time = (m[2] ?? "").trim();
    return { name: m[1].trim(), time: time || undefined };
  }
  return { name: line.trim() };
}

export function parse(rawText: string): ParseResult<ParsedMealPlan> {
  const lines = rawText
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter((l) => l !== "");

  if (lines.length === 0) {
    return {
      ok: false,
      error: "Pega primero el plan alimenticio copiado de Almendra.",
    };
  }

  const meals: ParsedMeal[] = [];
  const ignoredLines: string[] = [];
  const warnings: string[] = [];
  let current: ParsedMeal | null = null;

  for (const line of lines) {
    const isBullet = ITEM_BULLET.test(line);

    if (isBullet) {
      if (!current) {
        // Ítem antes de cualquier cabecera de comida → no sabemos a quién va.
        ignoredLines.push(line);
        continue;
      }
      current.items.push(parseItem(line));
      continue;
    }

    // Línea sin viñeta: ¿es una cabecera de comida conocida?
    const { name, time } = splitHeader(line);
    const mealType = matchMealType(name);
    if (mealType) {
      current = {
        meal_type: mealType,
        name,
        time,
        items: [],
        description: "",
      };
      meals.push(current);
      continue;
    }

    // Si hay una comida abierta, una línea suelta sin viñeta podría ser un ítem
    // sin guion (Almendra a veces no usa viñetas). La tomamos como ítem.
    if (current) {
      current.items.push(parseItem(line));
    } else {
      ignoredLines.push(line);
    }
  }

  // Compone la descripción de cada comida y descarta comidas vacías.
  const nonEmpty = meals.filter((m) => {
    m.description = m.items.map((i) => `- ${i.raw}`).join("\n");
    return m.items.length > 0;
  });

  if (nonEmpty.length === 0) {
    return {
      ok: false,
      error:
        "No se detectó ninguna comida. Asegúrate de copiar las cabeceras (Desayuno, Almuerzo, Cena…) con sus ítems.",
    };
  }

  for (const m of meals) {
    if (m.items.length === 0)
      warnings.push(`La comida "${m.name}" no tenía ítems y se omitió.`);
  }

  return {
    ok: true,
    parsed: { meals: nonEmpty },
    warnings,
    ignoredLines,
  };
}
