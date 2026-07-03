// Dirección clínica deseable por indicador antropométrico. Es la FUENTE DE
// VERDAD para colorear flechas y deltas en toda la app (tab Antropometría,
// Resumen, comparativas). El color NO depende de la dirección numérica del
// cambio sino de su deseabilidad clínica:
//
//   higherIsBetter === true   → subir es deseable (masa magra, masa libre de grasa)
//   higherIsBetter === false  → bajar es deseable (peso, % grasa, IMC, cintura, pliegues…)
//   higherIsBetter === null   → neutro, sin connotación clínica clara (agua, masa
//                               residual, peso ideal, talla, somatotipo)
//
// Decisión v4: agua corporal e índices sin contexto claro van neutros (null)
// en vez de colorearse como "mejora si sube".

export type IndicatorMeta = {
  label: string;
  higherIsBetter: boolean | null;
  unit?: string;
};

export const INDICATOR_META = {
  // ── Básicas ──────────────────────────────────────────────────────────
  weight_kg: { label: "Peso", higherIsBetter: false, unit: "kg" },
  height_cm: { label: "Talla", higherIsBetter: null, unit: "cm" },
  bmi: { label: "IMC", higherIsBetter: false },
  body_fat_percent: { label: "% grasa", higherIsBetter: false, unit: "%" },

  // ── Perímetros ───────────────────────────────────────────────────────
  waist_cm: { label: "Cintura", higherIsBetter: false, unit: "cm" },
  hip_cm: { label: "Cadera", higherIsBetter: false, unit: "cm" },

  // ── Índices ──────────────────────────────────────────────────────────
  ica: { label: "ICA (cintura/talla)", higherIsBetter: false },
  icc: { label: "ICC (cintura/cadera)", higherIsBetter: false },

  // ── Composición corporal ─────────────────────────────────────────────
  fat_mass_kg: { label: "Masa grasa", higherIsBetter: false, unit: "kg" },
  fat_free_mass_kg: { label: "Masa libre de grasa", higherIsBetter: true, unit: "kg" },
  lean_body_mass_kg: { label: "Masa magra", higherIsBetter: true, unit: "kg" },
  residual_mass_kg: { label: "Masa residual", higherIsBetter: null, unit: "kg" },
  body_water_total_kg: { label: "Agua corporal total", higherIsBetter: null, unit: "kg" },
  ideal_weight_kg: { label: "Peso ideal", higherIsBetter: null, unit: "kg" },
  corrected_weight_kg: { label: "Peso corregido", higherIsBetter: null, unit: "kg" },

  // Variantes porcentuales (heredan la deseabilidad de su masa de origen).
  fat_free_mass_pct: { label: "% masa libre de grasa", higherIsBetter: true, unit: "%" },
  lean_body_mass_pct: { label: "% masa magra", higherIsBetter: true, unit: "%" },
  residual_mass_pct: { label: "% masa residual", higherIsBetter: null, unit: "%" },
  body_water_pct: { label: "% agua corporal", higherIsBetter: null, unit: "%" },

  // ── Morfología ───────────────────────────────────────────────────────
  somatotype: { label: "Somatotipo", higherIsBetter: null },

  // ── Pliegues ISAK (9 sitios) — bajar es deseable en contexto de grasa ─
  tricep_mm: { label: "Tricipital", higherIsBetter: false, unit: "mm" },
  bicep_mm: { label: "Bicipital", higherIsBetter: false, unit: "mm" },
  subscapular_mm: { label: "Subescapular", higherIsBetter: false, unit: "mm" },
  suprailiac_mm: { label: "Suprailíaco", higherIsBetter: false, unit: "mm" },
  abdominal_mm: { label: "Abdominal", higherIsBetter: false, unit: "mm" },
  thigh_mm: { label: "Muslo", higherIsBetter: false, unit: "mm" },
  axilar_medial_skinfold_mm: { label: "Axilar medial", higherIsBetter: false, unit: "mm" },
  muslo_medial_skinfold_mm: { label: "Muslo medial", higherIsBetter: false, unit: "mm" },
  torax_skinfold_mm: { label: "Tórax", higherIsBetter: false, unit: "mm" },
} as const satisfies Record<string, IndicatorMeta>;

export type IndicatorKey = keyof typeof INDICATOR_META;

// Color por DESEABILIDAD clínica del cambio (no por dirección numérica).
//   good    → mejora clínica (verde)
//   bad     → deterioro clínico (rojo)
//   neutral → sin connotación (gris)
// La flecha (▲ / ▼ / ●) sigue siendo direccional; solo el COLOR cambia.
export function arrowState(
  delta: number,
  higherIsBetter: boolean | null,
): "good" | "bad" | "neutral" {
  if (delta === 0 || higherIsBetter === null) return "neutral";
  return delta > 0 === higherIsBetter ? "good" : "bad";
}
