"use client";

// Card "Perfil deportivo" de la ficha clínica (B25).
//   - is_athlete=false → CTA "Marcar como deportista" (togglea el flag).
//   - is_athlete=true  → muestra los datos del perfil + botón "Editar" que abre
//     AthleteProfileForm inline. Sin perfil aún → invita a completarlo.

import { useState } from "react";
import { Dumbbell, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AthleteProfileForm,
  type AthleteProfileValues,
  levelLabel,
  phaseLabel,
  sportLabel,
} from "./athlete-profile-form";

export function AthleteProfileCard({
  isAthlete,
  profile,
  markAthleteAction,
  unmarkAthleteAction,
  saveProfileAction,
}: {
  isAthlete: boolean;
  profile: AthleteProfileValues | null;
  markAthleteAction: () => void;
  unmarkAthleteAction: () => void;
  saveProfileAction: (formData: FormData) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (!isAthlete) {
    return (
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-accent-glow text-accent">
              <Dumbbell className="size-4" aria-hidden="true" />
            </span>
            <h2 className="kc-eyebrow">Perfil deportivo</h2>
          </div>
        </div>
        <p className="mt-3 text-sm text-ink-muted">
          Marca a este paciente como deportista para desbloquear el perfil
          deportivo y los sub-protocolos del plan (hidratación, carga de carbos,
          suplementos…).
        </p>
        <form action={markAthleteAction} className="mt-4">
          <Button type="submit" variant="primary" size="sm">
            <Dumbbell className="size-4" aria-hidden="true" />
            Marcar como deportista
          </Button>
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-accent/30 bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-accent text-white">
            <Dumbbell className="size-4" aria-hidden="true" />
          </span>
          <h2 className="kc-eyebrow">Perfil deportivo</h2>
        </div>
        {!editing ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" aria-hidden="true" />
            {profile ? "Editar" : "Completar"}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4">
          <AthleteProfileForm
            saveAction={saveProfileAction}
            defaults={profile}
            onCancel={() => setEditing(false)}
            submitLabel="Guardar"
          />
        </div>
      ) : (
        <>
          {profile ? (
            <div className="mt-4 space-y-2.5">
              <Row label="Deporte" value={sportLabel(profile.sport)} />
              <Row label="Nivel" value={levelLabel(profile.level)} />
              <Row label="Fase" value={phaseLabel(profile.phase)} />
              <Row
                label="Años entrenando"
                value={
                  profile.years_training != null
                    ? `${profile.years_training}`
                    : "—"
                }
              />
              <Row
                label="Competición"
                value={profile.competition_date ?? "—"}
              />
              <Row
                label="Categoría de peso"
                value={
                  profile.weight_class_kg != null
                    ? `${profile.weight_class_kg} kg`
                    : "—"
                }
              />
              <Row
                label="Peso objetivo"
                value={
                  profile.target_weight_kg != null
                    ? `${profile.target_weight_kg} kg`
                    : "—"
                }
              />
              <Row
                label="Supervisión médica"
                value={profile.medical_supervision_active ? "Sí" : "No"}
              />
              {profile.notes ? (
                <p className="pt-1 text-sm leading-relaxed text-ink-muted">
                  {profile.notes}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              Paciente marcado como deportista. Completa el perfil para
              registrar deporte, nivel y fase.
            </p>
          )}

          <form action={unmarkAthleteAction} className="mt-4">
            <Button type="submit" variant="ghost" size="sm">
              Quitar de deportistas
            </Button>
          </form>
        </>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}
