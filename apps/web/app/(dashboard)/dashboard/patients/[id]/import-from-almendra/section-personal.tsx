"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  parse,
  type ParsedPersonalData,
} from "@/lib/import/almendra/personal-data";

import { updatePatientFromAlmendra } from "./actions";
import {
  ParseDetail,
  InlineError,
  type PatientCurrent,
  type SectionStatus,
} from "./wizard-shared";

const PLACEHOLDER = `Nombre: Sling Julio
Apellido: Balbin Arteaga
Sexo: Hombre
Fecha de nacimiento: 14/01/1990 (36 años)
Estado civil: Soltero
N° Documento: 46467870
Ocupación: Empresario
País de residencia: Perú
Teléfono: +51 993656792
Email: sling_147@hotmail.com`;

// Campos editables del paciente y cómo mostrarlos en el diff.
type FieldKey = keyof ParsedPersonalData;

const FIELD_LABELS: Record<FieldKey, string> = {
  full_name: "Nombre completo",
  gender: "Sexo",
  birth_date: "Fecha de nacimiento",
  civil_status: "Estado civil",
  document_number: "N° de documento",
  document_type: "Tipo de documento",
  occupation: "Ocupación",
  whatsapp_number: "WhatsApp",
  email: "Email",
  country: "País (→ nota)",
};

const ORDER: FieldKey[] = [
  "full_name",
  "gender",
  "birth_date",
  "civil_status",
  "document_number",
  "document_type",
  "occupation",
  "whatsapp_number",
  "email",
  "country",
];

const GENDER_LABELS: Record<string, string> = {
  male: "Masculino",
  female: "Femenino",
  other: "Otro",
};
const DOC_LABELS: Record<string, string> = {
  dni: "DNI",
  ce: "Carné de extranjería",
  passport: "Pasaporte",
  other: "Otro",
};

function displayValue(key: FieldKey, value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (key === "gender") return GENDER_LABELS[String(value)] ?? String(value);
  if (key === "document_type")
    return DOC_LABELS[String(value)] ?? String(value);
  return String(value);
}

function currentFor(current: PatientCurrent, key: FieldKey): string {
  switch (key) {
    case "country":
      return ""; // no hay columna; siempre se agrega como nota
    default:
      return displayValue(key, current[key as keyof PatientCurrent]);
  }
}

type Row = {
  key: FieldKey;
  label: string;
  current: string;
  next: string;
  overwrite: boolean;
};

export function SectionPersonal({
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
  const [parsed, setParsed] = React.useState<ParsedPersonalData | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [ignored, setIgnored] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<Row[]>([]);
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
    const p = result.parsed;
    const nextRows: Row[] = ORDER.filter(
      (k) => p[k] !== undefined && p[k] !== "",
    ).map((k) => {
      const cur = currentFor(current, k);
      const next = displayValue(k, p[k]);
      return {
        key: k,
        label: FIELD_LABELS[k],
        current: cur,
        next,
        // Default: marcar si el campo está vacío en BD; desmarcar si ya tiene
        // valor (no pisar lo que el nutri llenó manualmente).
        overwrite: cur === "",
      };
    });
    setParsed(p);
    setWarnings(result.warnings);
    setIgnored(result.ignoredLines);
    setRows(nextRows);
    onStatus("pasted");
  }

  function toggleRow(key: FieldKey) {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, overwrite: !r.overwrite } : r)),
    );
  }

  function handleConfirm() {
    if (!parsed) return;
    const fields: Partial<ParsedPersonalData> = {};
    for (const r of rows) {
      if (!r.overwrite) continue;
      // Reconstruye el valor crudo (no el display) desde el parsed original.
      (fields[r.key] as ParsedPersonalData[FieldKey]) = parsed[r.key];
    }
    if (Object.keys(fields).length === 0) {
      setError("Marca al menos un campo para guardar.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await updatePatientFromAlmendra(patientId, fields);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast({ variant: "success", title: "✓ Datos personales", description: res.message });
      onStatus("confirmed");
    });
  }

  const selectedCount = rows.filter((r) => r.overwrite).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Copia la pestaña <strong className="text-ink">Datos Personales</strong>{" "}
        de Almendra (Ctrl+A → Ctrl+C) y pégala aquí.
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
        rows={8}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        className="font-mono text-xs"
        aria-label="Datos personales copiados de Almendra"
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
          <p className="text-sm text-ink">
            Detectamos{" "}
            <strong>
              {rows.length} campo{rows.length === 1 ? "" : "s"}
            </strong>
            . Marca cuáles sobrescribir ({selectedCount} seleccionado
            {selectedCount === 1 ? "" : "s"}).
          </p>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-soft text-left">
                  <th className="px-3 py-2 font-medium text-ink-muted">Campo</th>
                  <th className="px-3 py-2 font-medium text-ink-muted">
                    Valor actual
                  </th>
                  <th className="px-3 py-2 font-medium text-ink-muted">
                    Valor nuevo
                  </th>
                  <th className="px-3 py-2 text-center font-medium text-ink-muted">
                    Sobrescribir
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-ink">{r.label}</td>
                    <td className="px-3 py-2 text-ink-muted">
                      {r.current || <span className="opacity-50">vacío</span>}
                    </td>
                    <td className="px-3 py-2 font-medium text-ink">{r.next}</td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={r.overwrite}
                        onChange={() => toggleRow(r.key)}
                        className="size-4 rounded border-border accent-[#1F4E3D]"
                        aria-label={`Sobrescribir ${r.label}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ParseDetail data={parsed} warnings={warnings} ignoredLines={ignored} />

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={isPending || selectedCount === 0}
            >
              {isPending ? "Guardando…" : `Confirmar ${selectedCount} campo(s)`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
