"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

const TWO_HOURS_S = 2 * 60 * 60;

/**
 * Banner global que aparece SOLO cuando hay una consulta abierta desde hace
 * más de 2 horas — recordatorio de que probablemente quedó sin finalizar.
 */
export function ActiveConsultationBanner({
  consultation,
  finalizeAction,
}: {
  consultation: { id: string; patientName: string; startedAt: string };
  finalizeAction: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = new Date(consultation.startedAt).getTime();
    if (Number.isNaN(start)) return;
    const tick = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [consultation.startedAt]);

  if (elapsed < TWO_HOURS_S) return null;

  const hours = Math.floor(elapsed / 3600);

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <p className="text-sm text-ink">
          Tienes una consulta abierta con{" "}
          <strong className="font-semibold">{consultation.patientName}</strong>{" "}
          desde hace {hours} {hours === 1 ? "hora" : "horas"}. ¿Finalizarla?
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`/dashboard/consultations/${consultation.id}`}
          className="text-sm font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
        >
          Ir a la consulta
        </Link>
        <form action={finalizeAction}>
          <Button type="submit" variant="primary" size="sm">
            Finalizar
          </Button>
        </form>
      </div>
    </div>
  );
}
