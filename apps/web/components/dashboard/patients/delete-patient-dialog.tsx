"use client";

import { useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";

// Diálogo de eliminación definitiva desde el kebab del perfil (DOC-02, A1).
// Disponible siempre (activo o archivado). Para habilitar el botón hay que
// escribir el nombre completo del paciente — protección contra borrados
// accidentales. Dispara la server action `deleteAction` (hard delete).
type Props = {
  patientName: string;
  deleteAction: () => Promise<void>;
};

export function DeletePatientDialog({ patientName, deleteAction }: Props) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const matches =
    confirmText.trim().toLowerCase() === patientName.trim().toLowerCase();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-500/10"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Eliminar paciente
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-border border-t-[3px] border-t-[#B3261E] bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#B3261E]/10 text-[#B3261E]">
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-lg font-extrabold leading-tight text-ink">
                  ¿Eliminar a {patientName} definitivamente?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="text-sm text-ink-muted">
              Se borrarán todas sus mediciones, planes, notas y consultas
              asociadas. Esta acción{" "}
              <strong className="text-ink">no se puede deshacer</strong>. Escribe{" "}
              <strong className="text-ink">{patientName}</strong> para
              confirmar.
            </p>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={patientName}
              className="mt-3 w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink focus:border-[#B3261E] focus:outline-none"
            />
            <form action={deleteAction} className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!matches}
                className="rounded-lg bg-[#B3261E] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
              >
                Eliminar definitivamente
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
