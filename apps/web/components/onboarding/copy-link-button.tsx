"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/utils";

// Botón compacto para copiar el link de onboarding al portapapeles.
export function CopyLinkButton({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso: si el portapapeles no está disponible, no hacemos
      // nada (el link sigue visible y seleccionable manualmente).
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 font-sans text-xs font-medium text-white transition-opacity hover:opacity-90",
        className,
      )}
    >
      {copied ? (
        <>
          <Check className="size-3.5" /> Copiado
        </>
      ) : (
        <>
          <Copy className="size-3.5" /> Copiar
        </>
      )}
    </button>
  );
}
