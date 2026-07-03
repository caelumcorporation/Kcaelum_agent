"use client";

import { Fragment, useMemo, useState } from "react";
import { Check, Copy, MessageCircle, X } from "lucide-react";

import { applyTemplate, composeWhatsAppUrl } from "@/lib/whatsapp/compose";
import { cn } from "@/lib/utils";

// ── Plantillas por defecto del composer ──────────────────────────────────────
// Bodies con variables {{...}} que resuelve applyTemplate (lib/whatsapp/compose).
// El nutri puede tener plantillas propias en BD, pero el composer rápido del FAB
// trabaja con este set fijo para no depender de una consulta server.
export type ComposerTemplateKind =
  | "reminder"
  | "followup"
  | "plan_delivery"
  | "payment";

type ComposerTemplate = {
  kind: ComposerTemplateKind;
  label: string;
  body: string;
};

const COMPOSER_TEMPLATES: ComposerTemplate[] = [
  {
    kind: "reminder",
    label: "Recordatorio de cita",
    body: "¡Hola {{nombre}}! Te recuerdo tu cita de control el {{fecha}}{{sede}}. Cualquier cosa me avisas por aquí. ¡Nos vemos!",
  },
  {
    kind: "followup",
    label: "Seguimiento semanal",
    body: "¡Hola {{nombre}}! ¿Cómo te fue esta semana con el plan? Cuéntame cómo te sentiste y si registraste tus comidas. Quedo atento para ajustar lo que haga falta.",
  },
  {
    kind: "plan_delivery",
    label: "Plan listo",
    body: "¡Hola {{nombre}}! Ya tienes tu nuevo plan alimenticio listo. Te lo comparto por aquí. Revísalo con calma y cualquier duda me escribes.",
  },
  {
    kind: "payment",
    label: "Cobro pendiente",
    body: "¡Hola {{nombre}}! Te recuerdo amablemente que tienes un pago pendiente{{monto}}. Cuando puedas, me confirmas por Yape o Plin. ¡Gracias!",
  },
];

export type ComposerVars = Record<string, string | null | undefined>;

export type ComposerPatient = {
  id: string;
  name: string;
  phone: string | null;
};

// Resalta los segmentos provenientes de variables {{...}} en el preview. Para no
// reimplementar el parser, resolvemos cada variable por separado y marcamos su
// valor; los tramos de texto literal quedan sin resaltar.
function PreviewBody({
  body,
  vars,
}: {
  body: string;
  vars: ComposerVars;
}) {
  const parts = useMemo(() => {
    const out: { text: string; highlight: boolean }[] = [];
    const re = /\{\{\s*([\w.]+)\s*\}\}/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body)) !== null) {
      if (m.index > last) {
        out.push({ text: body.slice(last, m.index), highlight: false });
      }
      const key = m[1] ?? "";
      const value = vars[key];
      const resolved = value == null ? "" : String(value);
      if (resolved) out.push({ text: resolved, highlight: true });
      last = m.index + m[0].length;
    }
    if (last < body.length) {
      out.push({ text: body.slice(last), highlight: false });
    }
    return out;
  }, [body, vars]);

  return (
    <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink">
      {parts.map((p, i) =>
        p.highlight ? (
          <span
            key={i}
            className="rounded bg-accent/12 px-1.5 py-0.5 font-medium text-accent"
          >
            {p.text}
          </span>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </p>
  );
}

type Props = {
  patient: ComposerPatient;
  /** Variables disponibles para resolver las plantillas (nombre, fecha, etc.). */
  vars?: ComposerVars;
  /** Cerrar el composer del todo. */
  onClose: () => void;
  /** Volver al selector de paciente ("Enviar a otro paciente"). */
  onSendAnother?: () => void;
  /** Log best-effort del envío. */
  logAction?: (
    patientId: string | null,
    log: {
      templateKind: string | null;
      messageBody: string;
      via: "copy" | "wa_url";
    },
  ) => Promise<void>;
  /** Marcar el recordatorio como enviado (checkbox de la confirmación). */
  onMarkSent?: (kind: ComposerTemplateKind) => Promise<void> | void;
};

type Stage = "compose" | "confirm";

// Modal composer de WhatsApp: selector de plantilla con chips, vista previa con
// variables resueltas y dos estados (compose → confirmación post-envío).
export function WhatsAppComposer({
  patient,
  vars = {},
  onClose,
  onSendAnother,
  logAction,
  onMarkSent,
}: Props) {
  const [activeKind, setActiveKind] = useState<ComposerTemplateKind>(
    COMPOSER_TEMPLATES[0]!.kind,
  );
  const [stage, setStage] = useState<Stage>("compose");
  const [copied, setCopied] = useState(false);
  const [markSent, setMarkSent] = useState(true);

  const mergedVars = useMemo<ComposerVars>(
    () => ({ nombre: patient.name.split(" ")[0], ...vars }),
    [patient.name, vars],
  );

  const active =
    COMPOSER_TEMPLATES.find((t) => t.kind === activeKind) ??
    COMPOSER_TEMPLATES[0]!;
  const resolvedBody = useMemo(
    () => applyTemplate(active.body, mergedVars),
    [active.body, mergedVars],
  );

  async function log(via: "copy" | "wa_url") {
    if (!logAction) return;
    try {
      await logAction(patient.id, {
        templateKind: active.kind,
        messageBody: resolvedBody,
        via,
      });
    } catch {
      /* log best-effort */
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(resolvedBody);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard puede fallar en http: ignoramos */
    }
    void log("copy");
  }

  function handleOpen() {
    try {
      void navigator.clipboard.writeText(resolvedBody);
    } catch {
      /* best-effort */
    }
    window.open(
      composeWhatsAppUrl(patient.phone ?? "", resolvedBody),
      "_blank",
      "noopener",
    );
    void log("wa_url");
    setStage("confirm");
  }

  async function handleClose() {
    if (markSent && onMarkSent) {
      try {
        await onMarkSent(active.kind);
      } catch {
        /* best-effort */
      }
    }
    onClose();
  }

  async function handleSendAnother() {
    if (markSent && onMarkSent) {
      try {
        await onMarkSent(active.kind);
      } catch {
        /* best-effort */
      }
    }
    if (onSendAnother) onSendAnother();
    else onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={stage === "compose" ? onClose : undefined}
    >
      {stage === "compose" ? (
        <div
          className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabecera */}
          <div className="relative border-b border-border px-7 py-5">
            <p className="kc-eyebrow mb-2 flex items-center gap-1.5 text-accent">
              <span className="size-1.5 rounded-full bg-accent" />
              WhatsApp · envío rápido
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-none tracking-tight text-ink">
              Mensaje a {patient.name}
            </h2>
            <p className="mt-1.5 font-mono text-xs text-ink-muted">
              {patient.phone ?? "Sin teléfono registrado"}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="absolute right-5 top-5 rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Cuerpo: chips + preview */}
          <div className="px-7 py-5">
            <p className="kc-eyebrow mb-3 text-ink-faint">Plantilla</p>
            <div className="mb-5 flex flex-wrap gap-2">
              {COMPOSER_TEMPLATES.map((t) => {
                const isActive = t.kind === activeKind;
                return (
                  <button
                    key={t.kind}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveKind(t.kind)}
                    className={cn(
                      "rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
                      isActive
                        ? "bg-accent text-white"
                        : "border border-[color:var(--border-strong)] bg-surface text-ink-muted hover:border-accent hover:text-ink",
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <p className="kc-eyebrow mb-2.5 text-ink-faint">
              Vista previa · variables resueltas
            </p>
            <div className="rounded-xl border border-border bg-surface-soft px-4 py-4">
              <PreviewBody body={active.body} vars={mergedVars} />
            </div>
          </div>

          {/* Pie: CTAs */}
          <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-soft px-7 py-4">
            <span className="font-mono text-[11px] text-ink-faint">
              Abre WhatsApp con el texto listo
            </span>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-foreground"
              >
                {copied ? (
                  <>
                    <Check className="size-4" /> Copiado
                  </>
                ) : (
                  <>
                    <Copy className="size-4" /> Copiar
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleOpen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
              >
                <MessageCircle className="size-4" /> Abrir WhatsApp
              </button>
            </div>
          </div>
        </div>
      ) : (
        // ── Estado confirmación ──────────────────────────────────────────────
        <div
          className="w-full max-w-[480px] overflow-hidden rounded-2xl border border-border bg-surface px-10 pb-8 pt-11 text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-5 grid size-[60px] place-items-center rounded-full bg-accent text-white">
            <Check className="size-7" />
          </div>
          <h2 className="mb-2.5 font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-ink">
            Listo para enviar
          </h2>
          <p className="mx-auto mb-6 max-w-sm text-sm leading-relaxed text-ink-muted">
            Copiamos el mensaje y abrimos WhatsApp en una pestaña nueva. Pégalo
            si no aparece y toca enviar.
          </p>

          <label className="mb-6 flex items-center gap-3 rounded-xl border border-border bg-surface-soft px-4 py-3.5 text-left">
            <input
              type="checkbox"
              checked={markSent}
              onChange={(e) => setMarkSent(e.target.checked)}
              className="size-4 shrink-0 accent-[color:var(--accent)]"
            />
            <span className="text-[13px] text-ink">
              Marcar {active.label.toLowerCase()} como enviado
            </span>
          </label>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-3 text-sm font-medium text-ink hover:border-foreground"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSendAnother}
              className="flex-1 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              Enviar a otro paciente
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
