"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, X } from "lucide-react";

import { applyTemplate, composeWhatsAppUrl } from "@/lib/whatsapp/compose";
import { cn } from "@/lib/utils";

export type WhatsAppTemplate = {
  id: string;
  kind: string;
  name: string | null;
  body: string;
};

export type WhatsAppSendLog = {
  templateKind: string | null;
  messageBody: string;
  via: "copy" | "wa_url";
};

type Props = {
  phone: string;
  templates: WhatsAppTemplate[];
  vars: Record<string, string | null | undefined>;
  label?: string;
  logAction?: (log: WhatsAppSendLog) => Promise<void>;
};

export function QuickSendButton({
  phone,
  templates,
  vars,
  label = "WhatsApp",
  logAction,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<WhatsAppTemplate | null>(null);
  const [body, setBody] = useState("");
  const [copied, setCopied] = useState(false);

  function pickTemplate(t: WhatsAppTemplate) {
    setActive(t);
    setBody(applyTemplate(t.body, vars));
    setMenuOpen(false);
    setCopied(false);
  }

  async function log(via: "copy" | "wa_url") {
    if (!logAction) return;
    try {
      await logAction({
        templateKind: active?.kind ?? null,
        messageBody: body,
        via,
      });
    } catch {
      // El log es best-effort; nunca bloquea el envío.
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard puede fallar en http: ignoramos */
    }
    void log("copy");
  }

  function handleOpen() {
    window.open(composeWhatsAppUrl(phone, body), "_blank", "noopener");
    void log("wa_url");
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        title="Enviar mensaje por WhatsApp"
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#173E30]"
      >
        <MessageCircle className="size-4" aria-hidden="true" />
        {label}
      </button>

      {menuOpen ? (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 z-40 mt-1.5 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-xl">
            {templates.length === 0 ? (
              <p className="px-3 py-2 text-xs text-ink-muted">
                No tienes plantillas. Créalas en Configuración → Plantillas
                WhatsApp.
              </p>
            ) : (
              templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => pickTemplate(t)}
                  className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
                >
                  {t.name?.trim() || labelForKind(t.kind)}
                </button>
              ))
            )}
          </div>
        </>
      ) : null}

      {active ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setActive(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="kc-eyebrow mb-1">Vista previa del mensaje</p>
                <p className="font-mono text-[11px] text-ink-muted">
                  {active.name?.trim() || labelForKind(active.kind)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-3 text-sm text-ink focus:border-accent focus:outline-none"
            />

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-foreground"
              >
                {copied ? (
                  <>
                    <Check className="size-4" /> Copiado
                  </>
                ) : (
                  <>
                    <Copy className="size-4" /> Copiar mensaje
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleOpen}
                className={cn(
                  "inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90",
                )}
              >
                <MessageCircle className="size-4" /> Abrir WhatsApp
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function labelForKind(kind: string): string {
  const map: Record<string, string> = {
    welcome: "Bienvenida",
    reminder: "Recordatorio de cita",
    onboarding_link: "Link de onboarding",
    plan_delivery: "Envío de plan",
    followup: "Seguimiento",
    custom: "Mensaje personalizado",
  };
  return map[kind] ?? kind;
}
