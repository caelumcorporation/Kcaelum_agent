import Link from "next/link";

export default function DeletionScheduledPage() {
  return (
    <div className="rounded-2xl border border-border bg-background p-8 shadow-sm">
      <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
        Eliminación programada
      </div>
      <h1 className="font-display text-3xl font-bold text-ink">
        Tu cuenta se eliminará pronto
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
        Recibirás un email con un enlace para cancelar la eliminación. Tienes 30
        días para cambiar de opinión. Después de esa fecha, todo se elimina
        permanentemente.
      </p>
      <div className="mt-8">
        <Link
          href="/"
          className="inline-flex items-center rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-foreground"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
