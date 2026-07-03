"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, Loader2, X } from "lucide-react";

import {
  requestAccountDeletion,
  restoreAccountDeletion,
} from "@/app/(dashboard)/dashboard/settings/security/deletion-actions";

export type DeletionStats = {
  patients: number;
  plans: number;
  consultations: number;
  billed: number;
};

const dateFmt = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

function formatBilled(amount: number): string {
  return new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function AccountDeletionSection({
  email,
  stats,
  scheduledAt,
}: {
  email: string;
  stats: DeletionStats;
  scheduledAt: string | null;
}) {
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Fecha estimada de eliminación (+30 días) para mostrar en el modal.
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 30);

  // Estado: eliminación ya programada -> mostramos aviso + restaurar.
  if (scheduledAt) {
    const when = dateFmt.format(new Date(scheduledAt));
    return (
      <section className="mt-12 rounded-xl border border-amber-400/50 bg-amber-50/40 p-6">
        <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-amber-700">
          <AlertTriangle className="size-3.5" /> Eliminación programada
        </div>
        <h2 className="font-display text-2xl font-bold text-ink">
          Tu cuenta se eliminará el {when}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Tienes hasta esa fecha para cambiar de opinión. Después de ese día,
          todos tus datos se eliminarán permanentemente y no se podrán recuperar.
        </p>
        <form
          action={async () => {
            setRestoring(true);
            await restoreAccountDeletion();
          }}
          className="mt-6"
        >
          <button
            type="submit"
            disabled={restoring}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {restoring ? <Loader2 className="size-4 animate-spin" /> : null}
            Restaurar mi cuenta
          </button>
        </form>
      </section>
    );
  }

  return (
    <>
      <section className="mt-12 rounded-xl border border-[#B3261E]/30 bg-[#B3261E]/[0.04] p-6">
        <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#B3261E]">
          Zona peligrosa
        </div>
        <h2 className="font-display text-2xl font-bold text-ink">
          Eliminar mi cuenta
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Eliminar tu cuenta es permanente. Tienes 30 días para cancelar después
          de iniciar el proceso. Te recomendamos descargar tus datos antes.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/dashboard/settings/security/export-account"
            className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-foreground"
          >
            <Download className="size-4" /> Descargar todos mis datos
          </Link>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-[#B3261E] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Eliminar mi cuenta
          </button>
        </div>
      </section>

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-8 shadow-xl">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute right-4 top-4 text-ink-faint hover:text-ink"
              aria-label="Cerrar"
            >
              <X className="size-5" />
            </button>

            <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#B3261E]">
              Eliminar cuenta
            </div>
            <h2 className="font-display text-3xl font-bold text-ink">
              ¿Estás seguro?
            </h2>

            <ul className="mt-5 space-y-1.5 rounded-lg border border-[#B3261E]/20 bg-[#B3261E]/[0.04] p-4 text-sm text-ink">
              <li>
                <strong>{stats.patients}</strong> pacientes activos
              </li>
              <li>
                <strong>{stats.plans}</strong> planes creados
              </li>
              <li>
                <strong>{stats.consultations}</strong> consultas registradas
              </li>
              <li>
                <strong>S/ {formatBilled(stats.billed)}</strong> facturado total
              </li>
            </ul>

            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              Todo esto se eliminará permanentemente el{" "}
              <strong className="text-ink">{dateFmt.format(targetDate)}</strong>.
              Después de esa fecha, NO se puede recuperar.
            </p>

            <form
              action={requestAccountDeletion}
              onSubmit={() => setSubmitting(true)}
              className="mt-6 space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="confirm_email"
                  className="text-sm font-medium text-ink"
                >
                  Escribe tu email para confirmar
                </label>
                <input
                  id="confirm_email"
                  name="confirm_email"
                  type="email"
                  required
                  autoComplete="off"
                  placeholder={email}
                  className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink focus:border-[#B3261E] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="current_password"
                  className="text-sm font-medium text-ink"
                >
                  Tu contraseña actual
                </label>
                <input
                  id="current_password"
                  name="current_password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink focus:border-[#B3261E] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-foreground"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#B3261E] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                  Sí, programar eliminación
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
