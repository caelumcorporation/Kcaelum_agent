"use client";

import { useState } from "react";

type FieldDef = {
  id: string;
  name: string;
  fieldType: string;
  options: string[] | null;
  isRequired: boolean;
};

type FieldValue = {
  text: string | null;
  number: number | null;
  date: string | null;
  boolean: boolean | null;
};

type Props = {
  patientId: string;
  fields: FieldDef[];
  values: Record<string, FieldValue>;
  saveAction: (fd: FormData) => Promise<void>;
};

export function CustomFieldsForm({ fields, values, saveAction }: Props) {
  const [saving, setSaving] = useState(false);

  if (fields.length === 0) return null;

  async function handleSubmit(fd: FormData) {
    setSaving(true);
    try {
      await saveAction(fd);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form action={handleSubmit} className="space-y-3">
      {fields.map((field) => {
        const value = values[field.id];
        const name = `cf_${field.id}`;
        return (
          <div key={field.id} className="space-y-1">
            <label
              htmlFor={name}
              className="block text-sm font-medium text-ink"
            >
              {field.name}
              {field.isRequired ? (
                <span className="ml-1 text-destructive">*</span>
              ) : null}
            </label>
            {renderInput(field, name, value)}
          </div>
        );
      })}
      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center rounded-lg bg-[#1F4E3D] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar campos"}
        </button>
      </div>
    </form>
  );
}

function renderInput(
  field: FieldDef,
  name: string,
  value: FieldValue | undefined,
) {
  const baseInput =
    "h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink";

  switch (field.fieldType) {
    case "number":
      return (
        <input
          id={name}
          name={name}
          type="number"
          step="any"
          required={field.isRequired}
          defaultValue={value?.number != null ? String(value.number) : ""}
          className={baseInput}
        />
      );
    case "date":
      return (
        <input
          id={name}
          name={name}
          type="date"
          required={field.isRequired}
          defaultValue={value?.date ? value.date.slice(0, 10) : ""}
          className={baseInput}
        />
      );
    case "boolean":
      return (
        <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
          <input
            id={name}
            name={name}
            type="checkbox"
            defaultChecked={value?.boolean === true}
            className="size-4 rounded border-border accent-[#1F4E3D]"
          />
          Sí
        </label>
      );
    case "select":
      return (
        <select
          id={name}
          name={name}
          required={field.isRequired}
          defaultValue={value?.text ?? ""}
          className={baseInput}
        >
          <option value="">—</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    case "text":
    default:
      return (
        <input
          id={name}
          name={name}
          type="text"
          required={field.isRequired}
          defaultValue={value?.text ?? ""}
          className={baseInput}
        />
      );
  }
}
