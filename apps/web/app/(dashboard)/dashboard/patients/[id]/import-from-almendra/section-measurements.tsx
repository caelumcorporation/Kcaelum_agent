"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

import {
  previewImport,
  confirmImport,
  type PreviewResult,
} from "../measurements/import-from-almendra/actions";
import { InlineError, type SectionStatus } from "./wizard-shared";

const PLACEHOLDER =
  "Fecha\tPeso (kg)\tPorcentaje de grasa (%)\t…\n23/06/2026\t86\t11,69\t…";

type SuccessPreview = Extract<PreviewResult, { ok: true }>;

// Sección 2 · Mediciones. Reusa el parser y las server actions de Fase 1
// (previewMeasurementsImport / confirmMeasurementsImport), pero sin navegar al
// confirmar: reporta el estado al wizard para que el nutri siga con el resto.
export function SectionMeasurements({
  patientId,
  onStatus,
}: {
  patientId: string;
  onStatus: (status: SectionStatus) => void;
}) {
  const { toast } = useToast();
  const [rawText, setRawText] = React.useState("");
  const [preview, setPreview] = React.useState<SuccessPreview | null>(null);
  const [overwrite, setOverwrite] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPreviewing, startPreview] = React.useTransition();
  const [isConfirming, startConfirm] = React.useTransition();

  function handlePreview() {
    setError(null);
    startPreview(async () => {
      const res = await previewImport(patientId, rawText);
      if (!res.ok) {
        setError(res.error);
        setPreview(null);
        return;
      }
      setPreview(res);
      onStatus("pasted");
    });
  }

  function handleConfirm() {
    if (!preview) return;
    setError(null);
    startConfirm(async () => {
      const res = await confirmImport(
        patientId,
        preview.preview,
        !overwrite, // marcado = sobrescribir = NO saltar duplicados
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast({
        variant: "success",
        title: `✓ ${res.inserted} mediciones importadas`,
        description:
          res.skipped > 0 ? `${res.skipped} duplicadas se omitieron.` : undefined,
      });
      onStatus("confirmed");
    });
  }

  const dupCount = preview
    ? preview.preview.filter((r) => preview.duplicates.includes(r.measured_at))
        .length
    : 0;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        En Almendra abre la ficha → tabla de mediciones, haz click en una celda,{" "}
        <kbd className="rounded border border-border bg-surface-soft px-1 py-0.5 font-mono text-[11px]">
          Ctrl+A
        </kbd>{" "}
        →{" "}
        <kbd className="rounded border border-border bg-surface-soft px-1 py-0.5 font-mono text-[11px]">
          Ctrl+C
        </kbd>{" "}
        y pega la tabla (con su encabezado) aquí.
      </p>

      <Textarea
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          if (preview) {
            setPreview(null);
            onStatus("pending");
          }
        }}
        rows={8}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        className="font-mono text-xs"
        aria-label="Tabla de mediciones copiada de Almendra"
      />

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={handlePreview}
          disabled={isPreviewing || rawText.trim() === ""}
        >
          {isPreviewing ? "Procesando…" : "Previsualizar"}
        </Button>
      </div>

      <InlineError message={error} />

      {preview && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 rounded-lg border border-border bg-surface-soft p-4 text-sm">
            <Stat label="Mediciones" value={preview.preview.length} />
            <Stat label="Columnas mapeadas" value={preview.mappedHeaders.length} />
            <Stat label="Ignoradas" value={preview.ignoredHeaders.length} />
            <Stat label="Duplicadas" value={dupCount} />
          </div>

          {preview.skippedRows.length > 0 && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
              {preview.skippedRows.length} fila(s) no se pudieron leer (revisa el
              formato de fecha DD/MM/AAAA).
            </div>
          )}

          {dupCount > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(e) => setOverwrite(e.target.checked)}
                className="size-4 rounded border-border accent-[#1F4E3D]"
              />
              Sobrescribir {dupCount} medición(es) duplicada(s)
              <Badge variant="warn" size="sm">
                {dupCount} dup
              </Badge>
            </label>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={isConfirming || preview.preview.length === 0}
            >
              {isConfirming ? "Importando…" : "Confirmar e importar"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="kc-eyebrow">{label}</p>
      <p className="mt-0.5 font-display-sans text-xl font-semibold text-ink">
        {value}
      </p>
    </div>
  );
}
