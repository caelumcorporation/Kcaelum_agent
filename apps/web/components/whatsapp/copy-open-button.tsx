"use client";

import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";

import { composeWhatsAppUrl } from "@/lib/whatsapp/compose";

type Props = {
  phone: string | null;
  message: string;
  patientId?: string | null;
  templateKind?: string | null;
  logAction?: (
    patientId: string | null,
    log: { templateKind: string | null; messageBody: string; via: "copy" | "wa_url" },
  ) => Promise<void>;
};

// Copia el mensaje al portapapeles y abre wa.me en una sola acción.
export function CopyOpenButton({
  phone,
  message,
  patientId = null,
  templateKind = null,
  logAction,
}: Props) {
  const [done, setDone] = useState(false);

  async function handle() {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      /* clipboard puede fallar en http: seguimos igual */
    }
    window.open(composeWhatsAppUrl(phone ?? "", message), "_blank", "noopener");
    setDone(true);
    setTimeout(() => setDone(false), 1800);
    if (logAction) {
      try {
        await logAction(patientId, {
          templateKind,
          messageBody: message,
          via: "wa_url",
        });
      } catch {
        /* log best-effort */
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handle}
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
    >
      {done ? <Check className="size-3.5" /> : <MessageCircle className="size-3.5" />}
      {done ? "Copiado" : "Copiar y abrir WhatsApp"}
    </button>
  );
}
