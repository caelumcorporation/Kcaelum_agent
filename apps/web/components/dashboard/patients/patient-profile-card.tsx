// Tarjeta de perfil del paciente para el riel lateral sticky de la ficha
// (mockup `Ficha Workspace`): avatar con gradiente + iniciales, nombre, badges
// de objetivo y género·edad, contacto, fila de 3 métricas (peso / IMC /
// adherencia), barra de motivación, plan vigente, próxima cita y botonera de
// acciones (Armar plan / Agendar / Mensaje).
//
// Server Component: recibe datos ya cargados por la page y omite con elegancia
// cualquier fila cuyo dato falte.

import Link from "next/link";
import { CalendarDays, Download, Phone } from "lucide-react";

import { ArmarPlanMenu } from "@/components/dashboard/patients/armar-plan-menu";
import { PatientAvatar } from "@/components/dashboard/patients/patient-avatar";
import { buttonVariants } from "@/components/ui/button";
import { bmiClass } from "@/lib/anthropometry/calculations";
import { adherenceTone, bmiTone, TONE_COLOR } from "@/lib/health/semantic";
import { cn } from "@/lib/utils";

export type PatientProfileCardProps = {
  patientId: string;
  initials: string;
  fullName: string;
  goalLabel: string;
  /** Texto compacto género·edad, p. ej. "F · 31a". Omite la fila si es null. */
  genderAge: string | null;
  /** Número de contacto principal (WhatsApp o teléfono). */
  contactPhone: string | null;
  weightKg: number | null;
  imc: number | null;
  adherencePct: number | null;
  /** Score 0–10. Si es null, no se muestra la barra de motivación. */
  motivation: number | null;
  activePlan: { title: string; version: number | null } | null;
  /** Texto ya formateado de la próxima cita, p. ej. "Vie 27 jun · 10:00". */
  nextAppointmentLabel: string | null;
  /** Habilita la opción "Plan deportivo" del menú "Armar plan". */
  isAthlete?: boolean;
  /** URL firmada de la foto de perfil; null → muestra iniciales. */
  avatarUrl?: string | null;
  /** Server action para subir/cambiar la foto de perfil. */
  uploadAvatarAction: (formData: FormData) => Promise<void>;
};

export function PatientProfileCard({
  patientId,
  initials,
  fullName,
  goalLabel,
  genderAge,
  contactPhone,
  weightKg,
  imc,
  adherencePct,
  motivation,
  activePlan,
  nextAppointmentLabel,
  isAthlete = false,
  avatarUrl = null,
  uploadAvatarAction,
}: PatientProfileCardProps) {
  const metrics: { label: string; value: string; color?: string }[] = [];
  if (weightKg != null) {
    metrics.push({ label: "kg", value: weightKg.toFixed(1) });
  }
  if (imc != null) {
    metrics.push({
      label: "IMC",
      value: imc.toFixed(1),
      color: TONE_COLOR[bmiTone(bmiClass(imc))],
    });
  }
  if (adherencePct != null) {
    metrics.push({
      label: "% adher",
      value: String(adherencePct),
      color: TONE_COLOR[adherenceTone(adherencePct)],
    });
  }

  return (
    <aside className="rounded-2xl border border-border bg-surface p-6">
      {/* Cabecera: avatar + nombre + badges + contacto */}
      <div className="flex flex-col items-center text-center">
        <PatientAvatar
          initials={initials}
          avatarUrl={avatarUrl}
          uploadAction={uploadAvatarAction}
        />
        <h2 className="mt-3.5 font-display-sans text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink">
          {fullName}
        </h2>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {goalLabel ? (
            <span className="rounded-full bg-accent px-3 py-1 text-[12.5px] font-semibold leading-none text-white">
              {goalLabel}
            </span>
          ) : null}
          {genderAge ? (
            <span className="rounded-full border border-[color:var(--border-strong)] bg-surface px-3 py-1 text-[12.5px] font-medium leading-none text-ink">
              {genderAge}
            </span>
          ) : null}
        </div>
        {contactPhone ? (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <Phone className="size-3.5 text-accent" aria-hidden="true" />
            {contactPhone}
          </p>
        ) : null}
      </div>

      {/* Fila de métricas (solo las disponibles) */}
      {metrics.length > 0 ? (
        <div
          className="mt-4 grid gap-2 border-y border-border py-4"
          style={{
            gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))`,
          }}
        >
          {metrics.map((m, i) => (
            <div
              key={m.label}
              className={cn(
                "text-center",
                i > 0 && "border-l border-border",
              )}
            >
              <div
                className="font-display text-[22px] font-extrabold leading-[0.9]"
                style={m.color ? { color: m.color } : undefined}
              >
                {m.value}
              </div>
              <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-faint">
                {m.label}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Motivación (barra de 10 segmentos) */}
      {motivation != null ? (
        <div className="border-b border-border py-4">
          <p className="mb-2.5 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
            Motivación
          </p>
          <div className="flex gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className="h-1.5 flex-1 rounded-full"
                style={{
                  background: i < motivation ? "#1F4E3D" : "#E5DECE",
                }}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* Plan vigente */}
      {activePlan ? (
        <div
          className="my-4 rounded-xl px-4 py-3.5 text-white"
          style={{ background: "#1F4E3D" }}
        >
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/60">
            Plan vigente
            {activePlan.version != null ? ` · v${activePlan.version}` : ""}
          </p>
          <p className="mt-1 font-display-sans text-[15px] font-semibold leading-tight">
            {activePlan.title}
          </p>
        </div>
      ) : null}

      {/* Próxima cita */}
      {nextAppointmentLabel ? (
        <div className="mb-4 flex items-center gap-2.5 border-b border-border pb-4">
          <CalendarDays
            className="size-[18px] shrink-0 text-accent"
            aria-hidden="true"
          />
          <div>
            <div className="text-[12.5px] font-medium text-ink">
              {nextAppointmentLabel}
            </div>
            <div className="font-mono text-[10px] text-ink-faint">
              próxima cita
            </div>
          </div>
        </div>
      ) : null}

      {/* Acciones: Armar plan (dropdown) + Agendar */}
      <div className="space-y-2">
        <div className="[&>*]:w-full [&_button]:w-full [&_button]:justify-center">
          <ArmarPlanMenu patientId={patientId} patientIsAthlete={isAthlete} />
        </div>
        <Link
          href="/dashboard/appointments"
          className={cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "w-full justify-center",
          )}
        >
          <CalendarDays aria-hidden="true" />
          Agendar
        </Link>
        <Link
          href={`/dashboard/patients/${patientId}/import-from-almendra`}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-full justify-center",
          )}
        >
          <Download aria-hidden="true" />
          Importar de Almendra
        </Link>
      </div>
    </aside>
  );
}
