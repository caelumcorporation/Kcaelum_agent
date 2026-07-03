"use client";

import { InlineEditField } from "@/components/dashboard/patients/inline-edit-field";
import type { updatePatientField } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// Sección "Datos personales" como franja ancha con inline-edit (Lote 2). Ocupa
// el ancho completo de la Ficha clínica. 7 campos en grilla. Solo identidad +
// origen; el objetivo se edita en su card del Resumen. La fecha de nacimiento
// es clínicamente sensible → confirma antes de guardar; el resto guarda directo.

const GENDER_OPTIONS = [
  { value: "female", label: "Femenino" },
  { value: "male", label: "Masculino" },
  { value: "other", label: "Otro / prefiere no decir" },
];

// Edad legible a partir de birth_date ISO. "—" si no hay dato válido.
function ageLabel(birthDate: string | null): string {
  if (!birthDate) return "—";
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 && age < 150 ? `${age} años` : "—";
}

// Fecha ISO → dd/mm/aaaa para el modo lectura. "—" si no hay dato válido.
function dateLabel(birthDate: string | null): string {
  if (!birthDate) return "—";
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function DatosPersonalesEditable({
  patientId,
  birthDate,
  gender,
  phone,
  email,
  occupation,
  referralSource,
  action,
}: {
  patientId: string;
  birthDate: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  occupation: string | null;
  referralSource: string | null;
  action: typeof updatePatientField;
}) {
  const bind =
    (field: string) => (next: string | string[] | null) =>
      action(patientId, field, next);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="kc-eyebrow mb-4">Datos personales</h2>
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        {/* Edad: derivada de la fecha de nacimiento → edita birth_date.
            Sensible: confirma antes de guardar. */}
        <InlineEditField
          label="Edad"
          type="date"
          layout="block"
          value={birthDate ?? ""}
          displayValue={ageLabel(birthDate)}
          onSave={bind("birth_date")}
        />
        <InlineEditField
          label="Género"
          type="select"
          layout="block"
          value={gender ?? ""}
          displayValue={
            GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? "—"
          }
          options={GENDER_OPTIONS}
          confirmOnSave={false}
          onSave={bind("gender")}
        />
        {/* Fecha de nacimiento: también clínicamente sensible. */}
        <InlineEditField
          label="Fecha de nacimiento"
          type="date"
          layout="block"
          value={birthDate ?? ""}
          displayValue={dateLabel(birthDate)}
          onSave={bind("birth_date")}
        />
        <InlineEditField
          label="Teléfono"
          type="text"
          inputType="tel"
          layout="block"
          value={phone ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("phone")}
        />
        <InlineEditField
          label="Email"
          type="text"
          inputType="email"
          layout="block"
          value={email ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("email")}
        />
        <InlineEditField
          label="Ocupación"
          type="text"
          layout="block"
          value={occupation ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("occupation")}
        />
        <InlineEditField
          label="Origen"
          type="text"
          layout="block"
          value={referralSource ?? ""}
          placeholder="—"
          confirmOnSave={false}
          onSave={bind("referral_source")}
        />
      </div>
    </section>
  );
}
