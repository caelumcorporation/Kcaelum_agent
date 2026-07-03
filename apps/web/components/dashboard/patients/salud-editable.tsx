"use client";

import { InlineEditField } from "@/components/dashboard/patients/inline-edit-field";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// Card "Salud" de la Ficha clínica con inline-edit (Lote 2). Alergias,
// condiciones médicas y medicamentos son clínicamente sensibles → cada uno pide
// confirmación (<ConfirmDialog>) antes de persistir, para evitar cambios
// accidentales.

export function SaludEditable({
  patientId,
  allergies,
  medicalConditions,
  medications,
  action,
}: {
  patientId: string;
  allergies: string | null;
  medicalConditions: string | null;
  medications: string | null;
  action: typeof updatePatientField;
}) {
  const bind =
    (field: string) => (next: string | string[] | null) =>
      action(patientId, field, next);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="kc-eyebrow mb-4">Salud</h2>
      <div className="space-y-2.5">
        <InlineEditField
          label="Alergias"
          type="textarea"
          value={allergies ?? ""}
          placeholder="—"
          onSave={bind("allergies")}
        />
        <InlineEditField
          label="Condiciones médicas"
          type="textarea"
          value={medicalConditions ?? ""}
          placeholder="—"
          onSave={bind("medical_conditions")}
        />
        <InlineEditField
          label="Medicamentos"
          type="textarea"
          value={medications ?? ""}
          placeholder="—"
          onSave={bind("medications")}
        />
      </div>
    </section>
  );
}
