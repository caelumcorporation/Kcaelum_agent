"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";

import { parse as parseHealth } from "@/lib/import/almendra/health-conditions";
import { parse as parseFoodPrefs } from "@/lib/import/almendra/food-preferences";

import {
  SectionShell,
  type SectionKey,
  type SectionStatus,
  type PatientCurrent,
} from "./wizard-shared";
import { SectionPersonal } from "./section-personal";
import { SectionMeasurements } from "./section-measurements";
import { SectionGoals } from "./section-goals";
import { SectionTextNote } from "./section-text-note";
import { SectionMealPlan } from "./section-meal-plan";
import {
  importHealthConditionsFromAlmendra,
  importFoodPreferencesFromAlmendra,
} from "./actions";

const SECTION_META: { key: SectionKey; title: string; description: string }[] = [
  { key: "personal", title: "Datos personales", description: "Nombre, sexo, documento, contacto" },
  { key: "measurements", title: "Mediciones", description: "Histórico de la tabla de Almendra" },
  { key: "goals", title: "Objetivos", description: "Deseo, plazo, motivación, peso meta" },
  { key: "health", title: "Condiciones de salud", description: "Diagnósticos, alergias, medicación → nota" },
  { key: "preferences", title: "Preferencias alimentarias", description: "Preferidos, rechazados, alergias → nota" },
  { key: "plan", title: "Plan alimenticio vigente", description: "Crea un plan con las comidas como texto" },
];

const INITIAL_STATUS: Record<SectionKey, SectionStatus> = {
  personal: "pending",
  measurements: "pending",
  goals: "pending",
  health: "pending",
  preferences: "pending",
  plan: "pending",
};

export function ImportWizard({
  patientId,
  current,
}: {
  patientId: string;
  current: PatientCurrent;
}) {
  const [statuses, setStatuses] =
    React.useState<Record<SectionKey, SectionStatus>>(INITIAL_STATUS);
  const [openKey, setOpenKey] = React.useState<SectionKey | null>("personal");

  function setStatus(key: SectionKey, status: SectionStatus) {
    setStatuses((prev) => ({ ...prev, [key]: status }));
  }

  function toggle(key: SectionKey) {
    setOpenKey((prev) => (prev === key ? null : key));
  }

  function skip(key: SectionKey) {
    setStatus(key, "skipped");
    setOpenKey((prev) => (prev === key ? null : prev));
  }

  const confirmedCount = Object.values(statuses).filter(
    (s) => s === "confirmed",
  ).length;
  const skippedCount = Object.values(statuses).filter(
    (s) => s === "skipped",
  ).length;
  const resolvedCount = confirmedCount + skippedCount;

  function renderBody(key: SectionKey) {
    switch (key) {
      case "personal":
        return (
          <SectionPersonal
            patientId={patientId}
            current={current}
            onStatus={(s) => setStatus("personal", s)}
          />
        );
      case "measurements":
        return (
          <SectionMeasurements
            patientId={patientId}
            onStatus={(s) => setStatus("measurements", s)}
          />
        );
      case "goals":
        return (
          <SectionGoals
            patientId={patientId}
            current={current}
            onStatus={(s) => setStatus("goals", s)}
          />
        );
      case "health":
        return (
          <SectionTextNote
            patientId={patientId}
            toastTitle="Condiciones de salud"
            intro="Copia diagnósticos, alergias y medicación de Almendra. Se guardará como una nota en la ficha del paciente."
            placeholder={
              "Diabetes tipo 2\nHipertensión arterial\nAlergia: penicilina\nMedicación actual: metformina 850mg, losartán 50mg"
            }
            parseFn={parseHealth}
            confirmFn={importHealthConditionsFromAlmendra}
            onStatus={(s) => setStatus("health", s)}
          />
        );
      case "preferences":
        return (
          <SectionTextNote
            patientId={patientId}
            toastTitle="Preferencias alimentarias"
            intro="Copia alimentos preferidos, rechazados y alergias alimentarias. Se guardará como una nota en la ficha."
            placeholder={
              "Le gusta: pollo, quinua, palta\nNo le gusta: hígado, coliflor\nAlergias: maní, mariscos"
            }
            parseFn={parseFoodPrefs}
            confirmFn={importFoodPreferencesFromAlmendra}
            onStatus={(s) => setStatus("preferences", s)}
          />
        );
      case "plan":
        return (
          <SectionMealPlan
            patientId={patientId}
            onStatus={(s) => setStatus("plan", s)}
          />
        );
    }
  }

  return (
    <div className="space-y-3">
      {SECTION_META.map((meta, i) => (
        <SectionShell
          key={meta.key}
          index={i + 1}
          title={meta.title}
          description={meta.description}
          status={statuses[meta.key]}
          isOpen={openKey === meta.key}
          onToggle={() => toggle(meta.key)}
          onSkip={() => skip(meta.key)}
        >
          {renderBody(meta.key)}
        </SectionShell>
      ))}

      {/* Resumen del progreso */}
      <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-soft px-5 py-4">
        <CheckCircle2
          className={
            resolvedCount === SECTION_META.length
              ? "size-5 flex-none text-accent"
              : "size-5 flex-none text-ink-muted"
          }
          aria-hidden="true"
        />
        <p className="text-sm text-ink">
          {resolvedCount === 0 ? (
            <>Aún no confirmas ninguna sección. Puedes saltar las que no tengas.</>
          ) : (
            <>
              <strong>
                {confirmedCount} sección{confirmedCount === 1 ? "" : "es"}{" "}
                confirmada{confirmedCount === 1 ? "" : "s"}
              </strong>
              {skippedCount > 0 && <>, {skippedCount} saltada(s)</>}.{" "}
              {resolvedCount === SECTION_META.length
                ? "¡Migración completa!"
                : `${SECTION_META.length - resolvedCount} pendiente(s).`}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
