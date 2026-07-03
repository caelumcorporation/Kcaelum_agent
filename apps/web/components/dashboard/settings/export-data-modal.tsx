"use client";

import { useMemo, useState } from "react";
import { Check, Download, FileText, Loader2, Users, X } from "lucide-react";

import { Select } from "@/components/ui/select";

export type ExportPatient = { id: string; full_name: string };

// Ítems del selector (mockup bloque D · 17). El endpoint existente
// /api/patients/[id]/export SIEMPRE arma el ZIP completo (ficha, mediciones,
// planes, etc.); estos toggles son la UI del mockup y sirven de afordancia.
// El tamaño es una estimación de referencia, no el peso real del archivo.
type ExportItem = {
  key: string;
  label: string;
  size: string;
  /** Disponible en el ZIP que devuelve el backend. */
  available: boolean;
  defaultChecked: boolean;
};

const ITEMS: ExportItem[] = [
  {
    key: "ficha",
    label: "Ficha clínica (PDF)",
    size: "24 KB",
    available: true,
    defaultChecked: true,
  },
  {
    key: "mediciones",
    label: "Mediciones (CSV)",
    size: "6 KB",
    available: true,
    defaultChecked: true,
  },
  {
    key: "planes",
    label: "Planes alimenticios (PDF)",
    size: "312 KB",
    available: true,
    defaultChecked: true,
  },
  {
    key: "whatsapp",
    label: "Conversaciones de WhatsApp",
    size: "1.2 MB",
    available: false,
    defaultChecked: false,
  },
];

// Tamaños aproximados en KB para el total estimado.
const SIZE_KB: Record<string, number> = {
  ficha: 24,
  mediciones: 6,
  planes: 312,
  whatsapp: 1228,
};

function formatSize(kb: number): string {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${Math.round(kb)} KB`;
}

export function ExportDataModal({ patients }: { patients: ExportPatient[] }) {
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState<string>(patients[0]?.id ?? "");
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ITEMS.map((i) => [i.key, i.defaultChecked])),
  );
  const [downloading, setDownloading] = useState(false);

  const selected = ITEMS.filter((i) => checked[i.key]);
  const total = useMemo(
    () =>
      ITEMS.reduce(
        (sum, i) => (checked[i.key] ? sum + (SIZE_KB[i.key] ?? 0) : sum),
        0,
      ),
    [checked],
  );

  const patientName =
    patients.find((p) => p.id === patientId)?.full_name ?? "—";

  function toggle(item: ExportItem) {
    if (!item.available) return;
    setChecked((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
  }

  function download() {
    if (!patientId) return;
    setDownloading(true);
    // El backend arma el ZIP completo; abrimos el endpoint existente.
    window.location.href = `/api/patients/${patientId}/export`;
    // Damos un margen para que arranque la descarga antes de cerrar.
    setTimeout(() => {
      setDownloading(false);
      setOpen(false);
    }, 1200);
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-3 flex items-center gap-2">
        <Download className="size-5 text-accent" />
        <h2 className="kc-eyebrow">Exportar datos de un paciente (habeas data)</h2>
      </div>
      <p className="text-sm text-ink-muted">
        Descarga toda la información de un paciente en un archivo ZIP: ficha
        clínica, mediciones, planes y metadata de pagos. Cumple el derecho de
        portabilidad de datos (Ley N° 29733).
      </p>
      <button
        type="button"
        disabled={patients.length === 0}
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-foreground disabled:opacity-50"
      >
        <Download className="size-4" /> Exportar datos de un paciente
      </button>
      {patients.length === 0 ? (
        <p className="mt-2 font-mono text-[10px] text-ink-faint">
          No tienes pacientes registrados todavía.
        </p>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
            {/* Cabecera */}
            <div className="relative border-b border-border px-7 pb-4 pt-6">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-5 top-5 text-ink-faint hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-4" />
              </button>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                Exportar datos
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold leading-none tracking-tight text-ink">
                Datos de {patientName}
              </div>
              <p className="mt-2 text-[13px] text-ink-muted">
                Elige qué incluir. Se descarga como un archivo ZIP.
              </p>
            </div>

            {/* Selector de paciente */}
            <div className="px-7 pt-5">
              <label
                htmlFor="export-patient"
                className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint"
              >
                <Users className="size-3" /> Paciente
              </label>
              <Select
                id="export-patient"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </Select>
            </div>

            {/* Ítems */}
            <div className="px-7 py-4">
              <div className="flex flex-col gap-2.5">
                {ITEMS.map((item) => {
                  const isChecked = !!checked[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggle(item)}
                      disabled={!item.available}
                      className="flex items-center justify-between rounded-lg border border-border px-3.5 py-3 text-left disabled:cursor-not-allowed"
                      style={{
                        background: isChecked ? "var(--bg-soft)" : "var(--bg-elevated)",
                        opacity: item.available ? 1 : 0.65,
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className="grid size-[18px] flex-none place-items-center rounded-[5px] border-[1.5px]"
                          style={{
                            borderColor: isChecked ? "#1F4E3D" : "#D8CFB8",
                            background: isChecked ? "#1F4E3D" : "#fff",
                          }}
                        >
                          {isChecked ? (
                            <Check className="size-3 text-white" />
                          ) : null}
                        </span>
                        <span className="flex items-center gap-2 text-[13.5px] text-ink">
                          <FileText className="size-3.5 text-ink-faint" />
                          {item.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 font-mono text-[11px] text-ink-faint">
                        {!item.available ? (
                          <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.1em]">
                            Próximamente
                          </span>
                        ) : null}
                        {item.size}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer total + descargar */}
            <div className="flex items-center justify-between border-t border-border bg-surface-soft px-7 py-4">
              <span className="font-mono text-[11px] text-ink-muted">
                {selected.length} elemento{selected.length === 1 ? "" : "s"} ·{" "}
                <strong className="text-ink">~{formatSize(total)}</strong>
              </span>
              <button
                type="button"
                disabled={downloading || selected.length === 0}
                onClick={download}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                Descargar ZIP
              </button>
            </div>
            <p className="px-7 pb-4 font-mono text-[10px] leading-relaxed text-ink-faint">
              Nota: el ZIP que genera el servidor incluye todos los datos
              disponibles del paciente. Los tamaños son una estimación de
              referencia.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
