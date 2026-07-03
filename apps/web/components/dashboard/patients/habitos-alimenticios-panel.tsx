"use client";

import { useState } from "react";

import { InlineEditField } from "@/components/dashboard/patients/inline-edit-field";
import { FfqView, type FfqRow } from "@/components/dashboard/patients/ffq-view";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";
import { cn } from "@/lib/utils";

// Tab "Hábitos alimenticios" (Lote 2). Reúne dos secciones que antes vivían
// sueltas: las Preferencias (movidas desde Ficha clínica, ahora inline-editables
// con guardado directo) y el FFQ heredado de su tab standalone (solo lectura, lo
// reporta el paciente en su cuestionario). Sub-tabs internas.

type Seccion = "preferencias" | "ffq";

export function HabitosAlimenticiosPanel({
  patientId,
  foodPreferences,
  foodDislikes,
  foodRestrictions,
  ffqRows,
  defaultSeccion = "preferencias",
  action,
}: {
  patientId: string;
  foodPreferences: string | null;
  foodDislikes: string | null;
  foodRestrictions: string | null;
  ffqRows: FfqRow[];
  defaultSeccion?: Seccion;
  action: typeof updatePatientField;
}) {
  const [seccion, setSeccion] = useState<Seccion>(defaultSeccion);
  const bind =
    (field: string) => (next: string | string[] | null) =>
      action(patientId, field, next);

  const ffqCount = ffqRows.filter((r) => r.frequency).length;

  return (
    <div className="space-y-4">
      {/* Sub-tabs internas */}
      <div className="flex flex-wrap gap-1 border-b border-border">
        <SubTab
          active={seccion === "preferencias"}
          onClick={() => setSeccion("preferencias")}
        >
          Preferencias
        </SubTab>
        <SubTab active={seccion === "ffq"} onClick={() => setSeccion("ffq")}>
          Frecuencia de consumo (FFQ)
          {ffqCount > 0 ? (
            <span className="ml-1.5 font-mono text-[11px] text-ink-faint">
              {ffqCount}
            </span>
          ) : null}
        </SubTab>
      </div>

      {seccion === "preferencias" ? (
        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="mb-4">
            <h2 className="kc-eyebrow">Preferencias alimentarias</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Gustos, rechazos y restricciones del paciente. Haz clic para
              editar; se guarda al instante.
            </p>
          </div>
          <div className="space-y-2.5">
            <InlineEditField
              label="Le gustan"
              type="textarea"
              value={foodPreferences ?? ""}
              placeholder="—"
              confirmOnSave={false}
              onSave={bind("food_preferences")}
            />
            <InlineEditField
              label="No le gustan"
              type="textarea"
              value={foodDislikes ?? ""}
              placeholder="—"
              confirmOnSave={false}
              onSave={bind("food_dislikes")}
            />
            <InlineEditField
              label="Restricciones"
              type="textarea"
              value={foodRestrictions ?? ""}
              placeholder="—"
              confirmOnSave={false}
              onSave={bind("food_restrictions")}
            />
          </div>
        </section>
      ) : (
        <FfqView rows={ffqRows} />
      )}
    </div>
  );
}

function SubTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
        active
          ? "border-accent text-ink"
          : "border-transparent text-ink-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
