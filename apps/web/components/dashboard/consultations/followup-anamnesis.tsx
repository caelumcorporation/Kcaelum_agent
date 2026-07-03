"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useAutosave } from "@/lib/hooks/use-autosave";

export type PreviousAnamnesis = {
  text: string | null;
  compliance: number | null;
  symptoms: string[];
  medicationChanges: string | null;
};

const SYMPTOMS = [
  "Energía baja",
  "Mal sueño",
  "Hambre constante",
  "Ansiedad",
  "Digestión pesada",
  "Estreñimiento",
  "Antojos dulces",
  "Dolor de cabeza",
];

export function FollowupAnamnesis({
  patientName,
  defaultAnamnesis,
  saveAction,
  autosaveAction,
  previousAnamnesis,
  adherenceAlert,
  adherenceReportHref,
  headerRight,
}: {
  patientName: string;
  defaultAnamnesis: string;
  saveAction: (formData: FormData) => void;
  autosaveAction?: (data: {
    anamnesis_text: string | null;
    reported_compliance: number | null;
    medication_changes: string | null;
    symptoms: string[];
  }) => Promise<{ savedAt: string }>;
  previousAnamnesis: PreviousAnamnesis | null;
  adherenceAlert: string | null;
  adherenceReportHref?: string;
  headerRight?: React.ReactNode;
}) {
  const [text, setText] = useState(defaultAnamnesis);
  // C5: sin respuesta por defecto (null) para no sesgar la data si el nutri no
  // ajusta el slider. Se registra solo cuando lo arrastra.
  const [compliance, setCompliance] = useState<number | null>(null);
  const [medication, setMedication] = useState("");
  const [symptoms, setSymptoms] = useState<Set<string>>(new Set());
  const [showCopy, setShowCopy] = useState(false);

  // Autoguardado universal: cualquier cambio en relato/síntomas/cumplimiento/
  // medicación se persiste con debounce sin depender del botón Continuar.
  const autosaveValue = useMemo(
    () => ({
      anamnesis_text: text.trim() === "" ? null : text,
      reported_compliance: compliance,
      medication_changes: medication.trim() === "" ? null : medication,
      symptoms: Array.from(symptoms).sort(),
    }),
    [text, compliance, medication, symptoms],
  );
  const { state, lastSavedAt, flush } = useAutosave({
    value: autosaveValue,
    debounceMs: 800,
    onSave: async (data) => {
      if (!autosaveAction) return;
      await autosaveAction(data);
    },
  });
  // Marca que el relato proviene de la anamnesis anterior (badge "Copiado · editado").
  const [copiedFromPrevious, setCopiedFromPrevious] = useState(false);

  const applyCopy = () => {
    if (!previousAnamnesis) return;
    setText(previousAnamnesis.text ?? "");
    if (previousAnamnesis.compliance != null)
      setCompliance(previousAnamnesis.compliance);
    setMedication(previousAnamnesis.medicationChanges ?? "");
    setSymptoms(new Set(previousAnamnesis.symptoms));
    setCopiedFromPrevious(true);
    setShowCopy(false);
  };

  const toggleSymptom = (s: string) => {
    setSymptoms((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="kc-eyebrow mb-1.5">Paso 1 · Anamnesis · Control</p>
          <h2 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-ink">
            ¿Cómo se sintió {patientName}?
          </h2>
        </div>
        {headerRight}
      </div>

      {/* Alerta de adherencia */}
      {adherenceAlert ? (
        <div
          className="mb-5 flex items-start gap-3 rounded-[10px] px-4 py-3.5"
          style={{
            background: "#FBEDEC",
            border: "1px solid #E7BDB9",
            borderLeft: "4px solid #B3261E",
          }}
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            style={{ color: "#B3261E" }}
            aria-hidden="true"
          />
          <div className="flex-1">
            <p className="text-[13px] font-semibold text-ink">
              {adherenceAlert}
            </p>
            <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: "#7C4A45" }}>
              Conversar antes de ajustar el plan.{" "}
              {adherenceReportHref ? (
                <Link
                  href={adherenceReportHref}
                  className="font-medium underline underline-offset-2"
                  style={{ color: "#B3261E" }}
                >
                  Ver reporte →
                </Link>
              ) : null}
            </p>
          </div>
        </div>
      ) : null}

      {/* Quick action: copiar anamnesis anterior */}
      {previousAnamnesis &&
      (previousAnamnesis.text ||
        previousAnamnesis.symptoms.length > 0 ||
        previousAnamnesis.medicationChanges) ? (
        <button
          type="button"
          onClick={() => setShowCopy(true)}
          className="mb-5 flex w-full items-center gap-2.5 rounded-lg border border-dashed border-border-strong bg-surface-soft px-3.5 py-2.5 text-left transition-colors hover:border-accent"
        >
          <Copy className="size-3.5 text-accent" aria-hidden="true" />
          <span className="text-[13px] font-medium text-accent">
            Copiar anamnesis de consulta anterior
          </span>
        </button>
      ) : null}

      <form action={saveAction} className="space-y-5">
        <input type="hidden" name="is_first_visit" value="false" />
        <div>
          <label className="kc-eyebrow mb-1.5 flex items-center gap-2">
            <span>Relato de la semana</span>
            {copiedFromPrevious ? (
              <span
                className="rounded-[5px] px-1.5 py-px text-[10px] font-medium normal-case tracking-normal"
                style={{
                  color: "#1F4E3D",
                  background: "rgba(31,78,61,0.08)",
                  border: "1px solid rgba(31,78,61,0.2)",
                }}
              >
                Copiado · editado
              </span>
            ) : null}
          </label>
          <Textarea
            name="anamnesis_text"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cómo se sintió, energía, apetito, adherencia percibida…"
          />
        </div>
        <div>
          <label className="kc-eyebrow mb-2 block">Síntomas</label>
          <div className="flex flex-wrap gap-2">
            {SYMPTOMS.map((s) => (
              <label key={s} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="symptoms"
                  value={s}
                  checked={symptoms.has(s)}
                  onChange={() => toggleSymptom(s)}
                  className="peer sr-only"
                />
                <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-ink-muted transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:font-medium peer-checked:text-white">
                  {s}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div>
          <label className="kc-eyebrow mb-3 block">
            Cumplimiento del plan reportado
          </label>
          <div className="flex items-center gap-4">
            <input
              type="range"
              name="reported_compliance"
              min={0}
              max={100}
              value={compliance ?? 50}
              onChange={(e) => setCompliance(Number(e.target.value))}
              aria-label="Cumplimiento del plan reportado"
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-accent [&::-moz-range-thumb]:shadow-[0_0_0_1px_#1F4E3D] [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_#1F4E3D]"
              style={{
                background: `linear-gradient(to right, #1F4E3D 0%, #1F4E3D ${compliance ?? 50}%, #D8CFB8 ${compliance ?? 50}%, #D8CFB8 100%)`,
              }}
            />
            <span className="min-w-[58px] text-right font-display text-2xl font-extrabold leading-none text-accent">
              {compliance == null ? "—" : `${compliance}%`}
            </span>
          </div>
        </div>
        <div>
          <label className="kc-eyebrow mb-1.5 block">Cambios en medicación</label>
          <Textarea
            name="medication_changes"
            rows={2}
            value={medication}
            onChange={(e) => setMedication(e.target.value)}
            placeholder="Nuevos medicamentos, suspensiones, dosis…"
          />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
          {autosaveAction ? (
            <AutosaveIndicator
              state={state}
              lastSavedAt={lastSavedAt}
              onRetry={() => void flush()}
            />
          ) : (
            <span />
          )}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            onClick={() => void flush()}
          >
            Continuar →
          </Button>
        </div>
      </form>

      {/* Modal de preview de copia */}
      {showCopy && previousAnamnesis ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          onClick={() => setShowCopy(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-1 font-display-sans text-lg font-semibold text-ink">
              Copiar anamnesis anterior
            </h3>
            <p className="mb-4 text-sm text-ink-muted">
              Se copiarán estos campos al formulario actual. Podrás editarlos
              antes de guardar.
            </p>
            <div className="space-y-3 rounded-lg border border-border bg-surface-soft p-4 text-sm">
              <div>
                <span className="kc-eyebrow mb-1 block">Relato</span>
                <p className="line-clamp-4 text-ink">
                  {previousAnamnesis.text || "—"}
                </p>
              </div>
              {previousAnamnesis.symptoms.length > 0 ? (
                <div>
                  <span className="kc-eyebrow mb-1 block">Síntomas</span>
                  <p className="text-ink">
                    {previousAnamnesis.symptoms.join(" · ")}
                  </p>
                </div>
              ) : null}
              {previousAnamnesis.compliance != null ? (
                <div>
                  <span className="kc-eyebrow mb-1 block">Cumplimiento</span>
                  <p className="text-ink">{previousAnamnesis.compliance}%</p>
                </div>
              ) : null}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowCopy(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={applyCopy}
              >
                Copiar al formulario
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
