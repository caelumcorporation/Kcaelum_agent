// Normaliza filas crudas de `measurements` a una serie antropométrica tipada
// para los componentes de la tab Antropometría. Prefiere los derivados
// persistidos (migración 0079); si faltan (mediciones previas a la migración),
// los recalcula al vuelo con el módulo de cálculos. Así la UI funciona aunque
// la 0079 no esté aplicada todavía.

import {
  bmi as bmiOf,
  computeAnthroDerived,
  type Sex,
} from "@/lib/anthropometry/calculations";
import {
  classifySomatotype,
  computeSomatotype,
  somatochartCoords,
  type SomatotypeCategory,
} from "@/lib/anthropometry/somatotype";

export type AnthroSkinfolds = {
  triceps: number | null;
  biceps: number | null;
  subscapular: number | null;
  suprailiac: number | null;
  abdominal: number | null;
  thigh: number | null;
  // Pliegues extra ISAK (migración 0057).
  axilarMedial: number | null;
  musloMedial: number | null;
  torax: number | null;
};

export type AnthroPoint = {
  id: string;
  measuredAt: string; // ISO (yyyy-mm-dd o timestamp)
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  bodyFatPct: number | null;
  bodyWaterKg: number | null;
  bodyWaterPct: number | null;
  fatMassKg: number | null;
  fatFreeMassKg: number | null;
  leanBodyMassKg: number | null;
  residualMassKg: number | null;
  residualMassPct: number | null;
  ica: number | null;
  icc: number | null;
  idealWeightKg: number | null;
  correctedWeightKg: number | null;
  skinfolds: AnthroSkinfolds;
  somatotype: AnthroSomatotype | null;
};

export type AnthroSomatotype = {
  endo: number;
  meso: number;
  ecto: number;
  x: number;
  y: number;
  category: SomatotypeCategory;
};

function num(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export type AnthroHistoryContext = {
  sex: Sex | null;
  ageYears: number | null;
  fichaHeightCm: number | null;
};

export function buildAnthroHistory(
  rows: Array<Record<string, unknown>>,
  ctx: AnthroHistoryContext,
): AnthroPoint[] {
  // C2: la talla de la ficha (fichaHeightCm) solo puede completar la medición
  // MÁS RECIENTE. Las mediciones históricas sin su propio height_cm NO deben
  // retro-calcular IMC/derivados desde la ficha (la talla actual pudo cambiar),
  // así que quedan sin talla → IMC "—". Se identifica la más reciente por fecha.
  let mostRecentIdx = -1;
  let mostRecentTime = Number.NEGATIVE_INFINITY;
  rows.forEach((r, i) => {
    const t = new Date(String(r.measured_at)).getTime();
    if (Number.isFinite(t) && t > mostRecentTime) {
      mostRecentTime = t;
      mostRecentIdx = i;
    }
  });

  const points = rows.map((row, index): AnthroPoint => {
    const weightKg = num(row.weight_kg);
    const heightCm =
      num(row.height_cm) ?? (index === mostRecentIdx ? ctx.fichaHeightCm : null);
    const bodyFatPct = num(row.body_fat_percent);
    const waistCm = num(row.waist_cm);
    const hipCm = num(row.hip_cm);

    const bmiValue =
      weightKg != null && heightCm != null && heightCm > 0
        ? bmiOf(weightKg, heightCm)
        : null;

    // Recalcula como fallback de los derivados no persistidos.
    const computed = computeAnthroDerived({
      sex: ctx.sex,
      ageYears: ctx.ageYears,
      heightCm,
      weightKg,
      bodyFatPct,
      waistCm,
      hipCm,
    });

    const pick = (persisted: unknown, fallback: number | null): number | null =>
      num(persisted) ?? fallback;

    // Somatotipo: prefiere los componentes persistidos (0080); si faltan, los
    // recalcula a partir de pliegues + diámetros óseos del propio row.
    let somatotype: AnthroSomatotype | null = null;
    const persistedEndo = num(row.somatotype_endomorphy);
    const persistedMeso = num(row.somatotype_mesomorphy);
    const persistedEcto = num(row.somatotype_ectomorphy);
    if (persistedEndo != null && persistedMeso != null && persistedEcto != null) {
      const coords = somatochartCoords(persistedEndo, persistedMeso, persistedEcto);
      somatotype = {
        endo: persistedEndo,
        meso: persistedMeso,
        ecto: persistedEcto,
        x: num(row.somatotype_x) ?? coords.x,
        y: num(row.somatotype_y) ?? coords.y,
        category: classifySomatotype(persistedEndo, persistedMeso, persistedEcto),
      };
    } else {
      const computed = computeSomatotype({
        tricepsMm: num(row.triceps_skinfold_mm),
        subscapularMm: num(row.subscapular_skinfold_mm),
        supraspinalMm: num(row.supraspinal_skinfold_mm),
        humerusBiepicondylarCm: num(row.humerus_diameter_cm),
        femurBiepicondylarCm: num(row.femur_diameter_cm),
        armContractedCm: num(row.biceps_flexed_cm),
        calfCm: num(row.calf_cm),
        calfSkinfoldMm: num(row.calf_skinfold_mm),
        heightCm,
        weightKg,
      });
      if (computed) {
        somatotype = {
          endo: computed.endomorphy,
          meso: computed.mesomorphy,
          ecto: computed.ectomorphy,
          x: computed.coords.x,
          y: computed.coords.y,
          category: computed.category,
        };
      }
    }

    return {
      id: String(row.id),
      measuredAt: String(row.measured_at),
      weightKg,
      heightCm,
      bmi: bmiValue,
      bodyFatPct,
      bodyWaterKg: pick(row.body_water_total_kg, computed.body_water_total_kg),
      bodyWaterPct: pick(row.body_water_pct, computed.body_water_pct),
      fatMassKg: pick(row.fat_mass_kg, computed.fat_mass_kg),
      fatFreeMassKg: pick(row.fat_free_mass_kg, computed.fat_free_mass_kg),
      leanBodyMassKg: pick(row.lean_body_mass_kg, computed.lean_body_mass_kg),
      residualMassKg: pick(row.residual_mass_kg, computed.residual_mass_kg),
      residualMassPct: pick(row.residual_mass_pct, computed.residual_mass_pct),
      ica: pick(row.ica, computed.ica),
      icc: pick(row.icc, computed.icc),
      idealWeightKg: pick(row.ideal_weight_kg, computed.ideal_weight_kg),
      correctedWeightKg: pick(
        row.corrected_weight_kg,
        computed.corrected_weight_kg,
      ),
      skinfolds: {
        triceps: num(row.triceps_skinfold_mm),
        biceps: num(row.biceps_skinfold_mm),
        subscapular: num(row.subscapular_skinfold_mm),
        suprailiac: num(row.suprailiac_skinfold_mm),
        abdominal: num(row.abdominal_skinfold_mm),
        thigh: num(row.thigh_skinfold_mm),
        axilarMedial: num(row.axilar_medial_skinfold_mm),
        musloMedial: num(row.muslo_medial_skinfold_mm),
        torax: num(row.torax_skinfold_mm),
      },
      somatotype,
    };
  });

  // Orden ascendente por fecha (antigua → reciente).
  return points.sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  );
}
