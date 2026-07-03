// Forma normalizada de un alimento traido de una fuente externa (USDA, OFF).
// Coincide con las columnas de public.foods para poder persistirse tal cual
// (cache lazy) cuando el nutri lo agrega a su BD.
//
// Todos los valores nutricionales son por 100 g.
export type MappedExternalFood = {
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  saturated_fat_g: number | null;
  vitamin_d_iu: number | null;
  vitamin_b12_ug: number | null;
  iron_mg: number | null;
  calcium_mg: number | null;
  magnesium_mg: number | null;
  zinc_mg: number | null;
  omega3_g: number | null;
  source: "usda" | "off";
  external_id: string;
  external_source_url: string;
};

// Redondea a 2 decimales o devuelve null si no es un numero finito y > 0.
export function round2(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

// Como round2 pero garantiza un numero (default 0). Para macros obligatorios.
export function round2OrZero(value: unknown): number {
  return round2(value) ?? 0;
}
