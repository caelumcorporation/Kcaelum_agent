"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";

import { PhoneInput } from "@/components/ui/phone-input";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ChipsWithOther } from "@/components/ui/chips-with-other";
import { useUnsavedChanges } from "@/lib/hooks/use-unsaved-changes";
import {
  BODY_FAT_METHOD_META,
  PATIENT_BODY_FAT_FORMULAS,
} from "@/lib/anthropometry/body-fat";
import {
  documentHint,
  isValidDocument,
  isValidEmail,
  type DocumentType,
} from "@/lib/validation";
import { cn } from "@/lib/utils";

export type PatientFormValues = {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  initial_weight_kg?: number | null;
  height_cm?: number | null;
  target_weight_kg?: number | null;
  goal?: string | null;
  goals?: string[] | null;
  goal_other?: string | null;
  body_fat_formula?: string | null;
  allergies?: string | null;
  medical_conditions?: string | null;
  medications?: string | null;
  food_preferences?: string | null;
  food_dislikes?: string | null;
  motivation_score?: number | null;
  notes?: string | null;
  // Campos nuevos (migración 0061)
  occupation?: string | null;
  document_type?: string | null;
  document_number?: string | null;
  insurance_type?: string | null;
  referral_source?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  emergency_contact_relation?: string | null;
  civil_status?: string | null;
  preferred_language?: string | null;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  defaults?: PatientFormValues;
  submitLabel: string;
  cancelHref: string;
  error?: string;
  /**
   * Si se pasa (solo modo edición, el row ya existe), el form autoguarda con
   * debounce y oculta el botón "Guardar cambios". En creación queda undefined.
   */
  autosaveAction?: (formData: FormData) => Promise<{ savedAt: string }>;
};

// Objetivos del paciente (bug #15). Lista curada, multi-selección + "Otro".
const GOAL_OPTIONS = [
  "Bajar peso",
  "Ganar peso",
  "Ganar masa muscular",
  "Mejorar rendimiento deportivo",
  "Mejorar relación con la comida",
  "Mejorar composición corporal",
  "Manejar condición clínica",
  "Educación nutricional",
];

// Mapa para sembrar los chips desde el enum legacy `goal` cuando el paciente
// aún no tiene `goals` poblado.
const LEGACY_GOAL_LABEL: Record<string, string> = {
  lose_weight: "Bajar peso",
  gain_muscle: "Ganar masa muscular",
  maintain: "Mejorar composición corporal",
  health: "Educación nutricional",
  sports: "Mejorar rendimiento deportivo",
};

// Calcula los años cumplidos a partir de una fecha ISO (yyyy-mm-dd).
function calcAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  if (age < 0 || age > 130) return null;
  return age;
}

export function PatientForm({
  action,
  defaults,
  submitLabel,
  cancelHref,
  error,
  autosaveAction,
}: Props) {
  const d = defaults ?? {};

  // ── Estado para validaciones inline y edad calculada ──────────────────
  const [isDirty, setIsDirty] = useState(false);
  const [email, setEmail] = useState(d.email ?? "");
  const [birthDate, setBirthDate] = useState(d.birth_date ?? "");
  const [documentType, setDocumentType] = useState<DocumentType>(
    (d.document_type as DocumentType) ?? "dni",
  );
  const [documentNumber, setDocumentNumber] = useState(d.document_number ?? "");
  const [whatsappValid, setWhatsappValid] = useState(true);
  const [referralSource, setReferralSource] = useState(d.referral_source ?? "");
  const [emergencyOpen, setEmergencyOpen] = useState(
    Boolean(d.emergency_contact_name || d.emergency_contact_phone),
  );
  const [marketingOpen, setMarketingOpen] = useState(
    Boolean(d.referral_source),
  );

  // Aviso de abandono cuando hay cambios sin guardar. Con autoguardado activo no
  // hace falta (todo se persiste solo), así que se desactiva en modo edición.
  useUnsavedChanges(autosaveAction ? false : isDirty);

  // Autoguardado universal (solo modo edición): serializa el form en cada cambio
  // y persiste con debounce vía autosaveAction.
  const formRef = useRef<HTMLFormElement>(null);
  const [snapshot, setSnapshot] = useState<Record<string, string>>({});
  const serialize = useCallback(() => {
    const el = formRef.current;
    if (!el) return;
    const fd = new FormData(el);
    const obj: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v !== "string") continue;
      obj[k] = obj[k] !== undefined ? `${obj[k]}${v}` : v;
    }
    setSnapshot(obj);
  }, []);
  const autosave = useAutosave({
    value: snapshot,
    debounceMs: 800,
    onSave: async () => {
      const el = formRef.current;
      if (!el || !autosaveAction) return;
      await autosaveAction(new FormData(el));
    },
  });

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (autosaveAction) serialize();
  };

  const age = useMemo(() => calcAge(birthDate), [birthDate]);

  // Siembra los chips de objetivos desde `goals`; si está vacío, cae al enum
  // legacy `goal` mapeado a su etiqueta.
  const legacyGoalLabel = d.goal ? LEGACY_GOAL_LABEL[d.goal] : undefined;
  const goalsDefault: string[] =
    d.goals && d.goals.length > 0
      ? d.goals.filter((g): g is string => Boolean(g))
      : legacyGoalLabel
        ? [legacyGoalLabel]
        : [];

  const emailError = email.length > 0 && !isValidEmail(email);
  const emailValid = email.length > 0 && isValidEmail(email);

  // `isValidDocument` trata el valor vacío como válido; el documento es
  // opcional. Solo marcamos error cuando hay número y no calza con el tipo.
  const documentError =
    documentNumber.length > 0 &&
    !isValidDocument(documentType, documentNumber);
  const documentValid =
    documentNumber.length > 0 &&
    isValidDocument(documentType, documentNumber);

  // El input "marca campo enteró" de marketing usa el textarea solo si "otro".
  const showReferralOther = referralSource === "otro";

  return (
    <form
      ref={formRef}
      action={action}
      onChange={markDirty}
      onSubmit={() => setIsDirty(false)}
      className="space-y-8"
    >
      <Section
        title="Datos personales"
        description="Lo mínimo para identificar al paciente y contactarlo."
      >
        <Field label="Nombre completo" htmlFor="full_name" required>
          <Input
            id="full_name"
            name="full_name"
            required
            defaultValue={d.full_name ?? ""}
            placeholder="Juan Pérez Quispe"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ocupación" htmlFor="occupation">
            <Input
              id="occupation"
              name="occupation"
              defaultValue={d.occupation ?? ""}
              placeholder="Ingeniera, docente…"
            />
          </Field>
          <Field label="Estado civil" htmlFor="civil_status">
            <Select
              id="civil_status"
              name="civil_status"
              defaultValue={d.civil_status ?? ""}
            >
              <option value="">Selecciona…</option>
              <option value="soltero">Soltero(a)</option>
              <option value="casado">Casado(a)</option>
              <option value="conviviente">Conviviente</option>
              <option value="divorciado">Divorciado(a)</option>
              <option value="viudo">Viudo(a)</option>
              <option value="otro">Otro</option>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tipo de documento" htmlFor="document_type">
            <Select
              id="document_type"
              name="document_type"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as DocumentType)}
            >
              <option value="dni">DNI</option>
              <option value="ce">Carné de extranjería</option>
              <option value="passport">Pasaporte</option>
              <option value="other">Otro</option>
            </Select>
          </Field>
          <Field label="Número de documento" htmlFor="document_number">
            <Input
              id="document_number"
              name="document_number"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              placeholder={documentHint(documentType) || "Número"}
              aria-invalid={documentError}
              className={cn(documentError && "border-destructive")}
            />
            {documentError && (
              <p className="text-[11px] text-destructive">
                Documento no válido
                {documentHint(documentType)
                  ? ` (${documentHint(documentType)})`
                  : ""}
              </p>
            )}
            {documentValid && (
              <p className="text-[11px] text-emerald-600">Válido ✓</p>
            )}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Correo" htmlFor="email">
            <Input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="paciente@correo.com"
              aria-invalid={emailError}
              className={cn(emailError && "border-destructive")}
            />
            {emailError && (
              <p className="text-[11px] text-destructive">Correo no válido</p>
            )}
            {emailValid && (
              <p className="text-[11px] text-emerald-600">Válido ✓</p>
            )}
          </Field>
          <Field label="WhatsApp (con código país)" htmlFor="whatsapp_number">
            <PhoneInput
              name="whatsapp_number"
              defaultCountry="pe"
              defaultValue={d.whatsapp_number ?? ""}
              onChange={(_value, valid) => {
                setWhatsappValid(valid);
                markDirty();
              }}
            />
            {!whatsappValid && (
              <p className="text-[11px] text-destructive">
                Número de teléfono no válido
              </p>
            )}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Fecha de nacimiento" htmlFor="birth_date">
            <DateField
              id="birth_date"
              name="birth_date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
            {age !== null && (
              <p className="text-[11px] text-ink-muted">
                {age} años cumplidos
              </p>
            )}
          </Field>
          <Field label="Género" htmlFor="gender">
            <Select id="gender" name="gender" defaultValue={d.gender ?? ""}>
              <option value="">Selecciona…</option>
              <option value="female">Femenino</option>
              <option value="male">Masculino</option>
              <option value="other">Otro / prefiere no decir</option>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Idioma preferido" htmlFor="preferred_language">
            <Select
              id="preferred_language"
              name="preferred_language"
              defaultValue={d.preferred_language ?? "es"}
            >
              <option value="es">Español</option>
              <option value="en">Inglés</option>
              <option value="qu">Quechua</option>
            </Select>
          </Field>
        </div>
      </Section>

      <CollapsibleSection
        title="Contacto de emergencia"
        description="Opcional. A quién avisar si pasa algo durante el seguimiento."
        open={emergencyOpen}
        onToggle={() => setEmergencyOpen((v) => !v)}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Nombre completo"
            htmlFor="emergency_contact_name"
          >
            <Input
              id="emergency_contact_name"
              name="emergency_contact_name"
              defaultValue={d.emergency_contact_name ?? ""}
              placeholder="María Quispe"
            />
          </Field>
          <Field label="Relación" htmlFor="emergency_contact_relation">
            <Select
              id="emergency_contact_relation"
              name="emergency_contact_relation"
              defaultValue={d.emergency_contact_relation ?? ""}
            >
              <option value="">Selecciona…</option>
              <option value="padre">Padre</option>
              <option value="madre">Madre</option>
              <option value="pareja">Pareja</option>
              <option value="hijo">Hijo(a)</option>
              <option value="hermano">Hermano(a)</option>
              <option value="amigo">Amigo(a)</option>
              <option value="otro">Otro</option>
            </Select>
          </Field>
        </div>
        <Field label="Teléfono" htmlFor="emergency_contact_phone">
          <PhoneInput
            name="emergency_contact_phone"
            defaultCountry="pe"
            defaultValue={d.emergency_contact_phone ?? ""}
            onChange={() => markDirty()}
          />
        </Field>
      </CollapsibleSection>

      <Section
        title="Objetivo y ajustes técnicos"
        description="El objetivo del paciente y la fórmula que usa la consulta. Los datos antropométricos (peso, altura, pliegues) se registran en la tab Antropometría."
      >
        <Field label="Objetivos" htmlFor="goals">
          <ChipsWithOther
            name="goals"
            options={GOAL_OPTIONS}
            defaults={goalsDefault}
            placeholder="Otro objetivo…"
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Fórmula de % grasa"
            htmlFor="body_fat_formula"
          >
            <Select
              id="body_fat_formula"
              name="body_fat_formula"
              defaultValue={d.body_fat_formula ?? "yuhasz"}
            >
              {PATIENT_BODY_FAT_FORMULAS.map((f) => (
                <option key={f} value={f}>
                  {BODY_FAT_METHOD_META[f].label}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-ink-muted">
              Se aplica al estimar el % de grasa desde pliegues en la consulta.
            </p>
          </Field>
        </div>
      </Section>

      <Section
        title="Administrativo"
        description="Ajustes administrativos del paciente. Las alergias, condiciones médicas, medicamentos y preferencias alimentarias se registran en la consulta (anamnesis) o en la Ficha clínica."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tipo de seguro" htmlFor="insurance_type">
            <Select
              id="insurance_type"
              name="insurance_type"
              defaultValue={d.insurance_type ?? ""}
            >
              <option value="">Selecciona…</option>
              <option value="sis">SIS</option>
              <option value="essalud">EsSalud</option>
              <option value="eps">EPS</option>
              <option value="particular">Particular</option>
              <option value="none">Sin seguro</option>
            </Select>
          </Field>
        </div>
        <Field label="Notas internas" htmlFor="notes">
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={d.notes ?? ""}
            placeholder="Cualquier contexto que ayude más adelante."
          />
        </Field>
      </Section>

      <CollapsibleSection
        title="Marketing"
        description="Opcional. Te ayuda a saber qué canales te traen pacientes."
        open={marketingOpen}
        onToggle={() => setMarketingOpen((v) => !v)}
      >
        <Field label="¿Cómo te enteraste?" htmlFor="referral_source">
          <Select
            id="referral_source"
            name="referral_source"
            value={referralSource}
            onChange={(e) => setReferralSource(e.target.value)}
          >
            <option value="">Selecciona…</option>
            <option value="referido">Referido</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="google">Google</option>
            <option value="tiktok">TikTok</option>
            <option value="otro">Otro</option>
          </Select>
        </Field>
        {showReferralOther && (
          <Field label="Cuéntanos más" htmlFor="referral_source_other">
            <Textarea
              id="referral_source_other"
              name="referral_source_other"
              rows={2}
              defaultValue=""
              placeholder="¿Por qué canal te encontró?"
            />
          </Field>
        )}
      </CollapsibleSection>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-6">
        <div>
          {autosaveAction ? (
            <AutosaveIndicator
              state={autosave.state}
              lastSavedAt={autosave.lastSavedAt}
              onRetry={() => void autosave.flush()}
            />
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={cancelHref}
            className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            {autosaveAction ? "Volver" : "Cancelar"}
          </Link>
          {autosaveAction ? null : (
            <Button type="submit" size="default">
              {submitLabel}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="border-b border-border pb-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function CollapsibleSection({
  title,
  description,
  open,
  onToggle,
  children,
}: {
  title: string;
  description: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between border-b border-border pb-3 text-left"
      >
        <span>
          <span className="block text-base font-semibold tracking-tight text-foreground">
            {title}
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {description}
          </span>
        </span>
        <span className="ml-3 text-sm text-ink-muted">
          {open ? "Ocultar" : "Mostrar"}
        </span>
      </button>
      {open && <div className="space-y-4">{children}</div>}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}
