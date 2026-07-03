"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import type { KcaelumColumn } from "@/lib/import/almendra-measurements";

import { confirmImport, previewImport, type PreviewResult } from "./actions";

// Etiquetas cortas para las columnas mapeadas en la tabla de preview.
const SHORT_LABELS: Record<KcaelumColumn, string> = {
  weight_kg: "Peso",
  body_fat_percent: "% Grasa",
  muscle_mass_kg: "M. magra",
  waist_cm: "Cintura",
  hip_cm: "Cadera",
  arm_cm: "Brazo",
  biceps_flexed_cm: "Brazo flex.",
  thigh_cm: "Muslo",
  subscapular_skinfold_mm: "P. subesc.",
  triceps_skinfold_mm: "P. trícep.",
  biceps_skinfold_mm: "P. bícep.",
  abdominal_skinfold_mm: "P. abdom.",
  supraspinal_skinfold_mm: "P. supraesp.",
  thigh_skinfold_mm: "P. muslo",
  calf_skinfold_mm: "P. pierna",
  suprailiac_skinfold_mm: "P. cresta il.",
};

const PREVIEW_LIMIT = 10;

type SuccessPreview = Extract<PreviewResult, { ok: true }>;

export function ImportForm({
  patientId,
  patientName,
}: {
  patientId: string;
  patientName: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [rawText, setRawText] = React.useState("");
  const [preview, setPreview] = React.useState<SuccessPreview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [overwriteDuplicates, setOverwriteDuplicates] = React.useState(false);
  const [isPreviewing, startPreview] = React.useTransition();
  const [isConfirming, startConfirm] = React.useTransition();

  function handlePreview() {
    setError(null);
    startPreview(async () => {
      const result = await previewImport(patientId, rawText);
      if (!result.ok) {
        setError(result.error);
        setPreview(null);
        return;
      }
      setPreview(result);
    });
  }

  function handleCancel() {
    setPreview(null);
    setError(null);
  }

  function handleConfirm() {
    if (!preview) return;
    setError(null);
    startConfirm(async () => {
      const result = await confirmImport(
        patientId,
        preview.preview,
        !overwriteDuplicates, // checkbox marcado = sobrescribir = NO saltar
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast({
        variant: "success",
        title: `✓ ${result.inserted} mediciones importadas`,
        description:
          result.skipped > 0
            ? `${result.skipped} duplicadas se omitieron.`
            : undefined,
      });
      router.push(`/dashboard/patients/${patientId}/measurements`);
      router.refresh();
    });
  }

  // ── Vista de edición (textarea) ──
  if (!preview) {
    return (
      <div className="rounded-xl border border-border bg-card p-7">
        <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
          Pega la tabla de {patientName}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          El texto pegado se ve mejor con las columnas alineadas. No pasa nada a
          la base de datos hasta que confirmes en el siguiente paso.
        </p>

        <Textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={10}
          spellCheck={false}
          placeholder="Fecha	Peso (kg)	Porcentaje de grasa (%)	…&#10;23/06/2026	86	11,69	…"
          className="mt-4 font-mono text-xs"
          aria-label="Tabla copiada de Almendra"
        />

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            onClick={handlePreview}
            disabled={isPreviewing || rawText.trim() === ""}
          >
            {isPreviewing ? "Procesando…" : "Previsualizar"}
          </Button>
        </div>
      </div>
    );
  }

  // ── Vista de preview ──
  const duplicateSet = new Set(preview.duplicates);
  // Columnas mapeadas (excluye measured_at, que va como la columna Fecha).
  const mappedCols = preview.mappedHeaders
    .map((h) => h.kcaelum)
    .filter((k): k is KcaelumColumn => k !== "measured_at");
  const visibleRows = preview.preview.slice(0, PREVIEW_LIMIT);
  const dupCount = preview.preview.filter((r) =>
    duplicateSet.has(r.measured_at),
  ).length;
  const rowWarnings = preview.preview.flatMap((r) => r.warnings);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-7">
        <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
          Revisa antes de importar
        </h2>

        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Mediciones" value={preview.preview.length} />
          <Stat label="Columnas mapeadas" value={preview.mappedHeaders.length} />
          <Stat
            label="Columnas ignoradas"
            value={preview.ignoredHeaders.length}
          />
          <Stat label="Fechas duplicadas" value={dupCount} />
        </dl>

        {dupCount > 0 && (
          <p className="mt-3 text-xs text-ink-muted">
            Hay {dupCount} fila(s) con fecha duplicada (ya existe en la base de
            datos o se repite dentro del pegado). Por defecto se omiten; marca
            la casilla para sobrescribirlas.
          </p>
        )}
      </div>

      {/* Filas descartadas */}
      {preview.skippedRows.length > 0 && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4" aria-hidden="true" />
            {preview.skippedRows.length} fila(s) no se pudieron leer
          </div>
          <ul className="mt-2 space-y-1.5">
            {preview.skippedRows.map((s, i) => (
              <li key={i} className="text-xs">
                <span className="font-medium">{s.reason}</span>
                {s.rawLine.trim() !== "" && (
                  <span className="ml-1 font-mono text-destructive/70">
                    {truncate(s.rawLine, 80)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Advertencias de celdas no numéricas */}
      {rowWarnings.length > 0 && (
        <div className="rounded-md border border-[rgba(212,184,114,0.4)] bg-[rgba(212,184,114,0.12)] p-4 text-sm text-[#6B4D0F]">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4" aria-hidden="true" />
            {rowWarnings.length} celda(s) con valores no numéricos (se guardan
            como vacías)
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            {rowWarnings.slice(0, 8).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
            {rowWarnings.length > 8 && (
              <li className="opacity-70">
                …y {rowWarnings.length - 8} más.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Tabla de preview */}
      {visibleRows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                {mappedCols.map((c) => (
                  <TableHead key={c} className="whitespace-nowrap">
                    {SHORT_LABELS[c]}
                  </TableHead>
                ))}
                <TableHead className="text-right">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.map((row, i) => {
                const isDup = duplicateSet.has(row.measured_at);
                return (
                  <TableRow key={i}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {row.measured_at}
                    </TableCell>
                    {mappedCols.map((c) => (
                      <TableCell key={c} className="whitespace-nowrap text-xs">
                        {formatCell(row.values[c])}
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      {isDup ? (
                        <Badge variant="warn" size="sm">
                          Duplicada
                        </Badge>
                      ) : (
                        <Badge variant="accent" size="sm">
                          Nueva
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {preview.preview.length > PREVIEW_LIMIT && (
            <p className="border-t border-border px-4 py-2 text-xs text-ink-muted">
              Mostrando las primeras {PREVIEW_LIMIT} de{" "}
              {preview.preview.length} mediciones.
            </p>
          )}
        </div>
      )}

      {/* Columnas ignoradas (collapsible) */}
      {preview.ignoredHeaders.length > 0 && (
        <details className="rounded-xl border border-border bg-surface-soft px-5 py-4">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
            <ChevronDown className="size-4" aria-hidden="true" />
            Columnas ignoradas ({preview.ignoredHeaders.length}) — derivadas,
            Kcaelum las calcula automáticamente
          </summary>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {preview.ignoredHeaders.map((h, i) => (
              <span
                key={i}
                className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs text-ink-muted"
              >
                {h}
              </span>
            ))}
          </div>
        </details>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={overwriteDuplicates}
            onChange={(e) => setOverwriteDuplicates(e.target.checked)}
            className="size-4 rounded border-border accent-[#1F4E3D]"
          />
          Sobrescribir duplicados
        </label>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={handleCancel}
            disabled={isConfirming}
          >
            Cancelar y editar
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isConfirming || preview.preview.length === 0}
          >
            {isConfirming ? "Importando…" : "Confirmar e importar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="kc-eyebrow">{label}</dt>
      <dd className="mt-1 font-display-sans text-2xl font-semibold text-ink">
        {value}
      </dd>
    </div>
  );
}

function formatCell(v: number | null | undefined): string {
  if (v == null) return "—";
  return String(v);
}

function truncate(s: string, max: number): string {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}
