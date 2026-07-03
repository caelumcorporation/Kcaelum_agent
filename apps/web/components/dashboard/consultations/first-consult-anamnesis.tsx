"use client";

import { useCallback, useRef, useState } from "react";
import { Dumbbell, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { ChipsWithOther } from "@/components/ui/chips-with-other";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TextareaWithQuickFill } from "@/components/ui/textarea-with-quick-fill";
import { TimeframeChips } from "@/components/ui/timeframe-chips";
import {
  LEVEL_OPTIONS,
  PHASE_OPTIONS,
  SPORT_OPTIONS,
} from "@/components/dashboard/athlete/athlete-profile-form";
import { cn } from "@/lib/utils";

import { TypicalMealsField } from "./typical-meals-field";

export type FirstAnamnesisDefaults = {
  motivo: string | null;
  medicalHistory: {
    conditions?: string[];
    hospitalizations?: string | null;
    medications?: string | null;
    allergies?: string[];
    medical_history_text?: string | null;
    allergies_context?: string | null;
  } | null;
  familyHistory: string[] | null;
  // Preferencias y rechazos alimentarios (se propagan a patients.food_*).
  foodPreferences?: string | null;
  foodDislikes?: string | null;
  lifestyle: {
    typical_meals?: string | unknown[] | null;
    exercise_level?: string | null;
    sleep_hours?: number | null;
    sleep_quality?: number | null;
    stress?: number | null;
    alcohol?: string | null;
    tobacco?: string | null;
  } | null;
  previousTreatments: string | null;
  patientGoals: string | null;
  expectationsTimeframe: string | null;
  // Modo deportista (B25): toggle + datos mínimos del perfil deportivo. Si la
  // consulta no trae estos datos, quedan en false/null y el bloque arranca
  // colapsado.
  isAthlete?: boolean;
  athlete?: {
    sport?: string | null;
    level?: string | null;
    phase?: string | null;
    years_training?: number | null;
  } | null;
};

const ENFERMEDADES = [
  "Ninguna",
  "Diabetes",
  "Hipertensión",
  "Tiroides",
  "Dislipidemia",
  "Resistencia a la insulina",
  "Gastritis",
];
const ALERGIAS = [
  "Ninguna",
  "Lácteos",
  "Frutos secos",
  "Mariscos",
  "Gluten",
  "Huevo",
  "Soya",
];
const FAMILIARES = [
  "Ninguno",
  "Diabetes",
  "Hipertensión",
  "Obesidad",
  "Dislipidemia",
  "Hipotiroidismo",
  "Cáncer",
];
const OBJETIVOS_PACIENTE = [
  "Bajar peso",
  "Ganar peso",
  "Ganar masa muscular",
  "Mejorar rendimiento deportivo",
  "Mejorar relación con la comida",
  "Mejorar composición corporal",
  "Manejar condición clínica",
  "Educación nutricional",
];
const EJERCICIO = ["Sedentario", "Ligero", "Moderado", "Intenso"];
const ALCOHOL = ["No", "Ocasional", "Frecuente"];
const TABACO = ["No", "Ocasional", "Diario"];
const PLAZOS = ["3 meses", "6 meses", "1 año", "Sin urgencia"];

function Chips({
  name,
  options,
  type,
  defaults,
}: {
  name: string;
  options: string[];
  type: "checkbox" | "radio";
  defaults?: string[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o} className="cursor-pointer">
          <input
            type={type}
            name={name}
            value={o}
            defaultChecked={defaults?.includes(o)}
            className="peer sr-only"
          />
          <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-ink-muted transition-colors peer-checked:border-accent peer-checked:bg-accent-glow peer-checked:text-accent">
            {o}
          </span>
        </label>
      ))}
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="kc-eyebrow mb-2 block">{children}</label>;
}

export function FirstConsultAnamnesis({
  patientName,
  saveAction,
  autosaveAction,
  prefillAction,
  onboardingDate,
  defaults,
  headerRight,
  onSkip,
}: {
  patientName: string;
  saveAction: (formData: FormData) => void;
  autosaveAction?: (formData: FormData) => Promise<{ savedAt: string }>;
  prefillAction?: () => void;
  onboardingDate?: string | null;
  defaults: FirstAnamnesisDefaults;
  headerRight?: React.ReactNode;
  onSkip?: () => void;
}) {
  const [sleepQuality, setSleepQuality] = useState(
    defaults.lifestyle?.sleep_quality ?? 5,
  );
  const [stress, setStress] = useState(defaults.lifestyle?.stress ?? 5);
  const [hasPrevTreatment, setHasPrevTreatment] = useState(
    Boolean(defaults.previousTreatments),
  );
  const [isAthlete, setIsAthlete] = useState(Boolean(defaults.isAthlete));

  // Autoguardado universal: serializa el form en cada cambio y persiste con
  // debounce sin redirigir, para no perder nada al cambiar de paso o recargar.
  const formRef = useRef<HTMLFormElement>(null);
  const [snapshot, setSnapshot] = useState<Record<string, string>>({});

  const serialize = useCallback(() => {
    const el = formRef.current;
    if (!el) return;
    const fd = new FormData(el);
    const obj: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v !== "string") continue;
      // Concatena claves repetidas (chips multi-select) para detectar cualquier
      // cambio, no solo el del último valor del grupo.
      obj[k] = obj[k] !== undefined ? `${obj[k]}${v}` : v;
    }
    setSnapshot(obj);
  }, []);

  const { state, lastSavedAt, flush } = useAutosave({
    value: snapshot,
    debounceMs: 800,
    onSave: async () => {
      const el = formRef.current;
      if (!el || !autosaveAction) return;
      await autosaveAction(new FormData(el));
    },
  });

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="kc-eyebrow mb-1.5">Paso 1 · Anamnesis · Primera consulta</p>
          <h2 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-ink">
            Conozcamos a {patientName}
          </h2>
        </div>
        {headerRight}
      </div>

      {/* Banner pre-llenado desde cuestionario */}
      {onboardingDate && prefillAction ? (
        <form
          action={prefillAction}
          className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-accent/30 bg-accent-glow px-4 py-3"
        >
          <Info className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="flex-1 text-[12.5px] leading-relaxed text-ink">
            El paciente completó el{" "}
            <strong className="font-semibold">cuestionario de onboarding</strong>{" "}
            el {onboardingDate}.
          </p>
          <Button type="submit" variant="primary" size="sm">
            Pre-llenar campos
          </Button>
        </form>
      ) : null}

      <form
        ref={formRef}
        action={saveAction}
        onChange={serialize}
        className="space-y-6"
      >
        <input type="hidden" name="is_first_visit" value="true" />

        {/* Motivo (campo corto: el detalle va a Historia médica / notas) */}
        <div>
          <FieldLabel>¿Por qué viene a consulta?</FieldLabel>
          <Textarea
            name="first_visit_motivo"
            rows={2}
            required
            defaultValue={defaults.motivo ?? ""}
            placeholder="En una frase: el motivo principal de la consulta"
          />
        </div>

        {/* Historia médica */}
        <div>
          <h3 className="mb-3 font-display-sans text-base font-semibold text-ink">
            Historia médica
          </h3>
          <div className="space-y-5">
            {/* Texto libre: antecedentes, evolución, diagnósticos previos. */}
            <div>
              <FieldLabel>Historia médica (texto libre)</FieldLabel>
              <TextareaWithQuickFill
                name="medical_history"
                rows={4}
                quickFills={["Ninguno"]}
                defaultValue={defaults.medicalHistory?.medical_history_text ?? ""}
                placeholder="Antecedentes, diagnósticos previos, evolución, observaciones clínicas…"
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>Enfermedades actuales</FieldLabel>
                <ChipsWithOther
                  name="conditions"
                  options={ENFERMEDADES}
                  defaults={defaults.medicalHistory?.conditions}
                  placeholder="Otra enfermedad…"
                />
              </div>
              <div>
                <FieldLabel>Medicamentos actuales</FieldLabel>
                <TextareaWithQuickFill
                  name="medications"
                  rows={2}
                  quickFills={["Ninguno"]}
                  defaultValue={defaults.medicalHistory?.medications ?? ""}
                  placeholder="Nombre · dosis · frecuencia"
                />
              </div>
              <div>
                <FieldLabel>Alergias</FieldLabel>
                <ChipsWithOther
                  name="allergies"
                  options={ALERGIAS}
                  defaults={defaults.medicalHistory?.allergies}
                  placeholder="Otra alergia…"
                />
                <div className="mt-2.5">
                  <Textarea
                    name="allergies_context"
                    rows={2}
                    defaultValue={
                      defaults.medicalHistory?.allergies_context ?? ""
                    }
                    placeholder="Contexto: severidad, reacciones, intolerancias específicas…"
                  />
                </div>
              </div>
              <div>
                <FieldLabel>Cirugías / hospitalizaciones</FieldLabel>
                <TextareaWithQuickFill
                  name="hospitalizations"
                  rows={2}
                  quickFills={["Ninguna"]}
                  defaultValue={defaults.medicalHistory?.hospitalizations ?? ""}
                  placeholder="Fecha · motivo"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Antecedentes familiares */}
        <div>
          <FieldLabel>Antecedentes familiares</FieldLabel>
          <ChipsWithOther
            name="family_history"
            options={FAMILIARES}
            defaults={defaults.familyHistory ?? undefined}
            placeholder="Otro antecedente…"
          />
        </div>

        {/* Hábitos actuales */}
        <div>
          <h3 className="mb-3 font-display-sans text-base font-semibold text-ink">
            Hábitos actuales
          </h3>
          <div className="space-y-5">
            <div>
              <FieldLabel>Alimentación típica</FieldLabel>
              <TypicalMealsField
                defaultValue={defaults.lifestyle?.typical_meals}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>Alimentos preferidos</FieldLabel>
                <TextareaWithQuickFill
                  name="food_preferences"
                  rows={2}
                  quickFills={["Sin preferencias"]}
                  defaultValue={defaults.foodPreferences ?? ""}
                  placeholder="Alimentos que disfruta o pide con frecuencia…"
                />
              </div>
              <div>
                <FieldLabel>Alimentos que evita / no le gustan</FieldLabel>
                <TextareaWithQuickFill
                  name="food_dislikes"
                  rows={2}
                  quickFills={["Ninguno"]}
                  defaultValue={defaults.foodDislikes ?? ""}
                  placeholder="Rechazos, intolerancias no alérgicas (ej. no toma leche)…"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface-soft p-4">
                <FieldLabel>Ejercicio</FieldLabel>
                <Chips
                  name="exercise_level"
                  options={EJERCICIO}
                  type="radio"
                  defaults={
                    defaults.lifestyle?.exercise_level
                      ? [defaults.lifestyle.exercise_level]
                      : undefined
                  }
                />
              </div>
              <div className="rounded-xl border border-border bg-surface-soft p-4">
                <FieldLabel>Sueño · calidad: {sleepQuality}/10</FieldLabel>
                <input
                  type="range"
                  name="sleep_quality"
                  min={1}
                  max={10}
                  value={sleepQuality}
                  onChange={(e) => setSleepQuality(Number(e.target.value))}
                  className="w-full accent-[#1F4E3D]"
                />
                <div className="mt-3">
                  <FieldLabel>Horas de sueño</FieldLabel>
                  <Input
                    name="sleep_hours"
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    defaultValue={defaults.lifestyle?.sleep_hours ?? undefined}
                    placeholder="7"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-soft p-4">
                <FieldLabel>Estrés: {stress}/10</FieldLabel>
                <input
                  type="range"
                  name="stress"
                  min={1}
                  max={10}
                  value={stress}
                  onChange={(e) => setStress(Number(e.target.value))}
                  className="w-full accent-[#1F4E3D]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel>Alcohol</FieldLabel>
                <Chips
                  name="alcohol"
                  options={ALCOHOL}
                  type="radio"
                  defaults={
                    defaults.lifestyle?.alcohol
                      ? [defaults.lifestyle.alcohol]
                      : undefined
                  }
                />
              </div>
              <div>
                <FieldLabel>Tabaco</FieldLabel>
                <Chips
                  name="tobacco"
                  options={TABACO}
                  type="radio"
                  defaults={
                    defaults.lifestyle?.tobacco
                      ? [defaults.lifestyle.tobacco]
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modo deportista (B25) */}
        <div className="rounded-xl border border-border bg-surface-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-accent-glow text-accent">
                <Dumbbell className="size-4" aria-hidden="true" />
              </span>
              <FieldLabel>¿Es deportista?</FieldLabel>
            </div>
            <div className="flex gap-2">
              {(
                [
                  [true, "Sí"],
                  [false, "No"],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setIsAthlete(val)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm transition-colors",
                    isAthlete === val
                      ? "border-accent bg-accent-glow text-accent"
                      : "border-border text-ink-muted hover:border-ink-faint",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {/* El flag viaja siempre para que la action sepa marcar/desmarcar. */}
          <input
            type="hidden"
            name="is_athlete"
            value={isAthlete ? "true" : "false"}
          />
          {isAthlete ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <FieldLabel>Deporte</FieldLabel>
                <Select
                  name="athlete_sport"
                  defaultValue={defaults.athlete?.sport ?? ""}
                >
                  <option value="">Sin especificar</option>
                  {SPORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Nivel</FieldLabel>
                <Select
                  name="athlete_level"
                  defaultValue={defaults.athlete?.level ?? ""}
                >
                  <option value="">Sin especificar</option>
                  {LEVEL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Fase</FieldLabel>
                <Select
                  name="athlete_phase"
                  defaultValue={defaults.athlete?.phase ?? ""}
                >
                  <option value="">Sin especificar</option>
                  {PHASE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <FieldLabel>Años entrenando</FieldLabel>
                <Input
                  name="athlete_years_training"
                  type="number"
                  min="0"
                  max="80"
                  step="1"
                  defaultValue={
                    defaults.athlete?.years_training ?? undefined
                  }
                  placeholder="3"
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Tratamientos previos */}
        <div>
          <FieldLabel>¿Tratamientos nutricionales previos?</FieldLabel>
          <div className="mb-3 flex gap-2">
            {(
              [
                [true, "Sí"],
                [false, "No"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setHasPrevTreatment(val)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm transition-colors",
                  hasPrevTreatment === val
                    ? "border-accent bg-accent-glow text-accent"
                    : "border-border text-ink-muted hover:border-ink-faint",
                )}
              >
                {lbl}
              </button>
            ))}
          </div>
          {hasPrevTreatment ? (
            <Textarea
              name="first_visit_previous_treatments"
              rows={2}
              defaultValue={defaults.previousTreatments ?? ""}
              placeholder="¿Qué probó antes? ¿Resultados? ¿Por qué lo dejó?"
            />
          ) : null}
        </div>

        {/* Objetivos + expectativas */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <FieldLabel>Objetivos del paciente</FieldLabel>
            <ChipsWithOther
              name="first_visit_patient_goals"
              options={OBJETIVOS_PACIENTE}
              defaults={(defaults.patientGoals ?? "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)}
              placeholder="Otro objetivo…"
            />
          </div>
          <div>
            <FieldLabel>Plazo esperado</FieldLabel>
            <TimeframeChips
              name="first_visit_expectations_timeframe"
              options={PLAZOS}
              defaultValue={defaults.expectationsTimeframe}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-5">
          <div className="flex items-center gap-3">
            <span className="text-sm text-ink-faint">Paso 1 de 5</span>
            {autosaveAction ? (
              <AutosaveIndicator
                state={state}
                lastSavedAt={lastSavedAt}
                onRetry={() => void flush()}
              />
            ) : null}
          </div>
          <div className="flex gap-2">
            {onSkip ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onSkip}
              >
                Saltar
              </Button>
            ) : null}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              onClick={() => void flush()}
            >
              Continuar →
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
