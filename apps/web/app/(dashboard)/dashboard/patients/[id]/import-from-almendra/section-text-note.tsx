"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import type { ParseResult } from "@/lib/import/almendra/types";

import type { ActionResult } from "./actions";
import {
  ParseDetail,
  InlineError,
  type SectionStatus,
} from "./wizard-shared";

// Sección genérica "texto libre → 1 nota estructurada". La usan Condiciones de
// salud (sección 4) y Preferencias alimentarias (sección 5): ambas parsean a
// { text, items } y confirman vía una server action (patientId, rawText).
export function SectionTextNote({
  patientId,
  toastTitle,
  intro,
  placeholder,
  parseFn,
  confirmFn,
  onStatus,
}: {
  patientId: string;
  toastTitle: string;
  intro: React.ReactNode;
  placeholder: string;
  parseFn: (raw: string) => ParseResult<{ text: string; items: string[] }>;
  confirmFn: (patientId: string, rawText: string) => Promise<ActionResult>;
  onStatus: (status: SectionStatus) => void;
}) {
  const { toast } = useToast();
  const [rawText, setRawText] = React.useState("");
  const [parsed, setParsed] = React.useState<{
    text: string;
    items: string[];
  } | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [ignored, setIgnored] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handlePreview() {
    setError(null);
    const result = parseFn(rawText);
    if (!result.ok) {
      setError(result.error);
      setParsed(null);
      return;
    }
    setParsed(result.parsed);
    setWarnings(result.warnings);
    setIgnored(result.ignoredLines);
    onStatus("pasted");
  }

  function handleConfirm() {
    if (!parsed) return;
    setError(null);
    startTransition(async () => {
      const res = await confirmFn(patientId, rawText);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast({ variant: "success", title: `✓ ${toastTitle}`, description: res.message });
      onStatus("confirmed");
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">{intro}</p>

      <Textarea
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          if (parsed) {
            setParsed(null);
            onStatus("pending");
          }
        }}
        rows={7}
        spellCheck={false}
        placeholder={placeholder}
        className="font-mono text-xs"
      />

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={handlePreview}
          disabled={rawText.trim() === ""}
        >
          Previsualizar
        </Button>
      </div>

      <InlineError message={error} />

      {parsed && (
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-surface-soft p-4">
            <p className="text-sm text-ink">
              Se guardará como <strong>1 nota</strong> con{" "}
              <strong>{parsed.items.length} línea(s)</strong>. La nota llevará un
              encabezado con la fecha de migración.
            </p>
            {parsed.items.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                {parsed.items.slice(0, 8).map((it, i) => (
                  <li key={i}>• {it}</li>
                ))}
                {parsed.items.length > 8 && (
                  <li className="opacity-70">
                    …y {parsed.items.length - 8} más.
                  </li>
                )}
              </ul>
            )}
          </div>

          <ParseDetail data={parsed} warnings={warnings} ignoredLines={ignored} />

          <div className="flex justify-end">
            <Button type="button" onClick={handleConfirm} disabled={isPending}>
              {isPending ? "Guardando…" : "Confirmar y guardar nota"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
