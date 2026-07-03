"use client";

import * as React from "react";
import { Check, Pencil, Plus, StickyNote, X } from "lucide-react";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { InlineEditResult } from "@/app/(dashboard)/dashboard/patients/[id]/inline-edit-actions";

export type RecentNote = {
  /** id compuesto único (p. ej. "pn-123" / "cn-456"). */
  id: string;
  /** Origen de la nota: nota suelta o nota interna de consulta. */
  source: "patient" | "consultation";
  /** id real de la fila (patient_notes.id o consultations.id). */
  rawId: string;
  /** Columna de la consulta que respalda la nota (internal_notes por defecto,
   *  anamnesis_text en consultas de control sin nota interna). */
  consultationField?: "internal_notes" | "anamnesis_text";
  body: string;
  author: string;
  dateLabel: string;
};

// Resalta #hashtags dentro del texto de la nota (acento v8).
function highlightHashtags(text: string) {
  return text.split(/(#[\p{L}\d_-]+)/u).map((part, i) =>
    part.startsWith("#") ? (
      <span key={i} className="font-semibold text-accent">
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

// B16 · Card "Últimas notas" del Resumen. Lote 2: cada nota es editable inline
// con confirmación ("¿Estás seguro?"), y se puede agregar una nota nueva en el
// momento. Edita su fuente real: patient_notes o consultations.internal_notes.
export function RecentNotesCard({
  patientId,
  notes,
  updatePatientNote,
  updateConsultationNote,
  addPatientNote,
}: {
  patientId: string;
  notes: RecentNote[];
  updatePatientNote: (
    patientId: string,
    noteId: string,
    body: string,
  ) => Promise<InlineEditResult>;
  updateConsultationNote: (
    patientId: string,
    consultationId: string,
    body: string,
    field?: "internal_notes" | "anamnesis_text",
  ) => Promise<InlineEditResult>;
  addPatientNote: (
    patientId: string,
    body: string,
  ) => Promise<InlineEditResult>;
}) {
  const confirm = useConfirm();
  const toast = useToast();

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const [pending, setPending] = React.useState(false);

  const [adding, setAdding] = React.useState(false);
  const [addDraft, setAddDraft] = React.useState("");

  function startEdit(n: RecentNote) {
    setEditingId(n.id);
    setDraft(n.body);
    setAdding(false);
  }
  function cancel() {
    setEditingId(null);
    setDraft("");
  }

  async function saveEdit(n: RecentNote) {
    const text = draft.trim();
    if (!text) {
      toast.error("Nota vacía", "La nota no puede quedar vacía.");
      return;
    }
    if (text === n.body.trim()) {
      cancel();
      return;
    }
    const ok = await confirm({
      title: "¿Estás seguro?",
      description: "Se modificará esta nota del paciente.",
      confirmLabel: "Sí, modificar",
      variant: "warning",
    });
    if (!ok) return;

    setPending(true);
    const result =
      n.source === "consultation"
        ? await updateConsultationNote(
            patientId,
            n.rawId,
            text,
            n.consultationField,
          )
        : await updatePatientNote(patientId, n.rawId, text);
    setPending(false);

    if (!result.ok) {
      toast.error("No se pudo guardar", result.error);
      return;
    }
    cancel();
    toast.success("Guardado", "La nota se actualizó.");
  }

  async function saveAdd() {
    const text = addDraft.trim();
    if (!text) {
      toast.error("Nota vacía", "Escribe algo antes de guardar.");
      return;
    }
    setPending(true);
    const result = await addPatientNote(patientId, text);
    setPending(false);
    if (!result.ok) {
      toast.error("No se pudo guardar", result.error);
      return;
    }
    setAddDraft("");
    setAdding(false);
    toast.success("Nota agregada", "Se guardó la nota.");
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="kc-eyebrow">Últimas notas</h2>
        <button
          type="button"
          onClick={() => {
            setAdding((v) => !v);
            setEditingId(null);
          }}
          className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:text-accent"
        >
          <Plus className="size-3" aria-hidden="true" />
          Agregar nota
        </button>
      </div>

      {adding ? (
        <div className="mb-3 rounded-lg border border-accent bg-accent-glow/40 p-3">
          <Textarea
            rows={3}
            autoFocus
            value={addDraft}
            onChange={(e) => setAddDraft(e.target.value)}
            placeholder="Escribe una nota…"
          />
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" onClick={saveAdd} disabled={pending}>
              <Check className="size-3.5" aria-hidden="true" />
              {pending ? "Guardando…" : "Guardar"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setAdding(false);
                setAddDraft("");
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {notes.length === 0 && !adding ? (
        <p className="text-sm text-ink-muted">
          Aún no hay notas. Agrega una con “Agregar nota” o tómalas durante las
          consultas.
        </p>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => {
            const editing = editingId === n.id;
            if (editing) {
              return (
                <li
                  key={n.id}
                  className="rounded-lg border border-accent bg-accent-glow/40 p-3"
                >
                  <Textarea
                    rows={3}
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => saveEdit(n)}
                      disabled={pending}
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      {pending ? "Guardando…" : "Guardar"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={cancel}
                      disabled={pending}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                      Cancelar
                    </Button>
                  </div>
                </li>
              );
            }
            return (
              <li key={n.id} className="group flex gap-3">
                <StickyNote
                  className="mt-0.5 size-4 shrink-0 text-ink-faint"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => startEdit(n)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="line-clamp-2 text-sm leading-relaxed text-ink">
                    {highlightHashtags(n.body)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
                    {n.author} · {n.dateLabel}
                    <Pencil
                      className="size-3 opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
