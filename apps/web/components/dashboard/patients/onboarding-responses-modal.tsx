"use client";

import { useState } from "react";
import { X } from "lucide-react";

type Props = {
  responses: Record<string, unknown>;
  templateName?: string | null;
};

export function OnboardingResponsesModal({ responses, templateName }: Props) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(responses ?? {});

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="font-mono text-[11px] text-accent underline-offset-2 hover:underline"
      >
        Ver respuestas crudas
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="kc-eyebrow mb-1">Respuestas del onboarding</p>
                {templateName ? (
                  <p className="font-mono text-[11px] text-ink-muted">
                    {templateName}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            {entries.length === 0 ? (
              <p className="text-sm text-ink-muted">Sin respuestas registradas.</p>
            ) : (
              <dl className="space-y-3">
                {entries.map(([key, value]) => (
                  <div
                    key={key}
                    className="border-b border-border pb-3 last:border-0"
                  >
                    <dt className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">
                      {key}
                    </dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-sm text-ink">
                      {formatValue(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function formatValue(value: unknown): string {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
