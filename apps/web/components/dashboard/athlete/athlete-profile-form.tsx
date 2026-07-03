"use client";

// Formulario del perfil deportivo del paciente (tabla athlete_profiles, mig
// 0024). Reusado en dos contextos:
//   - Ficha clínica: card "Perfil deportivo" (modo completo).
//   - Anamnesis de consulta: bloque "¿Es deportista?" (modo compacto: solo
//     deporte, nivel, fase y años de entrenamiento).
//
// El submit lo maneja una Server Action que recibe el FormData. El componente
// solo arma los campos y la presentación v8; toda la validación/persistencia
// vive en la action (athlete-actions.ts).

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type AthleteProfileValues = {
  sport: string | null;
  level: string | null;
  phase: string | null;
  years_training: number | null;
  competition_date: string | null;
  weight_class_kg: number | null;
  target_weight_kg: number | null;
  medical_supervision_active: boolean;
  coach_certification_self_declared: boolean;
  notes: string | null;
};

export const SPORT_OPTIONS: { value: string; label: string }[] = [
  { value: "futbol", label: "Fútbol" },
  { value: "crossfit", label: "CrossFit" },
  { value: "levantamiento_olimpico", label: "Levantamiento olímpico" },
  { value: "fisicoculturismo", label: "Fisicoculturismo" },
  { value: "mma", label: "MMA / combate" },
  { value: "running", label: "Running" },
  { value: "natacion", label: "Natación" },
  { value: "triatlon", label: "Triatlón" },
  { value: "ciclismo", label: "Ciclismo" },
  { value: "rugby", label: "Rugby" },
  { value: "tenis", label: "Tenis" },
  { value: "otro", label: "Otro" },
];

export const LEVEL_OPTIONS: { value: string; label: string }[] = [
  { value: "recreational", label: "Recreativo" },
  { value: "amateur", label: "Amateur" },
  { value: "semi_pro", label: "Semi profesional" },
  { value: "pro", label: "Profesional" },
];

export const PHASE_OPTIONS: { value: string; label: string }[] = [
  { value: "off_season", label: "Fuera de temporada" },
  { value: "pre_season", label: "Pre temporada" },
  { value: "competition", label: "Competición" },
  { value: "recovery", label: "Recuperación" },
  { value: "peak_week", label: "Semana pico" },
];

export function sportLabel(value: string | null): string {
  if (!value) return "—";
  return SPORT_OPTIONS.find((s) => s.value === value)?.label ?? value;
}
export function levelLabel(value: string | null): string {
  if (!value) return "—";
  return LEVEL_OPTIONS.find((s) => s.value === value)?.label ?? value;
}
export function phaseLabel(value: string | null): string {
  if (!value) return "—";
  return PHASE_OPTIONS.find((s) => s.value === value)?.label ?? value;
}

export function AthleteProfileForm({
  saveAction,
  defaults,
  compact = false,
  onCancel,
  submitLabel = "Guardar perfil deportivo",
}: {
  saveAction: (formData: FormData) => void;
  defaults?: Partial<AthleteProfileValues> | null;
  /** Modo compacto (anamnesis): solo deporte, nivel, fase y años. */
  compact?: boolean;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const d = defaults ?? {};
  const [sport, setSport] = useState<string>(d.sport ?? "");

  return (
    <form action={saveAction} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Deporte">
          <Select
            name="sport"
            value={sport}
            onChange={(e) => setSport(e.target.value)}
          >
            <option value="">Sin especificar</option>
            {SPORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nivel">
          <Select name="level" defaultValue={d.level ?? ""}>
            <option value="">Sin especificar</option>
            {LEVEL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fase">
          <Select name="phase" defaultValue={d.phase ?? ""}>
            <option value="">Sin especificar</option>
            {PHASE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Años entrenando">
          <Input
            name="years_training"
            type="number"
            min="0"
            max="80"
            step="1"
            defaultValue={d.years_training ?? undefined}
            placeholder="3"
          />
        </Field>
        {!compact ? (
          <>
            <Field label="Fecha de competición">
              <Input
                name="competition_date"
                type="date"
                defaultValue={d.competition_date ?? undefined}
              />
            </Field>
            <Field label="Categoría de peso (kg)">
              <Input
                name="weight_class_kg"
                type="number"
                min="0"
                step="0.1"
                defaultValue={d.weight_class_kg ?? undefined}
                placeholder="70"
              />
            </Field>
          </>
        ) : null}
      </div>

      {!compact ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Peso objetivo (kg)">
              <Input
                name="target_weight_kg"
                type="number"
                min="0"
                step="0.1"
                defaultValue={d.target_weight_kg ?? undefined}
                placeholder="68"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Toggle
              name="medical_supervision_active"
              label="Supervisión médica activa"
              defaultChecked={Boolean(d.medical_supervision_active)}
            />
            <Toggle
              name="coach_certification_self_declared"
              label="Entrenador certificado (declarado)"
              defaultChecked={Boolean(d.coach_certification_self_declared)}
            />
          </div>

          <Field label="Notas del perfil deportivo">
            <Textarea
              name="notes"
              rows={2}
              defaultValue={d.notes ?? ""}
              placeholder="Lesiones previas, objetivos de temporada, observaciones…"
            />
          </Field>
        </>
      ) : null}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" variant="primary" size="sm">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="kc-eyebrow block">{label}</Label>
      {children}
    </div>
  );
}

function Toggle({
  name,
  label,
  defaultChecked,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-surface-soft px-3 py-2.5">
      <input
        type="checkbox"
        name={name}
        value="true"
        defaultChecked={defaultChecked}
        className="size-4 accent-[#1F4E3D]"
      />
      <span className="text-sm text-ink">{label}</span>
    </label>
  );
}
