"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Repeat, Sliders, Scale } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Modality = "intercambios" | "flexible" | "equivalencias";

const MODALITIES: {
  key: Modality;
  label: string;
  desc: string;
  icon: typeof Repeat;
}[] = [
  {
    key: "intercambios",
    label: "Intercambios",
    desc: "Grupos y porciones",
    icon: Repeat,
  },
  {
    key: "flexible",
    label: "Flexible",
    desc: "Macros libres",
    icon: Sliders,
  },
  {
    key: "equivalencias",
    label: "Equivalencias",
    desc: "Listas de cambio",
    icon: Scale,
  },
];

// Modal "+ Nuevo plan" del índice de planes. Selecciona paciente + modalidad y
// navega (cliente) al armador de planes de ese paciente. No crea nada en BD
// hasta que el nutri guarde el plan en el builder.
export function PlanCreateModal({
  patients,
}: {
  patients: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [modality, setModality] = useState<Modality>("intercambios");

  const noPatients = patients.length === 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!patientId) return;
    const params = new URLSearchParams({ format: modality });
    router.push(
      `/dashboard/patients/${patientId}/plans/builder?${params.toString()}`,
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="primary" size="default">
        <Plus aria-hidden="true" /> Nuevo plan
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_30px_80px_-12px_rgba(26,23,20,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <p className="kc-eyebrow mb-1">Planes</p>
                <h2 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
                  Nuevo plan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-soft hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-5">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="patient_id">Paciente</Label>
                  {noPatients ? (
                    <p className="rounded-lg border border-border bg-surface-soft px-3 py-2.5 text-xs text-ink-muted">
                      Aún no tienes pacientes. Crea uno desde Pacientes para
                      armarle un plan.
                    </p>
                  ) : (
                    <Select
                      id="patient_id"
                      name="patient_id"
                      value={patientId}
                      onChange={(e) => setPatientId(e.target.value)}
                      required
                    >
                      <option value="">Elige un paciente…</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>

                <div className="space-y-2">
                  <span className="kc-eyebrow block">Modalidad</span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {MODALITIES.map((m) => {
                      const Icon = m.icon;
                      const selected = modality === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setModality(m.key)}
                          className={cn(
                            "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors",
                            selected
                              ? "border-accent bg-accent-glow"
                              : "border-border bg-surface hover:border-ink-faint",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-5",
                              selected ? "text-accent" : "text-ink-muted",
                            )}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-medium text-ink">
                            {m.label}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink-faint">
                            {m.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                >
                  Cancelar
                </button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={noPatients || !patientId}
                >
                  Abrir armador →
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
