"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { PhoneInput } from "@/components/ui/phone-input";
import { PatientCreatedModal } from "@/components/dashboard/patient-created-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createPatient } from "@/app/(dashboard)/dashboard/patients/new/actions";
import { useUnsavedChanges } from "@/lib/hooks/use-unsaved-changes";
import { isValidEmail } from "@/lib/validation";
import { cn } from "@/lib/utils";

const DRAFT_KEY = "kcaelum:patient-draft";

type Draft = {
  full_name: string;
  email: string;
  birth_date: string;
  gender: string;
};

const EMPTY_DRAFT: Draft = {
  full_name: "",
  email: "",
  birth_date: "",
  gender: "",
};

type CreatedPatient = {
  id: string;
  full_name: string;
  whatsapp_number: string | null;
};

// Edad cumplida a partir de una fecha ISO (YYYY-MM-DD). null si la fecha no
// es válida o está vacía.
function calcAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

// Form de CREAR mínimo (Bloque 0): nombre + WhatsApp + correo + fecha de
// nacimiento + género. Tras crear, muestra el modal post-creación. Incluye
// autoguardado de borrador en localStorage (D.2) y aviso de cambios sin
// guardar (D.1). El teléfono usa el primitivo <PhoneInput /> (E.164).
export function PatientCreateForm({
  serverError,
}: {
  serverError?: string;
}) {
  const [fields, setFields] = useState<Draft>(EMPTY_DRAFT);
  const [phone, setPhone] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(serverError ?? null);
  // Id del paciente ya existente cuando el WhatsApp está duplicado (bloque C1).
  const [existingPatientId, setExistingPatientId] = useState<string | null>(
    null,
  );
  const [created, setCreated] = useState<CreatedPatient | null>(null);

  // Banner de recuperación de borrador.
  const [draftFound, setDraftFound] = useState<Draft | null>(null);
  const restoredRef = useRef(false);

  useUnsavedChanges(isDirty && !created);

  const age = calcAge(fields.birth_date);
  const emailInvalid =
    emailTouched && fields.email.trim() !== "" && !isValidEmail(fields.email);

  // Al montar: si hay borrador previo, ofrecer recuperarlo.
  useEffect(() => {
    if (restoredRef.current) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Draft>;
      const draft: Draft = {
        full_name: parsed.full_name ?? "",
        email: parsed.email ?? "",
        birth_date: parsed.birth_date ?? "",
        gender: parsed.gender ?? "",
      };
      // Solo ofrecer si el borrador tiene algún contenido.
      if (Object.values(draft).some((v) => v.trim() !== "")) {
        setDraftFound(draft);
      }
    } catch {
      // Borrador corrupto: ignorar.
    }
  }, []);

  // Autoguardado cada 30s mientras hay cambios sin guardar (solo campos del
  // form; nunca tokens ni datos sensibles). El WhatsApp NO se guarda en el
  // borrador (lo gestiona el primitivo PhoneInput, fuera del estado serializado).
  useEffect(() => {
    if (!isDirty || created) return;
    const t = setInterval(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(fields));
      } catch {
        // Cuota/SSR: ignorar.
      }
    }, 30000);
    return () => clearInterval(t);
  }, [fields, isDirty, created]);

  function update<K extends keyof Draft>(key: K, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }

  function recoverDraft() {
    if (!draftFound) return;
    setFields(draftFound);
    setIsDirty(true);
    setDraftFound(null);
    restoredRef.current = true;
  }

  function discardDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignorar
    }
    setDraftFound(null);
    restoredRef.current = true;
  }

  async function handleSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    setExistingPatientId(null);
    const result = await createPatient(formData);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      setExistingPatientId(result.existingPatientId ?? null);
      return;
    }
    // Éxito: limpiar borrador y mostrar modal post-creación.
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignorar
    }
    setIsDirty(false);
    setCreated(result);
  }

  return (
    <>
      {draftFound ? (
        <div className="rounded-xl border border-accent/40 bg-accent-glow p-4">
          <p className="text-sm font-medium text-ink">
            ¿Recuperar borrador anterior?
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Encontramos datos sin guardar de un paciente que empezaste a
            registrar.
          </p>
          <div className="mt-3 flex gap-2">
            <Button type="button" size="sm" onClick={recoverDraft}>
              Sí, recuperar
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={discardDraft}
            >
              Descartar
            </Button>
          </div>
        </div>
      ) : null}

      <form action={handleSubmit} className="space-y-8">
        <section className="space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Datos básicos
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Solo lo mínimo para registrar al paciente y enviarle su
              cuestionario. El resto se completa después.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="full_name">
              Nombre completo
              <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="full_name"
              name="full_name"
              required
              value={fields.full_name}
              onChange={(e) => update("full_name", e.target.value)}
              placeholder="Juan Pérez Quispe"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="whatsapp_number">
              WhatsApp
              <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <PhoneInput
              name="whatsapp_number"
              required
              defaultCountry="pe"
              onChange={(value) => {
                setPhone(value);
                setPhoneTouched(true);
                setIsDirty(true);
              }}
            />
            {phoneTouched && !phone ? (
              <p className="text-[11px] text-destructive">
                El WhatsApp es obligatorio para enviarle el cuestionario.
              </p>
            ) : (
              <p className="text-[11px] text-ink-faint">
                Necesario para enviarle el cuestionario de onboarding.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Correo (opcional)</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={fields.email}
                onChange={(e) => update("email", e.target.value)}
                onBlur={() => setEmailTouched(true)}
                placeholder="paciente@correo.com"
                className={cn(emailInvalid && "border-destructive")}
                aria-invalid={emailInvalid}
              />
              {emailInvalid ? (
                <p className="text-[11px] text-destructive">
                  Correo no válido.
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="birth_date">Fecha de nacimiento (opcional)</Label>
              <DateField
                id="birth_date"
                name="birth_date"
                value={fields.birth_date}
                onChange={(e) => update("birth_date", e.target.value)}
              />
              {age !== null ? (
                <p className="text-[11px] text-ink-muted">
                  {age} años cumplidos
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="gender">Género (opcional)</Label>
              <Select
                id="gender"
                name="gender"
                value={fields.gender}
                onChange={(e) => update("gender", e.target.value)}
              >
                <option value="">Selecciona…</option>
                <option value="female">Femenino</option>
                <option value="male">Masculino</option>
                <option value="other">Otro / prefiere no decir</option>
              </Select>
            </div>
          </div>
        </section>

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
            {existingPatientId ? (
              <Link
                href={`/dashboard/patients/${existingPatientId}`}
                className="ml-2 font-medium underline underline-offset-2 hover:no-underline"
              >
                Ver paciente existente
              </Link>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3 border-t border-border pt-6">
          <Link
            href="/dashboard/patients"
            className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            Cancelar
          </Link>
          <Button type="submit" size="default" disabled={pending}>
            {pending ? "Creando…" : "Crear paciente"}
          </Button>
        </div>
      </form>

      {created ? <PatientCreatedModal patient={created} /> : null}
    </>
  );
}
