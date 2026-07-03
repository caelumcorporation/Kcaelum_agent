"use client";

import * as React from "react";
import { Check, Pencil, Plus, X } from "lucide-react";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/utils";
import type { InlineEditResult } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

// ── InlineEditField (Lote C) ──
// Campo editable inline desde el perfil. En lectura muestra el valor (o el
// placeholder si está vacío) con un lápiz al hover. Al hacer click entra en
// modo edición; al guardar (si cambió) pide confirmación con <ConfirmDialog>
// y persiste vía `onSave` (un server action). Éxito → toast "Guardado".
//
// Tipos soportados: text · textarea · number · select · date · chips.
// El valor escalar viaja en `value` (string | null); los chips en `chipsValue`
// (string[]). `onSave` recibe el nuevo valor ya en el tipo correcto.

export type InlineEditOption = { value: string; label: string };

type Props = {
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "date" | "chips";
  /** Valor escalar actual (todos los tipos menos chips). */
  value?: string | null;
  /** Valor actual para type="chips". */
  chipsValue?: string[];
  /** Texto ya formateado para el modo lectura (cae a `value`). */
  displayValue?: string;
  placeholder?: string;
  /** Opciones para type="select". */
  options?: InlineEditOption[];
  /** Opciones sugeridas para type="chips". */
  chipsOptions?: string[];
  onSave: (next: string | string[] | null) => Promise<InlineEditResult>;
  /** Validación client-side opcional. Devuelve mensaje de error o null. */
  validate?: (next: string | string[] | null) => string | null;
  /** "row" (label · valor) o "block" (eyebrow + valor grande). */
  layout?: "row" | "block";
  inputType?: React.HTMLInputTypeAttribute;
  /**
   * Si es true (default) pide confirmación con <ConfirmDialog> antes de
   * guardar; los campos clínicos sensibles lo usan. Los campos simples
   * (correo, teléfono, ocupación, estilo de vida…) pasan `false` para guardar
   * directo + toast.
   */
  confirmOnSave?: boolean;
};

function sameChips(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

export function InlineEditField({
  label,
  type = "text",
  value,
  chipsValue,
  displayValue,
  placeholder = "—",
  options,
  chipsOptions,
  onSave,
  validate,
  layout = "row",
  inputType,
  confirmOnSave = true,
}: Props) {
  const confirm = useConfirm();
  const toast = useToast();

  const [editing, setEditing] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Borradores por tipo.
  const [draft, setDraft] = React.useState<string>(value ?? "");
  const [chips, setChips] = React.useState<string[]>(chipsValue ?? []);
  const [adding, setAdding] = React.useState(false);
  const [chipDraft, setChipDraft] = React.useState("");

  function startEdit() {
    setDraft(value ?? "");
    setChips(chipsValue ?? []);
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setError(null);
    setAdding(false);
    setChipDraft("");
  }

  function toggleChip(o: string) {
    setChips((prev) =>
      prev.includes(o) ? prev.filter((x) => x !== o) : [...prev, o],
    );
  }

  function commitChip() {
    const v = chipDraft.trim();
    if (v && !chips.includes(v)) setChips((c) => [...c, v]);
    setChipDraft("");
    setAdding(false);
  }

  async function save() {
    const next: string | string[] | null =
      type === "chips" ? chips : draft.trim() === "" ? null : draft.trim();

    // ¿Cambió?
    const unchanged =
      type === "chips"
        ? sameChips(chips, chipsValue ?? [])
        : (next ?? "") === (value ?? "");
    if (unchanged) {
      cancel();
      return;
    }

    const validationError = validate?.(next) ?? null;
    if (validationError) {
      setError(validationError);
      return;
    }

    if (confirmOnSave) {
      const ok = await confirm({
        title: "¿Modificar este campo?",
        description: `Se actualizará "${label}" del paciente.`,
        confirmLabel: "Sí, modificar",
        variant: "warning",
      });
      if (!ok) return;
    }

    setPending(true);
    setError(null);
    const result = await onSave(next);
    setPending(false);

    if (!result.ok) {
      setError(result.error);
      toast.error("No se pudo guardar", result.error);
      return;
    }
    setEditing(false);
    setAdding(false);
    toast.success("Guardado", `Se actualizó ${label.toLowerCase()}.`);
  }

  // ── Modo lectura ──
  if (!editing) {
    const shown =
      type === "chips"
        ? displayValue?.trim() ||
          ((chipsValue ?? []).length > 0
            ? (chipsValue ?? []).join(" · ")
            : placeholder)
        : (displayValue ?? value ?? "").toString().trim() || placeholder;
    const isEmpty = shown === placeholder;

    if (layout === "block") {
      return (
        <button
          type="button"
          onClick={startEdit}
          className="group block w-full text-left"
        >
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-faint">
            {label}
          </span>
          <span className="mt-2 flex items-start gap-1.5">
            <span
              className={cn(
                "font-display-sans text-[19px] font-semibold leading-tight",
                isEmpty ? "text-ink-faint" : "text-ink",
              )}
            >
              {shown}
            </span>
            <Pencil
              className="mt-1 size-3.5 flex-none text-ink-faint opacity-0 transition-opacity group-hover:opacity-100"
              aria-hidden="true"
            />
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={startEdit}
        className="group flex w-full items-baseline justify-between gap-3 rounded-md py-0.5 text-left text-sm"
      >
        <span className="text-ink-muted">{label}</span>
        <span className="flex items-center gap-1.5 text-right">
          <span
            className={cn(
              "font-medium",
              isEmpty ? "text-ink-faint" : "text-ink",
            )}
          >
            {shown}
          </span>
          <Pencil
            className="size-3 flex-none text-ink-faint opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden="true"
          />
        </span>
      </button>
    );
  }

  // ── Modo edición ──
  return (
    <div className="rounded-lg border border-accent bg-accent-glow/40 p-3">
      <p className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-accent">
        {label}
      </p>

      {type === "select" ? (
        <Select value={draft} onChange={(e) => setDraft(e.target.value)}>
          <option value="">Selecciona…</option>
          {(options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ) : type === "textarea" ? (
        <Textarea
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
        />
      ) : type === "date" ? (
        <DateField
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      ) : type === "chips" ? (
        <div className="flex flex-wrap gap-2">
          {(chipsOptions ?? []).map((o) => {
            const on = chips.includes(o);
            return (
              <button
                key={o}
                type="button"
                onClick={() => toggleChip(o)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-colors",
                  on
                    ? "border-accent bg-accent-glow text-accent"
                    : "border-border bg-surface text-ink-muted hover:border-accent",
                )}
              >
                {o}
              </button>
            );
          })}
          {chips
            .filter((c) => !(chipsOptions ?? []).includes(c))
            .map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 rounded-full border border-accent bg-accent-glow px-3 py-1.5 text-xs text-accent"
              >
                {c}
                <button
                  type="button"
                  onClick={() => toggleChip(c)}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-accent/15"
                  aria-label={`Quitar ${c}`}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          {adding ? (
            <input
              autoFocus
              value={chipDraft}
              onChange={(e) => setChipDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitChip();
                } else if (e.key === "Escape") {
                  setChipDraft("");
                  setAdding(false);
                }
              }}
              onBlur={commitChip}
              placeholder="Otro objetivo…"
              className="rounded-full border border-accent bg-surface px-3 py-1.5 text-xs text-ink outline-none focus:ring-2 focus:ring-accent/30"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-ink-faint px-3 py-1.5 text-xs text-ink-muted transition-colors hover:border-accent hover:text-accent"
            >
              <Plus className="size-3" aria-hidden="true" />
              Otro
            </button>
          )}
        </div>
      ) : (
        <Input
          type={inputType ?? (type === "number" ? "number" : "text")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
        />
      )}

      {error ? (
        <p className="mt-1.5 text-[11px] text-destructive">{error}</p>
      ) : null}

      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" onClick={save} disabled={pending}>
          <Check className="size-3.5" aria-hidden="true" />
          {pending ? "Guardando…" : "Guardar"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={cancel}
          disabled={pending}
        >
          Cancelar
        </Button>
      </div>
    </div>
  );
}
