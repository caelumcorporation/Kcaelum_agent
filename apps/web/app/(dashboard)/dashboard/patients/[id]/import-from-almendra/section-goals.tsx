"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { parse, type ParsedGoals } from "@/lib/import/almendra/goals";

import { updatePatientGoalsFromAlmendra } from "./actions";
import {
  ParseDetail,
  InlineError,
  type PatientCurrent,
  type SectionStatus,
} from "./wizard-shared";

const PLACEHOLDER = `Sling Julio desea: Bajar de peso
Motivación: 8
Plazo esperado: 3 meses
Peso meta: 80 kg
Comentarios: Quiere bajar antes del verano`;

export function SectionGoals({
  patientId,
  current,
  onStatus,
}: {
  patientId: string;
  current: PatientCurrent;
  onStatus: (status: SectionStatus) => void;
}) {
  const { toast } = useToast();
  const [rawText, setRawText] = React.useState("");
  const [parsed, setParsed] = React.useState<ParsedGoals | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [ignored, setIgnored] = React.useState<string[]>([]);
  const [writeGoal, setWriteGoal] = React.useState(true);
  const [writeWeight, setWriteWeight] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handlePreview() {
    setError(null);
    const result = parse(rawText);
    if (!result.ok) {
      setError(result.error);
      setParsed(null);
      return;
    }
    setParsed(result.parsed);
    setWarnings(result.warnings);
    setIgnored(result.ignoredLines);
    // Default: marcar si la BD está vacía; respetar lo existente si ya hay.
    setWriteGoal(!current.goal && Boolean(result.parsed.goalText));
    setWriteWeight(
      current.target_weight_kg == null &&
        result.parsed.target_weight_kg !== undefined,
    );
    onStatus("pasted");
  }

  function handleConfirm() {
    if (!parsed) return;
    const fields: { goalText?: string; target_weight_kg?: number } = {};
    if (writeGoal && parsed.goalText) fields.goalText = parsed.goalText;
    if (writeWeight && parsed.target_weight_kg !== undefined)
      fields.target_weight_kg = parsed.target_weight_kg;
    if (Object.keys(fields).length === 0) {
      setError("Marca al menos un objetivo para guardar.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await updatePatientGoalsFromAlmendra(patientId, fields);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast({ variant: "success", title: "✓ Objetivos", description: res.message });
      onStatus("confirmed");
    });
  }

  const hasGoal = Boolean(parsed?.goalText);
  const hasWeight = parsed?.target_weight_kg !== undefined;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Copia la sección <strong className="text-ink">Objetivos</strong> de
        Almendra (deseo, motivación, plazo, peso meta) y pégala aquí.
      </p>

      <Textarea
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          if (parsed) {
            setParsed(null);
            onStatus("pending");
          }
        }}
        rows={6}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        className="font-mono text-xs"
        aria-label="Objetivos copiados de Almendra"
      />

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={handlePreview}
          disabled={rawText.trim() === ""}
        >
          Previsualizar
        </Button>
      </div>

      <InlineError message={error} />

      {parsed && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-lg border border-border bg-surface-soft p-4">
            {hasGoal && (
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={writeGoal}
                  onChange={(e) => setWriteGoal(e.target.checked)}
                  className="mt-0.5 size-4 flex-none rounded border-border accent-[#1F4E3D]"
                />
                <span>
                  <span className="kc-eyebrow block">
                    Objetivo → campo «goal»
                  </span>
                  {current.goal && (
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      Actual: {current.goal}
                    </span>
                  )}
                  <span className="mt-0.5 block font-medium text-ink">
                    {parsed.goalText}
                  </span>
                </span>
              </label>
            )}
            {hasWeight && (
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={writeWeight}
                  onChange={(e) => setWriteWeight(e.target.checked)}
                  className="mt-0.5 size-4 flex-none rounded border-border accent-[#1F4E3D]"
                />
                <span>
                  <span className="kc-eyebrow block">Peso meta</span>
                  {current.target_weight_kg != null && (
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      Actual: {current.target_weight_kg} kg
                    </span>
                  )}
                  <span className="mt-0.5 block font-medium text-ink">
                    {parsed.target_weight_kg} kg
                  </span>
                </span>
              </label>
            )}
            {!hasGoal && !hasWeight && (
              <p className="text-sm text-ink-muted">
                No se detectaron objetivos mapeables.
              </p>
            )}
          </div>

          <ParseDetail data={parsed} warnings={warnings} ignoredLines={ignored} />

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={isPending || (!writeGoal && !writeWeight)}
            >
              {isPending ? "Guardando…" : "Confirmar objetivos"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
