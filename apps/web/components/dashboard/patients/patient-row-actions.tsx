"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";

import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

// Iconos de acción inline para cada fila de la lista de pacientes: correo,
// WhatsApp y copiar la tarjeta de contacto al portapapeles. Componente cliente
// porque usa navigator.clipboard y estado local para el feedback del check.

type Props = {
  email: string | null;
  whatsapp: string | null;
  fullName: string;
};

// Normaliza un número para wa.me: quita espacios, "+" y guiones. Si queda en 9
// dígitos (formato celular peruano), antepone el código de país 51.
function normalizeWhatsapp(raw: string): string {
  const digits = raw.replace(/[\s+\-().]/g, "");
  if (/^\d{9}$/.test(digits)) return `51${digits}`;
  return digits;
}

const iconBtn =
  "inline-flex size-7 items-center justify-center rounded text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

export function PatientRowActions({ email, whatsapp, fullName }: Props) {
  const { success, error } = useToast();
  const [copied, setCopied] = useState(false);

  const waNumber = whatsapp ? normalizeWhatsapp(whatsapp) : null;

  async function handleCopy() {
    const card = [fullName, email, whatsapp].filter(Boolean).join(" · ");
    try {
      await navigator.clipboard.writeText(card);
      setCopied(true);
      success("Contacto copiado", "Pégalo donde lo necesites.");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // El navegador puede bloquear el clipboard sin gesto/permiso.
      error("No pudimos copiar", "Tu navegador bloqueó el portapapeles.");
    }
  }

  return (
    <div className="flex items-center gap-0.5">
      {email ? (
        <Tooltip content="Enviar correo">
          <a
            href={`mailto:${email}`}
            className={iconBtn}
            aria-label={`Enviar correo a ${fullName}`}
          >
            <Mail className="size-4" aria-hidden="true" />
          </a>
        </Tooltip>
      ) : null}
      {waNumber ? (
        <Tooltip content="Abrir WhatsApp">
          <a
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className={iconBtn}
            aria-label={`Abrir WhatsApp de ${fullName}`}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
          </a>
        </Tooltip>
      ) : null}
      <Tooltip content={copied ? "Copiado" : "Copiar contacto"}>
        <button
          type="button"
          onClick={handleCopy}
          className={cn(iconBtn, copied && "text-accent")}
          aria-label={`Copiar contacto de ${fullName}`}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
        </button>
      </Tooltip>
    </div>
  );
}
