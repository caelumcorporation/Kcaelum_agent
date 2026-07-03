"use client";

// Wizard de /plans/new (Armador v2). Tres bloques:
//   1. Selector de formato (5 cards) → define qué builder se abre.
//   2. "¿Ya tienes una base?" → plantilla del profesional o plan anterior.
//   3. Targets: calculadora calórica con override manual + macros (3 modos).
// Al continuar, navega al shell del builder pasando todo por query params
// (arquitectura stateless: el builder los lee desde searchParams).

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileText,
  ClipboardList,
  Sparkles,
  ArrowLeftRight,
  Zap,
  LayoutGrid,
  Pilcrow,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import type { BuilderFormat, MacrosMode, BaseSource } from "./types";

type CalcPatient = {
  weight_kg: number | null;
  height_cm: number | null;
  age: number | null;
  gender: string | null;
  goal: string | null;
};

type TemplateOption = {
  id: string;
  title: string;
  total_calories: number | null;
};

type PreviousPlanOption = TemplateOption & { created_at: string };

type Props = {
  patientId: string;
  patient: CalcPatient;
  nutritionTargets: {
    calories?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
  } | null;
  templates: TemplateOption[];
  previousPlans: PreviousPlanOption[];
};

const FORMAT_CARDS: {
  value: BuilderFormat;
  icon: typeof ArrowLeftRight;
  title: string;
  desc: string;
  meta: string;
  beta?: boolean;
}[] = [
  {
    value: "intercambios",
    icon: ArrowLeftRight,
    title: "Intercambios INTA",
    desc: "Matriz de comidas × grupos nutricionales. El paciente sustituye libremente dentro del grupo.",
    meta: "Recomendado · Clínico",
  },
  {
    value: "flexible",
    icon: Zap,
    title: "Flexible (equivalencias)",
    desc: "Días modelo personalizables con varias opciones por comida usando tus equivalencias.",
    meta: "Pacientes con hábitos",
  },
  {
    value: "estricto",
    icon: LayoutGrid,
    title: "Estricto",
    desc: "Tabla Lun-Dom, alimento por alimento. Días libres opcionales.",
    meta: "Alto control · Deportistas",
  },
  {
    value: "texto",
    icon: Pilcrow,
    title: "Texto libre",
    desc: "Editor sin estructura, prosa libre con atajos para insertar alimentos del catálogo.",
    meta: "Casos edge · indicaciones",
  },
  {
    value: "ia",
    icon: Sparkles,
    title: "Generar con IA",
    desc: "Claude arma el primer plan desde la anamnesis, condiciones y objetivos. Tú revisas y ajustas.",
    meta: "Anthropic",
    beta: true,
  },
];

const BMR_FORMULAS = [
  { value: "mifflin", label: "Mifflin-St Jeor" },
  { value: "harris_rev", label: "Harris-Benedict Revisada" },
  { value: "harris_orig", label: "Harris-Benedict Original" },
  { value: "oms_fao", label: "OMS / FAO" },
] as const;
type BmrFormula = (typeof BMR_FORMULAS)[number]["value"];

// 8 dietas especiales 1-click (lista del mockup). Las que ajustan macros traen
// un reparto en % (P/C/G); el resto son exclusiones de alimentos que viajan como
// diet_preset y se reflejan en el validador clínico / notas del plan.
const DIET_PRESETS: {
  key: string;
  label: string;
  emoji: string;
  desc: string;
  macros?: { p: number; c: number; g: number };
}[] = [
  { key: "sin_gluten", label: "Sin gluten", emoji: "🌾", desc: "Excluye trigo, cebada, centeno" },
  { key: "vegetariano", label: "Vegetariano", emoji: "🌱", desc: "Sin carnes ni pescados" },
  { key: "vegano", label: "Vegano", emoji: "🥬", desc: "Sin productos animales" },
  {
    key: "cetogenica",
    label: "Cetogénica",
    emoji: "🥑",
    desc: "CHO < 50 g · grasas alto",
    macros: { p: 25, c: 5, g: 70 },
  },
  { key: "sin_lactosa", label: "Sin lactosa", emoji: "🍶", desc: "Excluye lácteos con lactosa" },
  {
    key: "hipertension",
    label: "Hipertensión",
    emoji: "🩺",
    desc: "Bajo sodio · alto K, Ca, Mg",
  },
  {
    key: "diabetes",
    label: "Diabetes",
    emoji: "💉",
    desc: "CHO control · IG bajo",
    macros: { p: 30, c: 40, g: 30 },
  },
  { key: "low_fodmap", label: "Low FODMAP", emoji: "🌶", desc: "SII · bajo en FODMAPs" },
];

const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sedentario" },
  { value: 1.375, label: "Ligeramente activo" },
  { value: 1.55, label: "Moderadamente activo" },
  { value: 1.725, label: "Muy activo" },
  { value: 1.9, label: "Atleta" },
] as const;

function isFemale(gender: string | null): boolean {
  if (!gender) return false;
  const g = gender.toLowerCase();
  return g.startsWith("f") || g.includes("mujer");
}

function computeBmr(formula: BmrFormula, p: CalcPatient): number | null {
  const { weight_kg: w, height_cm: h, age } = p;
  if (w == null || h == null || age == null) return null;
  const female = isFemale(p.gender);
  switch (formula) {
    case "mifflin":
      return 10 * w + 6.25 * h - 5 * age + (female ? -161 : 5);
    case "harris_rev":
      return female
        ? 447.593 + 9.247 * w + 3.098 * h - 4.33 * age
        : 88.362 + 13.397 * w + 4.799 * h - 5.677 * age;
    case "harris_orig":
      return female
        ? 655.0955 + 9.5634 * w + 1.8496 * h - 4.6756 * age
        : 66.473 + 13.7516 * w + 5.0033 * h - 6.755 * age;
    case "oms_fao": {
      // WHO/FAO 1985 por banda etaria (kg). Solo coeficiente de peso + constante.
      const bands = female
        ? [
            { max: 30, a: 14.7, b: 496 },
            { max: 60, a: 8.7, b: 829 },
            { max: 200, a: 10.5, b: 596 },
          ]
        : [
            { max: 30, a: 15.3, b: 679 },
            { max: 60, a: 11.6, b: 879 },
            { max: 200, a: 13.5, b: 487 },
          ];
      const band = bands.find((x) => age <= x.max) ?? bands[bands.length - 1]!;
      return band.a * w + band.b;
    }
    default:
      return null;
  }
}

function parseNum(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function NewPlanWizard({
  patientId,
  patient,
  nutritionTargets,
  templates,
  previousPlans,
}: Props) {
  const router = useRouter();

  const [format, setFormat] = useState<BuilderFormat>("intercambios");
  const [base, setBase] = useState<{
    source: BaseSource;
    id: string | null;
    label: string | null;
  }>({ source: "blank", id: null, label: null });
  const [basePicker, setBasePicker] = useState<"template" | "previous" | null>(
    null,
  );
  // Solo intercambios: arrancar con una recomendación de IA (nº de comidas +
  // distribución de intercambios). El resto lo ajusta el nutri.
  const [aiSeed, setAiSeed] = useState(false);
  const [dietPreset, setDietPreset] = useState<string | null>(null);

  // Calculadora
  const [formula, setFormula] = useState<BmrFormula>("mifflin");
  const [activity, setActivity] = useState<number>(1.55);
  const [adjustPct, setAdjustPct] = useState<string>("0");
  const [kcalOverride, setKcalOverride] = useState<string>("");

  const bmr = useMemo(() => computeBmr(formula, patient), [formula, patient]);
  const tdee = bmr != null ? bmr * activity : null;
  const adjusted =
    tdee != null ? tdee * (1 + (parseNum(adjustPct) ?? 0) / 100) : null;
  const suggestedKcal = adjusted != null ? Math.round(adjusted) : null;

  const effectiveKcal =
    parseNum(kcalOverride) ??
    nutritionTargets?.calories ??
    suggestedKcal ??
    null;

  // Macros
  const [macrosMode, setMacrosMode] = useState<MacrosMode>(
    nutritionTargets?.protein_g != null ? "grams" : "pct",
  );
  const [pVal, setPVal] = useState<string>(
    nutritionTargets?.protein_g != null
      ? String(nutritionTargets.protein_g)
      : "30",
  );
  const [cVal, setCVal] = useState<string>(
    nutritionTargets?.carbs_g != null ? String(nutritionTargets.carbs_g) : "40",
  );
  const [gVal, setGVal] = useState<string>(
    nutritionTargets?.fat_g != null ? String(nutritionTargets.fat_g) : "30",
  );

  // Resuelve los macros a gramos finales según el modo activo.
  const macroGrams = useMemo(() => {
    const p = parseNum(pVal) ?? 0;
    const c = parseNum(cVal) ?? 0;
    const g = parseNum(gVal) ?? 0;
    const kcal = effectiveKcal ?? 0;
    const w = patient.weight_kg ?? 0;
    if (macrosMode === "pct") {
      return {
        protein_g: kcal > 0 ? Math.round(((p / 100) * kcal) / 4) : 0,
        carbs_g: kcal > 0 ? Math.round(((c / 100) * kcal) / 4) : 0,
        fat_g: kcal > 0 ? Math.round(((g / 100) * kcal) / 9) : 0,
      };
    }
    if (macrosMode === "grams_per_kg") {
      return {
        protein_g: Math.round(p * w),
        carbs_g: Math.round(c * w),
        fat_g: Math.round(g * w),
      };
    }
    return {
      protein_g: Math.round(p),
      carbs_g: Math.round(c),
      fat_g: Math.round(g),
    };
  }, [macrosMode, pVal, cVal, gVal, effectiveKcal, patient.weight_kg]);

  const kcalFromMacros =
    macroGrams.protein_g * 4 + macroGrams.carbs_g * 4 + macroGrams.fat_g * 9;
  const pctSum =
    macrosMode === "pct"
      ? (parseNum(pVal) ?? 0) + (parseNum(cVal) ?? 0) + (parseNum(gVal) ?? 0)
      : null;

  function applyPreset(key: string) {
    if (dietPreset === key) {
      setDietPreset(null);
      return;
    }
    setDietPreset(key);
    const preset = DIET_PRESETS.find((d) => d.key === key);
    if (preset?.macros) {
      setMacrosMode("pct");
      setPVal(String(preset.macros.p));
      setCVal(String(preset.macros.c));
      setGVal(String(preset.macros.g));
    }
  }

  function handleContinue() {
    const qs = new URLSearchParams();
    qs.set("format", format);
    if (effectiveKcal != null) qs.set("kcal", String(effectiveKcal));
    qs.set("p", String(macroGrams.protein_g));
    qs.set("c", String(macroGrams.carbs_g));
    qs.set("g", String(macroGrams.fat_g));
    qs.set("macros_mode", macrosMode);
    if (dietPreset) qs.set("diet_preset", dietPreset);
    if (format === "intercambios" && aiSeed) {
      qs.set("base", "ai");
    } else if (base.source !== "blank" && base.id) {
      qs.set("base", `${base.source}:${base.id}`);
    }
    router.push(
      `/dashboard/patients/${patientId}/plans/builder?${qs.toString()}`,
    );
  }

  const macroLabel =
    macrosMode === "pct" ? "%" : macrosMode === "grams_per_kg" ? "g/kg" : "g";

  return (
    <div className="space-y-6">
      {/* ── Bloque 1: formato ── */}
      <section className="space-y-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
          Paso 1 · Formato
        </div>
        <h2 className="text-lg font-semibold text-ink">
          ¿Cómo quieres armar el plan?
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FORMAT_CARDS.map((card) => {
            const Icon = card.icon;
            const selected = format === card.value;
            return (
              <button
                key={card.value}
                type="button"
                onClick={() => setFormat(card.value)}
                className={cn(
                  "relative flex flex-col rounded-lg border p-4 text-left transition-all duration-150 hover:-translate-y-0.5",
                  selected
                    ? "border-accent bg-accent-glow shadow-sm"
                    : "border-border bg-surface hover:border-accent/40",
                )}
                aria-pressed={selected}
              >
                {card.beta && (
                  <span className="absolute right-3 top-3 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide text-accent-foreground">
                    Beta
                  </span>
                )}
                <span className="flex size-9 items-center justify-center rounded-md bg-accent-glow text-accent">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-sm font-semibold text-ink">
                  {card.title}
                </h3>
                <p className="mt-1 text-xs leading-snug text-ink-muted">
                  {card.desc}
                </p>
                <span className="mt-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                  {card.meta}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Bloque 2: base ── */}
      <section className="rounded-lg border border-dashed border-border bg-surface-soft p-5">
        <h3 className="text-sm font-semibold text-ink">
          ¿Ya tienes una base? Parte de ahí
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          Reusa una plantilla guardada o itera sobre un plan anterior del mismo
          paciente.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <BaseOptionCard
            icon={FileText}
            title="Una de mis plantillas"
            sub={`${templates.length} ${templates.length === 1 ? "disponible" : "disponibles"}`}
            active={basePicker === "template"}
            onClick={() => {
              setAiSeed(false);
              setBasePicker((v) => (v === "template" ? null : "template"));
            }}
          />
          {format === "intercambios" ? (
            <BaseOptionCard
              icon={Sparkles}
              title="Con apoyo de IA"
              sub="Sugiere comidas y distribución"
              active={aiSeed}
              onClick={() => {
                setBasePicker(null);
                setBase({ source: "blank", id: null, label: null });
                setAiSeed((v) => !v);
              }}
            />
          ) : (
            <BaseOptionCard
              icon={ClipboardList}
              title="Un plan anterior del paciente"
              sub={`${previousPlans.length} ${previousPlans.length === 1 ? "plan previo" : "planes previos"}`}
              active={basePicker === "previous"}
              onClick={() =>
                setBasePicker((v) => (v === "previous" ? null : "previous"))
              }
            />
          )}
        </div>

        {basePicker && (
          <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-md border border-border bg-surface p-2">
            {(basePicker === "template" ? templates : previousPlans).length ===
            0 ? (
              <p className="px-2 py-3 text-center text-xs text-ink-faint">
                {basePicker === "template"
                  ? "Aún no tienes plantillas guardadas."
                  : "Este paciente no tiene planes anteriores."}
              </p>
            ) : (
              (basePicker === "template" ? templates : previousPlans).map(
                (item) => {
                  const selected =
                    base.id === item.id &&
                    base.source ===
                      (basePicker === "template" ? "template" : "previous_plan");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setBase(
                          selected
                            ? { source: "blank", id: null, label: null }
                            : {
                                source:
                                  basePicker === "template"
                                    ? "template"
                                    : "previous_plan",
                                id: item.id,
                                label: item.title,
                              },
                        )
                      }
                      className={cn(
                        "flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs transition-colors",
                        selected
                          ? "bg-accent-glow text-accent"
                          : "hover:bg-surface-soft text-ink",
                      )}
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      {item.total_calories != null && (
                        <span className="ml-2 shrink-0 font-mono text-[10px] text-ink-faint">
                          {item.total_calories} kcal
                        </span>
                      )}
                    </button>
                  );
                },
              )
            )}
          </div>
        )}

        {base.source !== "blank" && base.label && (
          <p className="mt-2 text-xs text-accent">
            Base elegida: <strong>{base.label}</strong>. El armador la
            precargará.
          </p>
        )}
        {format === "intercambios" && aiSeed && (
          <p className="mt-2 text-xs text-accent">
            La IA sugerirá comidas y distribución de intercambios al abrir el
            armador. Todo queda editable.
          </p>
        )}
      </section>

      {/* ── Dietas especiales 1-click ── */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold text-ink">
          Aplicar dieta especial
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          Ajusta los targets y deja una marca clínica en el plan. 1 clic.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DIET_PRESETS.map((d) => {
            const active = dietPreset === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => applyPreset(d.key)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center transition-all duration-150 hover:-translate-y-0.5",
                  active
                    ? "border-accent bg-accent-glow"
                    : "border-border bg-surface hover:border-accent/40",
                )}
                aria-pressed={active}
              >
                <span className="text-xl" aria-hidden="true">
                  {d.emoji}
                </span>
                <span className="text-[12.5px] font-semibold text-ink">
                  {d.label}
                </span>
                <span className="text-[9.5px] leading-tight text-ink-faint">
                  {d.desc}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Bloque 3: targets ── */}
      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Paso 2 · Objetivos
          </div>
          <h2 className="mt-1 text-lg font-semibold text-ink">
            Targets calóricos y distribución de macros
          </h2>
        </div>

        {/* Calculadora */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-ink-muted">
              Fórmula metabolismo basal
            </span>
            <Select
              value={formula}
              onChange={(e) => setFormula(e.target.value as BmrFormula)}
            >
              {BMR_FORMULAS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-ink-muted">
              Nivel de actividad
            </span>
            <Select
              value={String(activity)}
              onChange={(e) => setActivity(Number(e.target.value))}
            >
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-ink-muted">
              Ajuste sobre GET (%)
            </span>
            <Input
              type="number"
              value={adjustPct}
              onChange={(e) => setAdjustPct(e.target.value)}
              placeholder="-10"
            />
          </label>
        </div>

        {/* Resumen calculado */}
        <div className="grid grid-cols-2 gap-3 rounded-md bg-surface-soft p-3 sm:grid-cols-4">
          <CalcStat label="BMR" value={bmr != null ? Math.round(bmr) : null} />
          <CalcStat
            label="GET (TDEE)"
            value={tdee != null ? Math.round(tdee) : null}
          />
          <CalcStat label="Calculado" value={suggestedKcal} />
          <label className="space-y-1">
            <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
              Target (editable)
            </span>
            <Input
              type="number"
              value={kcalOverride}
              onChange={(e) => setKcalOverride(e.target.value)}
              placeholder={
                suggestedKcal != null ? String(suggestedKcal) : "kcal"
              }
              className="h-9"
            />
          </label>
        </div>
        {bmr == null && (
          <p className="text-xs text-warn-ink">
            Faltan peso, talla, edad o sexo del paciente para calcular el BMR.
            Escribe el target calórico a mano.
          </p>
        )}

        {/* Macros */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink">
              Distribución de macros
            </span>
            <div className="inline-flex rounded-md border border-border bg-surface-soft p-0.5">
              {(["pct", "grams_per_kg", "grams"] as MacrosMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMacrosMode(m)}
                  className={cn(
                    "rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide transition-colors",
                    macrosMode === m
                      ? "bg-accent text-accent-foreground"
                      : "text-ink-muted hover:text-ink",
                  )}
                >
                  {m === "pct" ? "%" : m === "grams_per_kg" ? "g/kg" : "g"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <MacroInput
              label="Proteína"
              unit={macroLabel}
              value={pVal}
              onChange={setPVal}
              grams={macroGrams.protein_g}
              color="text-[#c33a52]"
            />
            <MacroInput
              label="Carbos"
              unit={macroLabel}
              value={cVal}
              onChange={setCVal}
              grams={macroGrams.carbs_g}
              color="text-[#3a8bc2]"
            />
            <MacroInput
              label="Grasas"
              unit={macroLabel}
              value={gVal}
              onChange={setGVal}
              grams={macroGrams.fat_g}
              color="text-[#d4a838]"
            />
          </div>

          {macrosMode === "pct" && pctSum != null && pctSum !== 100 && (
            <p className="text-xs text-warn-ink">
              Los porcentajes suman {pctSum}% — deben sumar 100%.
            </p>
          )}
          {macrosMode !== "pct" && effectiveKcal != null && (
            <p className="text-xs text-ink-muted">
              Las macros suman{" "}
              <strong className="font-mono">{kcalFromMacros} kcal</strong> vs
              target{" "}
              <strong className="font-mono">{effectiveKcal} kcal</strong>{" "}
              <span
                className={cn(
                  Math.abs(kcalFromMacros - effectiveKcal) > 100
                    ? "text-warn-ink"
                    : "text-accent",
                )}
              >
                ({kcalFromMacros - effectiveKcal >= 0 ? "+" : ""}
                {kcalFromMacros - effectiveKcal})
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <Button type="button" onClick={handleContinue}>
            Continuar al armador
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </section>
    </div>
  );
}

function BaseOptionCard({
  icon: Icon,
  title,
  sub,
  active,
  onClick,
}: {
  icon: typeof FileText;
  title: string;
  sub: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-md border bg-surface px-4 py-3 text-left transition-colors",
        active ? "border-accent" : "border-border hover:border-accent/40",
      )}
      aria-pressed={active}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent-glow text-accent">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs text-ink-faint">{sub}</span>
      </span>
    </button>
  );
}

function CalcStat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="space-y-1">
      <div className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="text-lg font-semibold text-ink">
        {value != null ? value : "—"}
      </div>
    </div>
  );
}

function MacroInput({
  label,
  unit,
  value,
  onChange,
  grams,
  color,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  grams: number;
  color: string;
}) {
  return (
    <label className="space-y-1.5">
      <span className={cn("text-xs font-semibold", color)}>{label}</span>
      <div className="relative">
        <Input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-10"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-ink-faint">
          {unit}
        </span>
      </div>
      <span className="block font-mono text-[10px] text-ink-faint">
        = {grams} g
      </span>
    </label>
  );
}
