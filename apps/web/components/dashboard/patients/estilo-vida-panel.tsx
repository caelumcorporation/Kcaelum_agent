"use client";

import {
  InlineEditField,
  type InlineEditOption,
} from "@/components/dashboard/patients/inline-edit-field";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// Tab "Estilo de vida" (Lote 2). 8 campos con inline-edit universal y guardado
// directo (ninguno es clínicamente sensible → sin ConfirmDialog). Las columnas
// son free-text/numeric en `patients`; la UI restringe las opciones discretas
// con selects.

const ACTIVITY_OPTIONS: InlineEditOption[] = [
  { value: "sedentario", label: "Sedentario" },
  { value: "ligero", label: "Ligero" },
  { value: "moderado", label: "Moderado" },
  { value: "activo", label: "Activo" },
  { value: "muy_activo", label: "Muy activo" },
];

const ALCOHOL_OPTIONS: InlineEditOption[] = [
  { value: "nunca", label: "Nunca" },
  { value: "ocasional", label: "Ocasional" },
  { value: "semanal", label: "Semanal" },
  { value: "frecuente", label: "Frecuente" },
  { value: "diario", label: "Diario" },
];

const TOBACCO_OPTIONS: InlineEditOption[] = [
  { value: "nunca", label: "Nunca" },
  { value: "ocasional", label: "Ocasional" },
  { value: "diario", label: "Diario" },
];

// Escala 1–5 reutilizable (estrés, calidad de sueño).
const SCALE_1_5: InlineEditOption[] = [1, 2, 3, 4, 5].map((n) => ({
  value: String(n),
  label: `${n} / 5`,
}));

function labelOf(opts: InlineEditOption[], value: string | null): string {
  if (!value) return "—";
  return opts.find((o) => o.value === value)?.label ?? value;
}

export type EstiloVidaValues = {
  stressLevel: number | null;
  activityLevel: string | null;
  sportActivity: string | null;
  sleepHours: number | null;
  sleepQuality: number | null;
  alcoholFrequency: string | null;
  tobaccoFrequency: string | null;
  supplements: string | null;
};

export function EstiloVidaPanel({
  patientId,
  values,
  action,
}: {
  patientId: string;
  values: EstiloVidaValues;
  action: typeof updatePatientField;
}) {
  const bind =
    (field: string) => (next: string | string[] | null) =>
      action(patientId, field, next);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-4">
        <h2 className="kc-eyebrow">Estilo de vida</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Hábitos y rutina del paciente. Haz clic en cualquier valor para
          editarlo; se guarda al instante.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        <InlineEditField
          label="Nivel de estrés"
          type="select"
          layout="block"
          value={values.stressLevel != null ? String(values.stressLevel) : ""}
          displayValue={
            values.stressLevel != null ? `${values.stressLevel} / 5` : "—"
          }
          options={SCALE_1_5}
          confirmOnSave={false}
          onSave={bind("stress_level")}
        />
        <InlineEditField
          label="Actividad física"
          type="select"
          layout="block"
          value={values.activityLevel ?? ""}
          displayValue={labelOf(ACTIVITY_OPTIONS, values.activityLevel)}
          options={ACTIVITY_OPTIONS}
          confirmOnSave={false}
          onSave={bind("activity_level")}
        />
        <InlineEditField
          label="Deporte / actividad"
          type="text"
          layout="block"
          value={values.sportActivity ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("sport_activity")}
        />
        <InlineEditField
          label="Horas de sueño"
          type="number"
          layout="block"
          value={values.sleepHours != null ? String(values.sleepHours) : ""}
          displayValue={
            values.sleepHours != null ? `${values.sleepHours} h` : "—"
          }
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("sleep_hours")}
        />
        <InlineEditField
          label="Calidad de sueño"
          type="select"
          layout="block"
          value={values.sleepQuality != null ? String(values.sleepQuality) : ""}
          displayValue={
            values.sleepQuality != null ? `${values.sleepQuality} / 5` : "—"
          }
          options={SCALE_1_5}
          confirmOnSave={false}
          onSave={bind("sleep_quality")}
        />
        <InlineEditField
          label="Consumo de alcohol"
          type="select"
          layout="block"
          value={values.alcoholFrequency ?? ""}
          displayValue={labelOf(ALCOHOL_OPTIONS, values.alcoholFrequency)}
          options={ALCOHOL_OPTIONS}
          confirmOnSave={false}
          onSave={bind("alcohol_frequency")}
        />
        <InlineEditField
          label="Consumo de tabaco"
          type="select"
          layout="block"
          value={values.tobaccoFrequency ?? ""}
          displayValue={labelOf(TOBACCO_OPTIONS, values.tobaccoFrequency)}
          options={TOBACCO_OPTIONS}
          confirmOnSave={false}
          onSave={bind("tobacco_frequency")}
        />
        <InlineEditField
          label="Suplementos actuales"
          type="textarea"
          layout="block"
          value={values.supplements ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("supplements_authorized")}
        />
      </div>
    </section>
  );
}
