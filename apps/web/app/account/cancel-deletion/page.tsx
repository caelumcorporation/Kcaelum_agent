import Link from "next/link";

import { cancelAccountDeletion } from "@/app/(dashboard)/dashboard/settings/security/deletion-actions";

type SearchParams = Promise<{ token?: string }>;

export default async function CancelDeletionPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { token } = await searchParams;
  const result = await cancelAccountDeletion(token ?? "");

  if (result.ok) {
    return (
      <div className="rounded-2xl border border-border bg-background p-8 shadow-sm">
        <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
          Eliminación cancelada
        </div>
        <h1 className="font-display text-3xl font-bold text-ink">
          Tu cuenta vuelve a estar activa
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          Cancelamos la eliminación de tu cuenta. Tus pacientes, planes y datos
          siguen intactos. Puedes iniciar sesión cuando quieras.
        </p>
        <div className="mt-8">
          <Link
            href="/login"
            className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Iniciar sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-background p-8 shadow-sm">
      <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-red-700">
        No se pudo cancelar
      </div>
      <h1 className="font-display text-3xl font-bold text-ink">
        Token inválido o ya cancelado
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
        El enlace puede haber expirado o la eliminación ya fue cancelada. Si
        necesitas ayuda, contáctanos.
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
