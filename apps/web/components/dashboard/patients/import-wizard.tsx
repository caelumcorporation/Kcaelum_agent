"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
} from "lucide-react";

import {
  PATIENT_FIELD_LABELS,
  PRESETS,
  autoDetectMap,
  presetBySource,
  type ImportSource,
  type PatientField,
} from "@/lib/import/presets";
import {
  importPatients,
  parseImportFile,
  type ImportResult,
} from "@/app/(dashboard)/dashboard/patients/import/actions";
import { Select } from "@/components/ui/select";

type Step = 1 | 2 | 3 | 4;
const FIELDS = Object.keys(PATIENT_FIELD_LABELS) as PatientField[];

export function ImportWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [source, setSource] = useState<ImportSource | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [columnMap, setColumnMap] = useState<Record<string, PatientField | "">>(
    {},
  );
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [dedupBy, setDedupBy] = useState<
    "email" | "whatsapp" | "both" | "none"
  >("both");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const preset = source ? presetBySource(source) : undefined;

  async function onFile(file: File | null) {
    if (!file || !source) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const parsed = await parseImportFile(fd);
      if (!parsed.ok) {
        setError(parsed.message);
        return;
      }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setTotalRows(parsed.totalRows);
      setColumnMap(autoDetectMap(parsed.headers, preset));
      setStep(3);
    } catch {
      setError("No se pudo procesar el archivo.");
    } finally {
      setBusy(false);
    }
  }

  const mappedFields = useMemo(
    () => new Set(Object.values(columnMap).filter(Boolean)),
    [columnMap],
  );
  const tieneNombre = mappedFields.has("full_name");

  async function onConfirm() {
    if (!source) return;
    setBusy(true);
    setError(null);
    try {
      const res = await importPatients({
        source,
        fileName,
        columnMap,
        rows,
        excluded: Array.from(excluded),
        dedupBy,
      });
      setResult(res);
      if (!res.ok) setError(res.message);
    } catch {
      setError("No se pudo completar la importación.");
    } finally {
      setBusy(false);
    }
  }

  // Vista de resultado final.
  if (result?.ok) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <CheckCircle2 className="mx-auto size-10 text-accent" aria-hidden="true" />
        <h2 className="mt-3 font-display-sans text-xl font-semibold text-ink">
          Importación completa
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          {result.imported} importados · {result.skipped} duplicados omitidos ·{" "}
          {result.errors} con error
        </p>
        {result.errorDetail.length > 0 ? (
          <ul className="mx-auto mt-4 max-w-md space-y-1 text-left text-xs text-ink-muted">
            {result.errorDetail.map((e) => (
              <li key={e.row}>
                Fila {e.row}: {e.reason}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-6 flex justify-center gap-2">
          <Link
            href="/dashboard/patients"
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Ver pacientes
          </Link>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink"
          >
            Importar otro archivo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Steps step={step} />

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {/* PASO 1 — origen */}
      {step === 1 ? (
        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="kc-eyebrow mb-4">¿De dónde vienen tus pacientes?</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PRESETS.map((p) => (
              <button
                key={p.source}
                type="button"
                onClick={() => {
                  setSource(p.source);
                  setStep(2);
                }}
                className="flex items-center gap-2 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-3 text-sm font-medium text-ink hover:border-accent hover:text-accent"
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* PASO 2 — subir archivo */}
      {step === 2 ? (
        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="kc-eyebrow mb-1">Sube el archivo ({preset?.name})</h2>
          <p className="mb-4 text-sm text-ink-muted">
            CSV, XLSX o XLS. Máx 5 MB, hasta 500 filas.
          </p>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[color:var(--border-strong)] bg-surface-soft p-10 text-center hover:border-accent">
            {busy ? (
              <Loader2 className="size-7 animate-spin text-accent" />
            ) : (
              <UploadCloud className="size-7 text-ink-faint" />
            )}
            <span className="text-sm font-medium text-ink">
              {busy ? "Procesando…" : "Toca para elegir un archivo"}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              disabled={busy}
              onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-4 text-sm text-ink-muted hover:text-ink"
          >
            ← Cambiar origen
          </button>
        </div>
      ) : null}

      {/* PASO 3 — mapeo de columnas */}
      {step === 3 ? (
        <div className="rounded-xl border border-border bg-surface p-5">
          <h2 className="kc-eyebrow mb-1">Mapeo de columnas</h2>
          <p className="mb-4 text-sm text-ink-muted">
            Detectamos {headers.length} columnas en {totalRows} filas. Ajusta el
            destino si hace falta. El nombre completo es obligatorio.
          </p>
          <div className="space-y-2">
            {headers.map((h) => (
              <div
                key={h}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-soft px-3 py-2"
              >
                <span className="min-w-0 flex-1 truncate text-sm text-ink" title={h}>
                  {h}
                </span>
                <Select
                  value={columnMap[h] ?? ""}
                  onChange={(e) =>
                    setColumnMap((m) => ({
                      ...m,
                      [h]: e.target.value as PatientField | "",
                    }))
                  }
                  className="w-auto min-w-[160px]"
                >
                  <option value="">— No importar —</option>
                  {FIELDS.map((f) => (
                    <option key={f} value={f}>
                      {PATIENT_FIELD_LABELS[f]}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          {!tieneNombre ? (
            <p className="mt-3 text-sm text-destructive">
              Asigna una columna a «Nombre completo» para continuar.
            </p>
          ) : null}
          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-sm text-ink-muted hover:text-ink"
            >
              ← Volver
            </button>
            <button
              type="button"
              disabled={!tieneNombre}
              onClick={() => setStep(4)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              Continuar
            </button>
          </div>
        </div>
      ) : null}

      {/* PASO 4 — preview + confirmación */}
      {step === 4 ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-5">
            <h2 className="kc-eyebrow mb-3">Detección de duplicados</h2>
            <Select
              value={dedupBy}
              onChange={(e) =>
                setDedupBy(
                  e.target.value as "email" | "whatsapp" | "both" | "none",
                )
              }
              className="w-auto min-w-[200px]"
            >
              <option value="both">Email y WhatsApp</option>
              <option value="email">Solo email</option>
              <option value="whatsapp">Solo WhatsApp</option>
              <option value="none">No omitir duplicados</option>
            </Select>
            <p className="mt-2 text-xs text-ink-muted">
              Las filas que coincidan con un paciente existente se omiten.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="border-b border-border px-5 py-3">
              <h2 className="kc-eyebrow">
                Vista previa ({Math.min(rows.length, 20)} de {totalRows})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                    <th className="px-3 py-2">Incluir</th>
                    {FIELDS.filter((f) => mappedFields.has(f)).map((f) => (
                      <th key={f} className="px-3 py-2 whitespace-nowrap">
                        {PATIENT_FIELD_LABELS[f]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 20).map((row, idx) => {
                    const incluida = !excluded.has(idx);
                    return (
                      <tr
                        key={idx}
                        className="border-b border-border/60 last:border-0"
                      >
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={incluida}
                            onChange={(e) =>
                              setExcluded((s) => {
                                const next = new Set(s);
                                if (e.target.checked) next.delete(idx);
                                else next.add(idx);
                                return next;
                              })
                            }
                          />
                        </td>
                        {FIELDS.filter((f) => mappedFields.has(f)).map((f) => {
                          const header = Object.entries(columnMap).find(
                            ([, field]) => field === f,
                          )?.[0];
                          const val = header ? row[header] : "";
                          return (
                            <td
                              key={f}
                              className="px-3 py-2 text-ink-muted whitespace-nowrap"
                            >
                              {val != null && val !== "" ? String(val) : "—"}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="text-sm text-ink-muted hover:text-ink"
            >
              ← Ajustar mapeo
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Importar {rows.length - excluded.size} pacientes
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Steps({ step }: { step: Step }) {
  const labels = ["Origen", "Archivo", "Mapeo", "Confirmar"];
  return (
    <ol className="flex items-center gap-2 text-xs">
      {labels.map((l, i) => {
        const n = (i + 1) as Step;
        const active = n === step;
        const done = n < step;
        return (
          <li key={l} className="flex items-center gap-2">
            <span
              className={
                "flex size-6 items-center justify-center rounded-full font-mono text-[11px] " +
                (active
                  ? "bg-accent text-white"
                  : done
                    ? "bg-accent/20 text-accent"
                    : "bg-surface-soft text-ink-faint")
              }
            >
              {n}
            </span>
            <span className={active ? "text-ink" : "text-ink-faint"}>{l}</span>
            {i < labels.length - 1 ? (
              <span className="mx-1 h-px w-5 bg-border" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
