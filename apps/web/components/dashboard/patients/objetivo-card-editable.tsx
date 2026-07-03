"use client";

import { InlineEditField } from "@/components/dashboard/patients/inline-edit-field";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// Versión editable inline de la card "Objetivo" (Lote C). El objetivo se vuelve
// editable con un selector de chips (mismas opciones curadas del form). La barra
// de motivación se mantiene en solo lectura: se ajusta en la consulta.

const GOAL_OPTIONS = [
  "Bajar peso",
  "Ganar peso",
  "Ganar masa muscular",
  "Mejorar rendimiento deportivo",
  "Mejorar relación con la comida",
  "Mejorar composición corporal",
  "Manejar condición clínica",
  "Educación nutricional",
];

export function ObjetivoCardEditable({
  patientId,
  goals,
  goalsDisplay,
  motivation,
  action,
}: {
  patientId: string;
  goals: string[];
  goalsDisplay: string;
  motivation: number | null;
  action: typeof updatePatientField;
}) {
  return (
    <div className="kc-card-lift rounded-2xl border border-border bg-surface p-5">
      <InlineEditField
        label="Objetivo"
        type="chips"
        layout="block"
        chipsValue={goals}
        displayValue={goalsDisplay}
        chipsOptions={GOAL_OPTIONS}
        placeholder="Sin objetivo definido"
        onSave={(next) =>
          action(patientId, "goals", Array.isArray(next) ? next : [])
        }
      />

      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
            Motivación
          </span>
          {motivation != null ? (
            <span className="font-display text-[18px] font-extrabold leading-none text-ink">
              {motivation}/10
            </span>
          ) : null}
        </div>
        {motivation != null ? (
          <div className="mt-2 flex gap-1">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full ${
                  i < motivation ? "bg-accent" : "bg-surface-soft"
                }`}
              />
            ))}
          </div>
        ) : (
          // Sin motivación registrada: mensaje claro en vez de 10 barras vacías
          // que parecían un skeleton que nunca cargaba (B5).
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Sin motivación registrada. Se completa desde la anamnesis o el
            cuestionario del paciente.
          </p>
        )}
      </div>
    </div>
  );
}
