"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MessageCircle,
  CalendarPlus,
  PencilLine,
  ArrowRight,
  X,
  Loader2,
} from "lucide-react";

import { createOnboardingInviteForPatient } from "@/app/(dashboard)/dashboard/patients/new/actions";
import { composeWhatsAppUrl } from "@/lib/whatsapp/compose";
import { cn } from "@/lib/utils";

type CreatedPatient = {
  id: string;
  full_name: string;
  whatsapp_number: string | null;
};

// Modal post-creación del paciente (Bloque 0.2). Tras crear la ficha mínima,
// el nutri elige cómo continuar: cuestionario por WhatsApp, programar consulta,
// completar la ficha, o saltar a la ficha. No redirige el Server Action: este
// client recibe el paciente recién creado y navega según la opción.
export function PatientCreatedModal({ patient }: { patient: CreatedPatient }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const firstName = patient.full_name.split(" ")[0] ?? patient.full_name;

  // Opción cuestionario: genera el link de onboarding y abre WhatsApp con el
  // mensaje + link pre-armados. Si no hay plantilla, va a la pantalla de
  // onboarding para crear/elegir una.
  function handleQuestionnaire() {
    setError(null);
    startTransition(async () => {
      const result = await createOnboardingInviteForPatient(patient.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if ("redirectTo" in result) {
        router.push(result.redirectTo);
        return;
      }
      const message = `Hola ${firstName}, antes de tu consulta completa este breve cuestionario cuando puedas: ${result.link}`;
      const whatsappUrl = patient.whatsapp_number
        ? composeWhatsAppUrl(patient.whatsapp_number, message)
        : composeWhatsAppUrl("", message);
      // Abre el composer de WhatsApp en una pestaña nueva y lleva al nutri a la
      // pantalla de onboarding (donde ve estado, QR y puede reenviar).
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      router.push(`/dashboard/patients/${patient.id}/onboarding?created=1`);
    });
  }

  const options = [
    {
      key: "questionnaire",
      icon: MessageCircle,
      emoji: "📱",
      title: "Enviarle cuestionario por WhatsApp",
      desc: "El paciente llena sus datos a su ritmo",
      badge: "Recomendado",
      onSelect: handleQuestionnaire,
    },
    {
      key: "consultation",
      icon: CalendarPlus,
      emoji: "📅",
      title: "Programar primera consulta",
      desc: "Inicia la consulta desde la ficha del paciente",
      // La ficha del paciente tiene el botón "Iniciar consulta" (modal propio
      // con useState). No tocamos patients/[id], así que enviamos a la ficha
      // con el hint ?start=1 (la página lo ignora hoy; ver enganche pendiente
      // en el reporte). Ahí el nutri abre el modal de consulta en un clic.
      onSelect: () =>
        router.push(`/dashboard/patients/${patient.id}?start=1`),
    },
    {
      key: "edit",
      icon: PencilLine,
      emoji: "✍️",
      title: "Completar la ficha ahora",
      desc: "Abrir el formulario completo de edición",
      onSelect: () => router.push(`/dashboard/patients/${patient.id}/edit`),
    },
  ] as const;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_30px_80px_-12px_rgba(26,23,20,0.35)]">
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <p className="kc-eyebrow mb-1 !text-accent">Paciente creado ✓</p>
            <h2 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
              {patient.full_name}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              ¿Cómo prefieres seguir?
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/dashboard/patients/${patient.id}`)}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-soft hover:text-ink"
            aria-label="Cerrar"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-2.5 px-6 py-5">
          {options.map((opt) => {
            const Icon = opt.icon;
            const isQuestionnaire = opt.key === "questionnaire";
            return (
              <button
                key={opt.key}
                type="button"
                disabled={pending}
                onClick={opt.onSelect}
                className={cn(
                  "group flex w-full items-center gap-3.5 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-accent disabled:pointer-events-none disabled:opacity-60",
                )}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-glow text-accent">
                  {isQuestionnaire && pending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Icon className="size-4" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">
                      <span aria-hidden="true">{opt.emoji} </span>
                      {opt.title}
                    </span>
                    {"badge" in opt && opt.badge ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-accent-foreground">
                        {opt.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    {opt.desc}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-accent" />
              </button>
            );
          })}

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex justify-center border-t border-border px-6 py-3.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => router.push(`/dashboard/patients/${patient.id}`)}
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink disabled:opacity-60"
          >
            Saltar — ir a la ficha
          </button>
        </div>
      </div>
    </div>
  );
}
