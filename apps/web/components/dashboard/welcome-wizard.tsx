"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";

import type { SetupStatus } from "@/lib/onboarding/professional-setup";

type Props = {
  status: SetupStatus;
  finish: () => Promise<void>;
};

const STEPS: {
  key: keyof SetupStatus["steps"];
  title: string;
  desc: string;
  href: string;
}[] = [
  {
    key: "profile",
    title: "Completa tu perfil",
    desc: "Nombre, número de colegiatura (CNP) y foto.",
    href: "/dashboard/settings?tab=marca",
  },
  {
    key: "logo",
    title: "Sube tu logo",
    desc: "Aparece en tus planes, emails y página pública.",
    href: "/dashboard/settings?tab=marca",
  },
  {
    key: "location",
    title: "Configura tu sede",
    desc: "Al menos una sede para tus consultas presenciales.",
    href: "/dashboard/settings?tab=sedes",
  },
  {
    key: "pricing",
    title: "Configura tus tarifas",
    desc: "Precios por tipo de consulta y métodos de pago.",
    href: "/dashboard/settings?tab=pagos",
  },
  {
    key: "firstPatient",
    title: "Crea tu primer paciente",
    desc: "Opcional: registra un paciente de prueba.",
    href: "/dashboard/patients/new",
  },
];

export function WelcomeWizard({ status, finish }: Props) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-7 shadow-2xl">
        <div className="mb-1 flex items-start justify-between">
          <p className="kc-eyebrow !text-accent">Bienvenido a KCAELUM</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink">
          Pongamos tu consultorio en marcha
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          {status.completed} de {status.total} pasos listos · {status.pct}%
          configurado.
        </p>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${status.pct}%` }}
          />
        </div>

        <ol className="mt-5 space-y-2">
          {STEPS.map((s, i) => {
            const done = status.steps[s.key];
            return (
              <li
                key={s.key}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface-soft px-3.5 py-3"
              >
                <span
                  className={
                    done
                      ? "grid size-7 shrink-0 place-items-center rounded-full bg-accent text-white"
                      : "grid size-7 shrink-0 place-items-center rounded-full border border-[color:var(--border-strong)] font-mono text-xs text-ink-faint"
                  }
                >
                  {done ? <Check className="size-4" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{s.title}</p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {s.desc}
                  </p>
                </div>
                {done ? (
                  <span className="font-mono text-[10px] uppercase tracking-wide text-accent">
                    Listo
                  </span>
                ) : (
                  <Link
                    href={s.href}
                    className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-foreground"
                  >
                    Completar
                  </Link>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex justify-between">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-sm text-ink-muted hover:text-ink"
          >
            Seguir explorando
          </button>
          <form action={finish}>
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Listo, no mostrar más
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
