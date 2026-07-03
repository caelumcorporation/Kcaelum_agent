"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { composeWhatsAppUrl } from "@/lib/whatsapp/compose";

// Widget "Sin contactar +30d": pacientes activos sin contacto reciente. CTA que
// abre WhatsApp con un saludo genérico. "use client" por la interacción del CTA.

export type UncontactedPatient = {
  id: string;
  name: string;
  whatsapp: string | null;
  lastContactedAt: string | null;
};

// "hace X días" desde la última fecha de contacto (o "nunca contactado").
function sinceLabel(lastContactedAt: string | null): string {
  if (!lastContactedAt) return "Nunca contactado";
  const days = Math.floor(
    (Date.now() - new Date(lastContactedAt).getTime()) / 86400000,
  );
  if (days <= 0) return "Hoy";
  if (days === 1) return "Hace 1 día";
  return `Hace ${days} días`;
}

// Primer nombre para el saludo.
function firstName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts[0] ?? name;
}

export function UncontactedPatients({
  patients,
}: {
  patients: UncontactedPatient[];
}) {
  function openWhatsApp(p: UncontactedPatient) {
    if (!p.whatsapp) return;
    const message = `Hola ${firstName(p.name)}, ¿cómo vas con tu plan?`;
    window.open(
      composeWhatsAppUrl(p.whatsapp, message),
      "_blank",
      "noopener",
    );
  }

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Sin contactar +30d</CardTitle>
        <CardDescription>
          Pacientes activos que no contactas hace un tiempo.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {patients.length === 0 ? (
          <p className="py-6 text-sm text-ink-muted">
            Estás al día con tus pacientes.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {patients.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-surface-soft"
              >
                <Link href={`/dashboard/patients/${p.id}`} className="min-w-0 flex-1">
                  <div className="truncate font-display-sans text-[14px] font-semibold text-ink">
                    {p.name}
                  </div>
                  <div className="mt-0.5 text-[12px] text-ink-muted">
                    {sinceLabel(p.lastContactedAt)}
                  </div>
                </Link>
                {p.whatsapp ? (
                  <button
                    type="button"
                    onClick={() => openWhatsApp(p)}
                    className="inline-flex flex-none items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <MessageCircle className="size-3.5" aria-hidden="true" />
                    Enviar mensaje
                  </button>
                ) : (
                  <span className="flex-none rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink-faint">
                    Sin número
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
