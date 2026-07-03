"use client";

// Calculadora de requerimientos energéticos (Etapa 1 del armador de planes).
//
// Calcula TMB con Mifflin-St Jeor, aplica factor de actividad y ajuste por
// objetivo para obtener el VCT, y reparte en macros (por % o por g/kg).
// Controla además los inputs "total_calories", "target_protein_g/carbs_g/fat_g"
// del form padre — debe renderizarse DENTRO del <form action={...}> de plans/new.

import { useMemo, useState } from "react";
import { AlertCircle, Calculator } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type PatientForCalc = {
  initial_weight_kg: number | null;
  height_cm: number | null;
  birth_date: string | null;
  gender: string | null;
};

type Props = {
  patient: PatientForCalc;
};

// ---------- constantes clínicas ----------

const ACTIVITY_OPTIONS = [
  { value: "1.2", label: "Sedentario (sin ejercicio)" },
  { value: "1.375", label: "Ligero (1-2 días/sem)" },
  { value: "1.55", label: "Moderado (3-4 días/sem)" },
  { value: "1.725", label: "Activo (5-6 días/sem)" },
  { value: "1.9", label: "Muy activo (2 veces/día)" },
] as const;

const GOAL_OPTIONS = [
  { value: "-300", label: "Reducción de grasa (−300 kcal)" },
  { value: "0", label: "Mantenimiento" },
  { value: "300", label: "Aumento de masa muscular (+300 kcal)" },
  { value: "200", label: "Rendimiento (+200 kcal)" },
] as const;

type MacrosMode = "percent" | "gkg";

const DEFAULT_PERCENT = { protein: 30, carbs: 40, fat: 30 };
const DEFAULT_GKG = { protein: 1.6, carbs: 3.5, fat: 1.0 };

// ---------- helpers ----------

function calculateAge(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

function calculateBMR(
  weight: number,
  height: number,
  age: number,
  gender: "male" | "female",
): number {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return gender === "male" ? base + 5 : base - 161;
}

function roundTo(n: number, decimals = 0): number {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

// ---------- componente ----------

export function RequirementsCalculator({ patient }: Props) {
  const age = calculateAge(patient.birth_date);
  const weight = patient.initial_weight_kg;
  const height = patient.height_cm;
  const sexForBmr: "male" | "female" | null =
    patient.gender === "male" || patient.gender === "female"
      ? patient.gender
      : null;

  const canCalculate =
    age != null && weight != null && height != null && sexForBmr != null;

  const [activity, setActivity] = useState<string>("1.55");
  const [goalAdjust, setGoalAdjust] = useState<string>("0");
  const [macrosMode, setMacrosMode] = useState<MacrosMode>("percent");
  const [percent, setPercent] = useState(DEFAULT_PERCENT);
  const [gkg, setGkg] = useState(DEFAULT_GKG);

  // VCT manual sobreescribe el calculado. Cualquier cambio en actividad o
  // objetivo resetea el manual (= el cálculo pisa lo escrito).
  const [vctManual, setVctManual] = useState<number | null>(null);

  const onActivityChange = (v: string) => {
    setActivity(v);
    setVctManual(null);
  };
  const onGoalChange = (v: string) => {
    setGoalAdjust(v);
    setVctManual(null);
  };

  const { tmb, vctCalculated } = useMemo(() => {
    if (!canCalculate) return { tmb: null, vctCalculated: null };
    const bmr = calculateBMR(weight!, height!, age!, sexForBmr!);
    const vct = Math.round(bmr * Number(activity)) + Number(goalAdjust);
    return { tmb: Math.round(bmr), vctCalculated: vct };
  }, [age, weight, height, sexForBmr, activity, goalAdjust, canCalculate]);

  const vct = vctManual ?? vctCalculated;

  const macros = useMemo(() => {
    if (vct == null) {
      return { protein_g: 0, carbs_g: 0, fat_g: 0, kcalFromMacros: 0 };
    }
    if (macrosMode === "percent") {
      const protein_g = Math.round((vct * percent.protein) / 100 / 4);
      const carbs_g = Math.round((vct * percent.carbs) / 100 / 4);
      const fat_g = Math.round((vct * percent.fat) / 100 / 9);
      return {
        protein_g,
        carbs_g,
        fat_g,
        kcalFromMacros: protein_g * 4 + carbs_g * 4 + fat_g * 9,
      };
    }
    if (weight == null) {
      return { protein_g: 0, carbs_g: 0, fat_g: 0, kcalFromMacros: 0 };
    }
    const protein_g = Math.round(gkg.protein * weight);
    const carbs_g = Math.round(gkg.carbs * weight);
    const fat_g = Math.round(gkg.fat * weight);
    return {
      protein_g,
      carbs_g,
      fat_g,
      kcalFromMacros: protein_g * 4 + carbs_g * 4 + fat_g * 9,
    };
  }, [vct, macrosMode, percent, gkg, weight]);

  const percentSum = percent.protein + percent.carbs + percent.fat;
  const percentSumOk = Math.abs(percentSum - 100) < 0.5;

  // Equivalencia cruzada como referencia visual.
  const equivalence = useMemo(() => {
    if (!vct || !weight) return null;
    if (macrosMode === "percent") {
      return {
        protein: roundTo(macros.protein_g / weight, 2),
        carbs: roundTo(macros.carbs_g / weight, 2),
        fat: roundTo(macros.fat_g / weight, 2),
        unit: "g/kg" as const,
      };
    }
    return {
      protein: roundTo((macros.protein_g * 4 * 100) / vct, 0),
      carbs: roundTo((macros.carbs_g * 4 * 100) / vct, 0),
      fat: roundTo((macros.fat_g * 9 * 100) / vct, 0),
      unit: "%" as const,
    };
  }, [macrosMode, macros, weight, vct]);

  return (
    <section className="rounded-lg border border-border bg-background p-6">
      <header className="flex items-start gap-3">
        <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
          <Calculator className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Calculadora de requerimientos
          </h2>
          <p className="text-sm text-muted-foreground">
            TMB con Mifflin-St Jeor + factor de actividad + ajuste por objetivo.
            El VCT calculado se usa como &quot;Calorías target&quot; del plan.
          </p>
        </div>
      </header>

      {!canCalculate && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2 rounded-md border border-accent-foreground/20 bg-accent p-3 text-sm text-accent-foreground"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            Completa <strong>peso, talla, sexo y fecha de nacimiento</strong> en
            la ficha del paciente para calcular automáticamente. Mientras tanto,
            puedes escribir el VCT a mano abajo.
          </p>
        </div>
      )}

      {canCalculate && (
        <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
          <Datum label="Sexo" value={sexForBmr === "male" ? "M" : "F"} />
          <Datum label="Edad" value={`${age} años`} />
          <Datum label="Peso" value={`${weight} kg`} />
          <Datum label="Talla" value={`${height} cm`} />
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Factor de actividad" htmlFor="calc_activity">
          <Select
            id="calc_activity"
            value={activity}
            onChange={(e) => onActivityChange(e.target.value)}
            disabled={!canCalculate}
          >
            {ACTIVITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Objetivo" htmlFor="calc_goal">
          <Select
            id="calc_goal"
            value={goalAdjust}
            onChange={(e) => onGoalChange(e.target.value)}
            disabled={!canCalculate}
          >
            {GOAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Modo de macros" htmlFor="calc_macros_mode">
          <Select
            id="calc_macros_mode"
            value={macrosMode}
            onChange={(e) => setMacrosMode(e.target.value as MacrosMode)}
          >
            <option value="percent">Porcentaje (%)</option>
            <option value="gkg">g por kg de peso</option>
          </Select>
        </Field>
      </div>

      {macrosMode === "percent" ? (
        <div className="mt-4">
          <div className="grid grid-cols-3 gap-3">
            <NumberInput
              label="% Proteínas"
              value={percent.protein}
              min={0}
              max={100}
              step={1}
              onChange={(v) => setPercent((p) => ({ ...p, protein: v }))}
            />
            <NumberInput
              label="% Carbohidratos"
              value={percent.carbs}
              min={0}
              max={100}
              step={1}
              onChange={(v) => setPercent((p) => ({ ...p, carbs: v }))}
            />
            <NumberInput
              label="% Grasas"
              value={percent.fat}
              min={0}
              max={100}
              step={1}
              onChange={(v) => setPercent((p) => ({ ...p, fat: v }))}
            />
          </div>
          <p
            className={cn(
              "mt-1.5 text-xs",
              percentSumOk
                ? "text-muted-foreground"
                : "font-medium text-destructive",
            )}
          >
            Total: {roundTo(percentSum, 1)}%
            {!percentSumOk && " — debe sumar 100%"}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-3">
          <NumberInput
            label="g/kg Proteínas"
            value={gkg.protein}
            min={0}
            max={10}
            step={0.1}
            onChange={(v) => setGkg((g) => ({ ...g, protein: v }))}
          />
          <NumberInput
            label="g/kg Carbohidratos"
            value={gkg.carbs}
            min={0}
            max={10}
            step={0.1}
            onChange={(v) => setGkg((g) => ({ ...g, carbs: v }))}
          />
          <NumberInput
            label="g/kg Grasas"
            value={gkg.fat}
            min={0}
            max={10}
            step={0.1}
            onChange={(v) => setGkg((g) => ({ ...g, fat: v }))}
          />
        </div>
      )}

      <div className="mt-6 rounded-lg border border-primary/30 bg-accent p-5 text-accent-foreground">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-3">
          {canCalculate && <Output label="TMB" value={`${tmb} kcal`} muted />}
          <Output
            label="VCT objetivo"
            value={vct != null ? `${vct} kcal` : "—"}
            primary
          />
          <Output label="Proteínas" value={`${macros.protein_g} g`} />
          <Output label="Carbohidratos" value={`${macros.carbs_g} g`} />
          <Output label="Grasas" value={`${macros.fat_g} g`} />
        </div>
        {vct != null && (
          <p className="mt-3 text-xs text-accent-foreground/80">
            Kcal según macros: {macros.kcalFromMacros}.
            {equivalence && (
              <>
                {" "}Equivalente:{" "}
                {macrosMode === "percent"
                  ? `${equivalence.protein} / ${equivalence.carbs} / ${equivalence.fat} g/kg`
                  : `${equivalence.protein}% / ${equivalence.carbs}% / ${equivalence.fat}%`}
                .
              </>
            )}
          </p>
        )}
      </div>

      <div className="mt-5">
        <Label htmlFor="total_calories">
          Calorías target (VCT)
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            editable
          </span>
        </Label>
        <Input
          id="total_calories"
          name="total_calories"
          type="number"
          min="800"
          max="5000"
          step="50"
          value={vct ?? ""}
          onChange={(e) => {
            const raw = e.target.value;
            setVctManual(raw === "" ? null : Number(raw));
          }}
          placeholder="Calcula con la herramienta o escríbelo a mano"
          className="mt-2"
        />
      </div>

      {/* Hidden inputs — viajan al action sin ser visibles. */}
      <input
        type="hidden"
        name="target_protein_g"
        value={macros.protein_g || ""}
      />
      <input
        type="hidden"
        name="target_carbs_g"
        value={macros.carbs_g || ""}
      />
      <input type="hidden" name="target_fat_g" value={macros.fat_g || ""} />
    </section>
  );
}

// ---------- subcomponentes ----------

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function NumberInput({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      <Input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
    </div>
  );
}

function Datum({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-secondary/60 px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function Output({
  label,
  value,
  primary,
  muted,
}: {
  label: string;
  value: string;
  primary?: boolean;
  muted?: boolean;
}) {
  return (
    <div>
      <p
        className={cn(
          "text-[10px] font-medium uppercase tracking-wide",
          muted ? "text-accent-foreground/60" : "text-accent-foreground/80",
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "font-semibold tracking-tight",
          primary ? "text-2xl" : muted ? "text-base" : "text-lg",
        )}
      >
        {value}
      </p>
    </div>
  );
}
