"use client";

import { InlineEditField } from "@/components/dashboard/patients/inline-edit-field";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// Card "Antecedentes y objetivos" de la Ficha clínica con inline-edit (Lote 2).
// Guardado directo + toast (no son campos de cambio accidental peligroso).

export function AntecedentesEditable({
  patientId,
  familyHistory,
  objectiveTimeframe,
  patientGoals,
  previousTreatments,
  action,
}: {
  patientId: string;
  familyHistory: string | null;
  objectiveTimeframe: string | null;
  patientGoals: string | null;
  previousTreatments: string | null;
  action: typeof updatePatientField;
}) {
  const bind =
    (field: string) => (next: string | string[] | null) =>
      action(patientId, field, next);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="kc-eyebrow mb-4">Antecedentes y objetivos</h2>
      <div className="space-y-2.5">
        <InlineEditField
          label="Antecedentes familiares"
          type="textarea"
          value={familyHistory ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("family_history")}
        />
        <InlineEditField
          label="Plazo objetivo"
          type="text"
          value={objectiveTimeframe ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("objective_timeframe")}
        />
        <InlineEditField
          label="Objetivos del paciente"
          type="textarea"
          value={patientGoals ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("patient_goals")}
        />
        <InlineEditField
          label="Tratamientos previos"
          type="textarea"
          value={previousTreatments ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("previous_nutritional_treatments")}
        />
      </div>
    </section>
  );
}
