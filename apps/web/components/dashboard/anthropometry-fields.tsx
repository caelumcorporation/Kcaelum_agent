"use client";

// Antropometria clinica — Etapa 3 ampliada.
//
// Incluye:
//   - Selector ISAK 1 / ISAK 2 (8 pliegues) / ISAK 3 (11 pliegues).
//   - Pliegues cutaneos persistidos en measurements (migracion 0009).
//     Los 3 pliegues extra de ISAK 3 (axilar medial, muslo medial, torax)
//     ahora SE PERSISTEN en sus columnas (migracion 0057): viajan al action
//     con name= como el resto de pliegues.
//   - Sumatoria Sigma6 (los 6 pliegues clasicos del HTML de referencia:
//     Triceps, Subescapular, Supraespinal, Abdominal, Muslo frontal,
//     Pantorrilla medial) con percentil HOLWAY por sexo.
//   - % grasa en vivo segun el metodo elegido por el profesional
//     (professionals.body_fat_method, migracion 0056), con boton para volcar
//     el valor al campo "% Grasa corporal" del formulario.
//   - Perimetros basicos (cintura, cadera, brazo — ya estaban en 0001) y
//     adicionales (chest, forearm, thigh, calf, neck — 0009).
//   - Indices ICC e ICT en vivo, con badge de riesgo segun sexo.
//
// Las constantes HOLWAY y PCTS se tomaron textuales del HTML clinico de
// referencia (docs/reference/nutri_jc_v4.html).

import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BODY_FAT_METHOD_META,
  DEFAULT_BODY_FAT_METHOD,
  SKINFOLD_LABELS,
  asBodyFatMethod,
  calculateBodyFat,
  requiredSkinfolds,
  type BodyFatMethod,
  type Sex,
  type Skinfolds,
} from "@/lib/anthropometry/body-fat";
import {
  BMI_BASED_METHOD_LABEL,
  calculateBmi,
  calculateBmiBasedBodyFat,
  type BmiBasedMethod,
  type EstimatorSex,
} from "@/lib/anthropometry/estimators";
import { calculateSomatotype } from "@/lib/somatotype";
import { cn } from "@/lib/utils";

// ───────────── constantes clinicas (del HTML de referencia) ─────────────

const HOLWAY = {
  M: [33.6, 47.1, 52.6, 65.6, 84.2, 94.3, 115.9],
  F: [61.9, 69.5, 76.4, 91.5, 112.4, 121.6, 145.2],
} as const;

const PCTS = [5, 15, 25, 50, 75, 85, 95] as const;

// Los 6 pliegues del Sigma6 clasico. Conserva los nombres del HTML de
// referencia y los mapea a las columnas reales en measurements.
const S6_FIELDS = [
  "triceps_skinfold_mm",
  "subscapular_skinfold_mm",
  "supraspinal_skinfold_mm",
  "abdominal_skinfold_mm",
  "thigh_skinfold_mm",
  "calf_skinfold_mm",
] as const;

// Pliegues por protocolo ISAK. Cada item refiere a una columna persistida
// (skinfoldName) o, si es null, a un input visual no persistido (ISAK 3).
type PliegueDef = {
  label: string;
  // Columna en measurements (todas persisten desde la migracion 0057).
  skinfoldName:
    | "triceps_skinfold_mm"
    | "subscapular_skinfold_mm"
    | "biceps_skinfold_mm"
    | "suprailiac_skinfold_mm"
    | "supraspinal_skinfold_mm"
    | "abdominal_skinfold_mm"
    | "thigh_skinfold_mm"
    | "calf_skinfold_mm"
    | "axilar_medial_skinfold_mm"
    | "muslo_medial_skinfold_mm"
    | "torax_skinfold_mm";
  // Si es uno de los 6 pliegues del Sigma6, lo marcamos.
  isS6?: boolean;
  // Clave en el objeto Skinfolds de lib/anthropometry/body-fat (para % grasa).
  fatKey: keyof Skinfolds;
};

const PLIEGUE_DEFS: Record<string, PliegueDef> = {
  "Tríceps": { label: "Tríceps", skinfoldName: "triceps_skinfold_mm", isS6: true, fatKey: "triceps_mm" },
  "Subescapular": { label: "Subescapular", skinfoldName: "subscapular_skinfold_mm", isS6: true, fatKey: "subscapular_mm" },
  "Supraespinal": { label: "Supraespinal", skinfoldName: "supraspinal_skinfold_mm", isS6: true, fatKey: "supraspinal_mm" },
  "Abdominal": { label: "Abdominal", skinfoldName: "abdominal_skinfold_mm", isS6: true, fatKey: "abdominal_mm" },
  "Muslo frontal": { label: "Muslo frontal", skinfoldName: "thigh_skinfold_mm", isS6: true, fatKey: "thigh_mm" },
  "Pantorrilla medial": { label: "Pantorrilla medial", skinfoldName: "calf_skinfold_mm", isS6: true, fatKey: "calf_mm" },
  "Bíceps": { label: "Bíceps", skinfoldName: "biceps_skinfold_mm", fatKey: "biceps_mm" },
  "Cresta ilíaca": { label: "Cresta ilíaca", skinfoldName: "suprailiac_skinfold_mm", fatKey: "suprailiac_mm" },
  // ISAK 3 — los 3 siguientes ya persisten en sus columnas (migracion 0057).
  "Axilar medial": { label: "Axilar medial", skinfoldName: "axilar_medial_skinfold_mm", fatKey: "axilar_medial_mm" },
  "Muslo medial": { label: "Muslo medial", skinfoldName: "muslo_medial_skinfold_mm", fatKey: "muslo_medial_mm" },
  "Tórax": { label: "Tórax", skinfoldName: "torax_skinfold_mm", fatKey: "torax_mm" },
};

const PLIEGUES = {
  1: [
    "Tríceps",
    "Subescapular",
    "Supraespinal",
    "Abdominal",
    "Muslo frontal",
    "Pantorrilla medial",
    "Bíceps",
    "Cresta ilíaca",
  ],
  2: [
    "Tríceps",
    "Subescapular",
    "Supraespinal",
    "Abdominal",
    "Muslo frontal",
    "Pantorrilla medial",
    "Bíceps",
    "Cresta ilíaca",
  ],
  3: [
    "Tríceps",
    "Subescapular",
    "Supraespinal",
    "Abdominal",
    "Muslo frontal",
    "Pantorrilla medial",
    "Bíceps",
    "Cresta ilíaca",
    "Axilar medial",
    "Muslo medial",
    "Tórax",
  ],
} as const;

type IsakLevel = keyof typeof PLIEGUES;

// Perimetros: los basicos vienen ahora dentro del componente (waist, hip,
// arm — antes estaban server-rendered en el page) + los adicionales de 0009.
const BASIC_PERIMETERS = [
  { name: "waist_cm", label: "Cintura (cm)" },
  { name: "hip_cm", label: "Cadera (cm)" },
  { name: "arm_cm", label: "Brazo (cm)" },
] as const;

const EXTRA_PERIMETERS = [
  { name: "chest_cm", label: "Tórax (cm)" },
  { name: "forearm_cm", label: "Antebrazo (cm)" },
  { name: "thigh_cm", label: "Muslo (cm)" },
  { name: "calf_cm", label: "Pantorrilla (cm)" },
  { name: "neck_cm", label: "Cuello (cm)" },
] as const;

// En consulta virtual el paciente solo puede medirse con cinta + balanza.
// Perímetros caseros: cintura, cadera, brazo (básicos) + cuello (de los extra).
// El resto (tórax, antebrazo, muslo, pantorrilla), los pliegues, los diámetros
// óseos y la bioimpedancia requieren a un profesional, así que se ocultan.
const VIRTUAL_EXTRA_PERIMETERS = EXTRA_PERIMETERS.filter(
  (p) => p.name === "neck_cm",
);

// ───────────── tipos ─────────────

type Props = {
  /** "male" | "female" | "other" | null — usado para fórmulas de riesgo. */
  gender: string | null;
  /** Talla en cm tomada de patients.height_cm — usada para ICT + Heath-Carter. */
  heightCm: number | null;
  /** Peso actual del paciente en kg — usado para Heath-Carter (HWR). */
  weightKg?: number | null;
  /**
   * Método de % grasa elegido por el profesional
   * (professionals.body_fat_method). Default 'yuhasz' si no se pasa.
   */
  bodyFatMethod?: BodyFatMethod | string | null;
  /** Edad del paciente en años — necesaria para Jackson-Pollock. */
  ageYears?: number | null;
  /**
   * Consulta virtual: el paciente se mide en casa con cinta + balanza. Oculta
   * pliegues, diámetros óseos, somatotipo y bioimpedancia (requieren
   * profesional) y deja solo perímetros caseros + índices + % grasa estimado
   * por IMC. Default false → comportamiento presencial intacto.
   */
  isVirtual?: boolean;
};

type SkinfoldCol = PliegueDef["skinfoldName"];
type PerimeterCol =
  | (typeof BASIC_PERIMETERS)[number]["name"]
  | (typeof EXTRA_PERIMETERS)[number]["name"];

// ───────────── componente ─────────────

export function AnthropometryFields({
  gender,
  heightCm,
  weightKg,
  bodyFatMethod,
  ageYears,
  isVirtual = false,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isak, setIsak] = useState<IsakLevel>(1);
  // Override por consulta: en virtual permite revelar pliegues/diámetros si el
  // nutri lo decide (estado local, no persiste). Sin efecto en presencial.
  const [showAdvanced, setShowAdvanced] = useState(false);
  // ¿Mostramos el set completo (presencial) o solo medidas caseras (virtual)?
  const fullMode = !isVirtual || showAdvanced;
  const [perimeters, setPerimeters] = useState<Record<PerimeterCol, string>>({
    waist_cm: "",
    hip_cm: "",
    arm_cm: "",
    chest_cm: "",
    forearm_cm: "",
    thigh_cm: "",
    calf_cm: "",
    neck_cm: "",
  });
  // Pliegues persistidos en BD (todos tienen columna desde 0009 + 0057).
  const [skinfolds, setSkinfolds] = useState<Record<SkinfoldCol, string>>({
    triceps_skinfold_mm: "",
    subscapular_skinfold_mm: "",
    biceps_skinfold_mm: "",
    suprailiac_skinfold_mm: "",
    supraspinal_skinfold_mm: "",
    abdominal_skinfold_mm: "",
    thigh_skinfold_mm: "",
    calf_skinfold_mm: "",
    axilar_medial_skinfold_mm: "",
    muslo_medial_skinfold_mm: "",
    torax_skinfold_mm: "",
  });
  // Diámetros óseos + brazo flexionado para Heath-Carter (migración 0017).
  const [bone, setBone] = useState({
    humerus_diameter_cm: "",
    femur_diameter_cm: "",
    biceps_flexed_cm: "",
  });
  type BoneKey = keyof typeof bone;
  function setBoneField(k: BoneKey, v: string) {
    setBone((b) => ({ ...b, [k]: v }));
  }

  function setPerimeter(name: PerimeterCol, v: string) {
    setPerimeters((p) => ({ ...p, [name]: v }));
  }

  function setSkinfold(name: SkinfoldCol, v: string) {
    setSkinfolds((p) => ({ ...p, [name]: v }));
  }

  function getValueForLabel(label: string): string {
    const def = PLIEGUE_DEFS[label];
    if (!def) return "";
    return skinfolds[def.skinfoldName];
  }

  function setValueForLabel(label: string, v: string) {
    const def = PLIEGUE_DEFS[label];
    if (!def) return;
    setSkinfold(def.skinfoldName, v);
  }

  // ───── Sigma6 + percentil HOLWAY ─────

  const sigma6 = (() => {
    let total = 0;
    for (const col of S6_FIELDS) {
      const raw = skinfolds[col];
      if (!raw || raw.trim() === "") return null;
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) return null;
      total += n;
    }
    return total;
  })();

  const holwayKey: "M" | "F" | null =
    gender === "male" ? "M" : gender === "female" ? "F" : null;

  const sigma6Percentile: {
    pct: number;
    label: string;
    tone: "ok" | "info" | "warn" | "danger";
    barPct: number;
  } | null = (() => {
    if (sigma6 == null || holwayKey == null) return null;
    const refs = HOLWAY[holwayKey];
    let pct: number = PCTS[PCTS.length - 1] ?? 95;
    for (let i = 0; i < refs.length; i++) {
      if (sigma6 <= refs[i]!) {
        pct = PCTS[i] ?? pct;
        break;
      }
    }
    const first = refs[0]!;
    const last = refs[refs.length - 1]!;
    const barPct = Math.min(((sigma6 - first) / (last - first)) * 100, 100);
    let tone: "ok" | "info" | "warn" | "danger" = "ok";
    let label = "Óptimo";
    if (pct <= 25) {
      tone = "info";
      label = "Bajo P25";
    } else if (pct >= 85) {
      tone = "danger";
      label = "P85+";
    } else if (pct >= 75) {
      tone = "warn";
      label = "P75+";
    }
    return { pct, label, tone, barPct: Math.max(2, barPct) };
  })();

  // ───── % grasa segun el metodo del profesional ─────

  const fatMethod: BodyFatMethod = asBodyFatMethod(
    bodyFatMethod ?? DEFAULT_BODY_FAT_METHOD,
  );
  const fatSex: Sex | null =
    gender === "male" ? "male" : gender === "female" ? "female" : null;

  // Arma el objeto Skinfolds (en mm) a partir de los inputs persistidos.
  const fatSkinfolds: Skinfolds = (() => {
    const out: Skinfolds = {};
    for (const def of Object.values(PLIEGUE_DEFS)) {
      const raw = skinfolds[def.skinfoldName];
      const n = raw && raw.trim() !== "" ? Number(raw) : null;
      if (n != null && Number.isFinite(n) && n > 0) {
        out[def.fatKey] = n;
      }
    }
    return out;
  })();

  const bodyFat: number | null =
    fatSex != null
      ? calculateBodyFat(fatMethod, {
          skinfolds: fatSkinfolds,
          sex: fatSex,
          age: ageYears ?? null,
        })
      : null;

  // ───── % grasa estimado por IMC (sin pliegues) — para virtual ─────

  const estimatorSex: EstimatorSex | null =
    gender === "male" ? "male" : gender === "female" ? "female" : null;
  const bmi = calculateBmi(weightKg, heightCm);
  const deurenberg = calculateBmiBasedBodyFat("deurenberg", {
    weightKg,
    heightCm,
    ageYears: ageYears ?? null,
    sex: estimatorSex,
  });
  const cunBae = calculateBmiBasedBodyFat("cun_bae", {
    weightKg,
    heightCm,
    ageYears: ageYears ?? null,
    sex: estimatorSex,
  });

  // Vuelca un % grasa al input name="body_fat_percent" del form.
  function applyBodyFatValue(value: number | null) {
    if (value == null) return;
    const form = rootRef.current?.closest("form");
    const input = form?.querySelector<HTMLInputElement>(
      'input[name="body_fat_percent"]',
    );
    if (input) {
      input.value = String(value);
      // Notifica a React por si el input es controlado en algun caso.
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  // Bug #7 · autocompletado en vivo: cuando hay un % grasa estimado por los
  // pliegues (método del paciente/profesional), lo vuelca automáticamente al
  // input "% Grasa corporal". En modo Manual el valor queda editable (el nutri
  // puede sobrescribirlo); en modo fórmula (Deurenberg/CUN-BAE) el input es
  // read-only y React lo revierte, así que no interfiere. Solo aplica en
  // presencial (fullMode), donde se cargan pliegues.
  useEffect(() => {
    if (fullMode && bodyFat != null) {
      applyBodyFatValue(bodyFat);
    }
  }, [bodyFat, fullMode]);

  // ───── ICC e ICT ─────

  const waistN = parseNum(perimeters.waist_cm);
  const hipN = parseNum(perimeters.hip_cm);
  const icc = waistN != null && hipN != null && hipN > 0 ? waistN / hipN : null;
  const ict =
    waistN != null && heightCm != null && heightCm > 0
      ? waistN / heightCm
      : null;

  // ───── Heath-Carter somatotipo ─────

  const somatotype = (() => {
    const num = (s: string) => {
      const n = Number(s);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const triceps = num(skinfolds.triceps_skinfold_mm);
    const subscap = num(skinfolds.subscapular_skinfold_mm);
    const suprail = num(skinfolds.suprailiac_skinfold_mm);
    const calfSkin = num(skinfolds.calf_skinfold_mm);
    const humerus = num(bone.humerus_diameter_cm);
    const femur = num(bone.femur_diameter_cm);
    const bicepsF = num(bone.biceps_flexed_cm);
    const calfP = num(perimeters.calf_cm);
    if (
      triceps == null ||
      subscap == null ||
      suprail == null ||
      calfSkin == null ||
      humerus == null ||
      femur == null ||
      bicepsF == null ||
      calfP == null ||
      heightCm == null ||
      weightKg == null
    ) {
      return null;
    }
    return calculateSomatotype({
      triceps_mm: triceps,
      subscapular_mm: subscap,
      suprailiac_mm: suprail,
      calf_skinfold_mm: calfSkin,
      humerus_diameter_cm: humerus,
      femur_diameter_cm: femur,
      biceps_flexed_cm: bicepsF,
      calf_cm: calfP,
      height_cm: heightCm,
      weight_kg: weightKg,
    });
  })();

  const iccTone: "ok" | "warn" | "danger" | null =
    icc == null || holwayKey == null
      ? null
      : holwayKey === "M"
        ? icc < 0.9
          ? "ok"
          : icc < 1.0
            ? "warn"
            : "danger"
        : icc < 0.8
          ? "ok"
          : icc < 0.85
            ? "warn"
            : "danger";

  // ───── render ─────

  return (
    <div
      ref={rootRef}
      className="rounded-md border border-border bg-secondary/30 p-4"
    >
      <details open className="group">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">
          Antropometría avanzada
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            (opcional — perímetros, pliegues e índices clínicos)
          </span>
        </summary>

        <div className="mt-4 space-y-5">
          {/* ───── Banner consulta virtual ───── */}
          {isVirtual ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
                  Consulta virtual · solo medidas caseras
                </p>
                <p className="mt-0.5 text-[11px] opacity-70">
                  {fullMode
                    ? "Modo avanzado: pliegues y diámetros visibles (requieren profesional)."
                    : "Peso, talla y perímetros con cinta. Pliegues, diámetros y bioimpedancia quedan ocultos."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="rounded-md border border-white/30 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-white hover:bg-white/95"
              >
                {showAdvanced
                  ? "Ocultar medidas avanzadas"
                  : "Mostrar todas las medidas (avanzado)"}
              </button>
            </div>
          ) : null}

          {/* ───── Perímetros ───── */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Perímetros (cm)
            </legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {BASIC_PERIMETERS.map((p) => (
                <SmallNumberField
                  key={p.name}
                  name={p.name}
                  label={p.label}
                  value={perimeters[p.name]}
                  onChange={(v) => setPerimeter(p.name, v)}
                  step="0.1"
                />
              ))}
              {(fullMode ? EXTRA_PERIMETERS : VIRTUAL_EXTRA_PERIMETERS).map(
                (p) => (
                  <SmallNumberField
                    key={p.name}
                    name={p.name}
                    label={p.label}
                    value={perimeters[p.name]}
                    onChange={(v) => setPerimeter(p.name, v)}
                    step="0.1"
                  />
                ),
              )}
            </div>

            <IndicesCard
              icc={icc}
              ict={ict}
              iccTone={iccTone}
              gender={gender}
              heightCm={heightCm}
            />
          </fieldset>

          {/* ───── % grasa estimado por IMC (consulta virtual, sin pliegues) ───── */}
          {isVirtual && !fullMode ? (
            <fieldset className="space-y-3">
              <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Estimación de % grasa (sin pliegues)
              </legend>
              <BmiBodyFatCard
                bmi={bmi}
                deurenberg={deurenberg}
                cunBae={cunBae}
                hasSex={estimatorSex != null}
                hasAge={ageYears != null}
                hasWeight={weightKg != null}
                hasHeight={heightCm != null}
                onApply={applyBodyFatValue}
              />
            </fieldset>
          ) : null}

          {/* ───── Pliegues + selector ISAK (oculto en virtual sin override) ───── */}
          {fullMode ? (
          <fieldset className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Pliegues cutáneos (mm)
              </legend>
              <IsakSelector value={isak} onChange={setIsak} />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PLIEGUES[isak].map((label) => {
                const def = PLIEGUE_DEFS[label]!;
                const persistedName = def.skinfoldName;
                return (
                  <div key={label} className="space-y-1">
                    <Label
                      htmlFor={`sk_${label}`}
                      className={cn(
                        "flex items-center gap-1 text-[11px]",
                        def.isS6
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {label}
                      {def.isS6 && (
                        <span className="rounded-full bg-accent px-1 py-0 text-[9px] font-medium text-accent-foreground">
                          Σ6
                        </span>
                      )}
                    </Label>
                    <Input
                      id={`sk_${label}`}
                      name={persistedName}
                      type="number"
                      step="0.1"
                      min="0"
                      value={getValueForLabel(label)}
                      onChange={(e) => setValueForLabel(label, e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                );
              })}
            </div>

            <Sigma6Card sigma6={sigma6} percentile={sigma6Percentile} />

            <BodyFatCard
              method={fatMethod}
              bodyFat={bodyFat}
              hasSex={fatSex != null}
              needsAge={BODY_FAT_METHOD_META[fatMethod].needsAge}
              hasAge={ageYears != null}
              requiredLabels={
                fatSex != null
                  ? requiredSkinfolds(fatMethod, fatSex).map(
                      (k) => SKINFOLD_LABELS[k],
                    )
                  : []
              }
              onApply={() => applyBodyFatValue(bodyFat)}
            />
          </fieldset>
          ) : null}

          {/* ───── Diámetros óseos + brazo flexionado (Heath-Carter) ───── */}
          {fullMode ? (
          <fieldset className="space-y-3">
            <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Diámetros óseos y brazo flexionado
            </legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <SmallNumberField
                name="humerus_diameter_cm"
                label="Húmero biepicondíleo (cm)"
                value={bone.humerus_diameter_cm}
                onChange={(v) => setBoneField("humerus_diameter_cm", v)}
                step="0.01"
              />
              <SmallNumberField
                name="femur_diameter_cm"
                label="Fémur bicondíleo (cm)"
                value={bone.femur_diameter_cm}
                onChange={(v) => setBoneField("femur_diameter_cm", v)}
                step="0.01"
              />
              <SmallNumberField
                name="biceps_flexed_cm"
                label="Brazo flexionado (cm)"
                value={bone.biceps_flexed_cm}
                onChange={(v) => setBoneField("biceps_flexed_cm", v)}
                step="0.1"
              />
            </div>
            <SomatotypeCard result={somatotype} hasWeight={weightKg != null} />
          </fieldset>
          ) : null}
        </div>
      </details>
    </div>
  );
}

// ───────────── subcomponentes ─────────────

function IsakSelector({
  value,
  onChange,
}: {
  value: IsakLevel;
  onChange: (v: IsakLevel) => void;
}) {
  const opts: Array<{ v: IsakLevel; label: string; hint: string }> = [
    { v: 1, label: "ISAK 1", hint: "8 pliegues" },
    { v: 2, label: "ISAK 2", hint: "8 pliegues" },
    { v: 3, label: "ISAK 3", hint: "11 pliegues" },
  ];
  return (
    <div className="inline-flex rounded-md border border-border bg-background p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn(
            "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
            value === o.v
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          title={o.hint}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SmallNumberField({
  name,
  label,
  value,
  onChange,
  step,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  step: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={name} className="text-[11px] text-muted-foreground">
        {label}
      </Label>
      <Input
        id={name}
        name={name}
        type="number"
        step={step}
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 text-sm"
      />
    </div>
  );
}

function IndicesCard({
  icc,
  ict,
  iccTone,
  gender,
  heightCm,
}: {
  icc: number | null;
  ict: number | null;
  iccTone: "ok" | "warn" | "danger" | null;
  gender: string | null;
  heightCm: number | null;
}) {
  if (icc == null && ict == null) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Carga cintura{heightCm ? ", cadera y/o talla en la ficha" : " y cadera"}
        {heightCm == null && " (la talla viene de la ficha del paciente)"} para
        ver los índices ICC e ICT.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
        Índices:
      </p>
      {icc != null && (
        <Badge tone={iccTone ?? "info"}>
          ICC: {icc.toFixed(2)}
          {iccTone == null && gender != null && (
            <span className="ml-1 text-[10px] font-normal opacity-70">
              (sin clasificar — sexo &quot;{gender}&quot;)
            </span>
          )}
        </Badge>
      )}
      {ict != null && <Badge tone="info">ICT: {ict.toFixed(2)}</Badge>}
      {icc != null && iccTone != null && (
        <span className="text-[11px] opacity-70">
          {gender === "male"
            ? "Riesgo M: <0.90 óptimo · 0.90-0.99 medio · ≥1.0 alto"
            : "Riesgo F: <0.80 óptimo · 0.80-0.84 medio · ≥0.85 alto"}
        </span>
      )}
    </div>
  );
}

function Sigma6Card({
  sigma6,
  percentile,
}: {
  sigma6: number | null;
  percentile: {
    pct: number;
    label: string;
    tone: "ok" | "info" | "warn" | "danger";
    barPct: number;
  } | null;
}) {
  if (sigma6 == null) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Carga los 6 pliegues marcados con{" "}
        <span className="rounded-full bg-accent px-1 text-[9px] font-medium text-accent-foreground">
          Σ6
        </span>{" "}
        (Tríceps, Subescapular, Supraespinal, Abdominal, Muslo frontal y
        Pantorrilla medial) para calcular la sumatoria y el percentil Holway.
      </p>
    );
  }
  return (
    <div className="space-y-2 rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Σ6 (Holway / ARGOREF)
          </p>
          <p className="text-2xl font-semibold tracking-tight">
            {sigma6.toFixed(1)}{" "}
            <span className="text-sm font-normal opacity-70">mm</span>
          </p>
        </div>
        {percentile ? (
          <Badge tone={percentile.tone}>
            P{percentile.pct} aprox. · {percentile.label}
          </Badge>
        ) : (
          <Badge tone="info">Sin sexo en la ficha — sin percentil</Badge>
        )}
      </div>
      {percentile && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-background"
          aria-hidden="true"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-150",
              percentile.tone === "ok" && "bg-primary",
              percentile.tone === "info" && "bg-muted-foreground/70",
              percentile.tone === "warn" && "bg-yellow-500",
              percentile.tone === "danger" && "bg-destructive",
            )}
            style={{ width: `${percentile.barPct}%` }}
          />
        </div>
      )}
      <p className="text-[10px] opacity-70">
        Referencia HOLWAY (M/F) — orientativa, no diagnóstica.
      </p>
    </div>
  );
}

function BodyFatCard({
  method,
  bodyFat,
  hasSex,
  needsAge,
  hasAge,
  requiredLabels,
  onApply,
}: {
  method: BodyFatMethod;
  bodyFat: number | null;
  hasSex: boolean;
  needsAge: boolean;
  hasAge: boolean;
  requiredLabels: string[];
  onApply: () => void;
}) {
  const meta = BODY_FAT_METHOD_META[method];

  if (!hasSex) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Define el sexo en la ficha del paciente para estimar el % de grasa
        ({meta.label}).
      </p>
    );
  }

  if (meta.needsBodyDensity) {
    return (
      <p className="text-[11px] text-muted-foreground">
        El método {meta.label} parte de una densidad corporal estimada, que no
        se calcula desde pliegues. Cambia el método en Ajustes → Herramientas
        científicas para estimar el % grasa desde pliegues.
      </p>
    );
  }

  if (bodyFat == null) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Para estimar el % de grasa ({meta.label}) carga{" "}
        {needsAge && !hasAge
          ? "la fecha de nacimiento del paciente y "
          : ""}
        los pliegues: {requiredLabels.join(", ")}.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
          % grasa estimado ({meta.label})
        </p>
        <p className="text-2xl font-semibold tracking-tight">
          {bodyFat.toFixed(1)}{" "}
          <span className="text-sm font-normal opacity-70">%</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onApply}
        className="rounded-md border border-white/30 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-white hover:bg-white/95"
      >
        Usar en &quot;% Grasa corporal&quot;
      </button>
    </div>
  );
}

function BmiBodyFatCard({
  bmi,
  deurenberg,
  cunBae,
  hasSex,
  hasAge,
  hasWeight,
  hasHeight,
  onApply,
}: {
  bmi: number | null;
  deurenberg: number | null;
  cunBae: number | null;
  hasSex: boolean;
  hasAge: boolean;
  hasWeight: boolean;
  hasHeight: boolean;
  onApply: (value: number | null) => void;
}) {
  if (deurenberg == null && cunBae == null) {
    const faltan: string[] = [];
    if (!hasWeight) faltan.push("el peso de esta medición");
    if (!hasHeight) faltan.push("la talla en la ficha");
    if (!hasAge) faltan.push("la fecha de nacimiento");
    if (!hasSex) faltan.push("el sexo en la ficha");
    return (
      <p className="text-[11px] text-muted-foreground">
        Para estimar el % de grasa sin pliegues (Deurenberg / CUN-BAE) carga{" "}
        {faltan.length > 0 ? faltan.join(", ") : "los datos del paciente"}.
      </p>
    );
  }
  const rows: Array<{ method: BmiBasedMethod; value: number | null }> = [
    { method: "deurenberg", value: deurenberg },
    { method: "cun_bae", value: cunBae },
  ];
  return (
    <div className="space-y-2 rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
          % grasa estimado por IMC
        </p>
        {bmi != null ? (
          <Badge tone="info">IMC {bmi.toFixed(1)}</Badge>
        ) : null}
      </div>
      <div className="space-y-2">
        {rows.map(({ method, value }) => (
          <div
            key={method}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm">
              <span className="font-medium">
                {BMI_BASED_METHOD_LABEL[method]}
              </span>
              :{" "}
              {value != null ? (
                <span className="text-lg font-semibold tracking-tight">
                  {value.toFixed(1)}%
                </span>
              ) : (
                <span className="opacity-70">—</span>
              )}
            </p>
            {value != null ? (
              <button
                type="button"
                onClick={() => onApply(value)}
                className="rounded-md border border-white/30 bg-white px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-white hover:bg-white/95"
              >
                Usar en &quot;% Grasa corporal&quot;
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <p className="text-[10px] opacity-70">
        Estimación orientativa por IMC + edad + sexo. Menos precisa que pliegues
        o bioimpedancia; útil cuando el paciente se mide en casa.
      </p>
    </div>
  );
}

function SomatotypeCard({
  result,
  hasWeight,
}: {
  result: ReturnType<typeof calculateSomatotype>;
  hasWeight: boolean;
}) {
  if (!result) {
    return (
      <p className="text-[11px] text-muted-foreground">
        Para el somatotipo Heath-Carter completa los 3 pliegues (tríceps,
        subescapular, suprailíaco), el pliegue de pantorrilla, los
        perímetros de pantorrilla y brazo flexionado, los diámetros de
        húmero y fémur, la talla y el peso{" "}
        {!hasWeight && "(falta el peso en esta medición)"}.
      </p>
    );
  }
  return (
    <div className="rounded-md border border-primary/30 bg-accent p-3 text-accent-foreground">
      <p className="text-xs font-semibold uppercase tracking-wide">
        Somatotipo (Heath-Carter)
      </p>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <SomatoValue label="Endo" value={result.endomorphy} />
        <SomatoValue label="Meso" value={result.mesomorphy} />
        <SomatoValue label="Ecto" value={result.ectomorphy} />
        <p className="text-sm font-medium">
          {result.type_label}{" "}
          <span className="text-xs font-normal opacity-70">
            ({result.endomorphy}–{result.mesomorphy}–{result.ectomorphy})
          </span>
        </p>
      </div>
    </div>
  );
}

function SomatoValue({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide opacity-80">{label}</p>
      <p className="text-lg font-semibold tracking-tight">{value.toFixed(1)}</p>
    </div>
  );
}

function Badge({
  tone,
  children,
}: {
  tone: "ok" | "info" | "warn" | "danger";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        tone === "ok" && "bg-primary text-primary-foreground",
        tone === "info" && "bg-background text-accent-foreground",
        tone === "warn" && "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
        tone === "danger" && "bg-destructive/15 text-destructive",
      )}
    >
      {children}
    </span>
  );
}

// ───────────── helpers ─────────────

function parseNum(raw: string): number | null {
  if (!raw || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}
