import Link from "next/link";
import { Clock } from "lucide-react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { ResetSuccessRedirect } from "@/components/auth/reset-success-redirect";

type SearchParams = Promise<{
  error?: string;
  expired?: string;
  success?: string;
}>;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error, expired, success } = await searchParams;

  // ── Estado: éxito · redirigiendo ──────────────────────────────────
  if (success) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full bg-accent text-2xl text-accent-foreground">
          ✓
        </div>
        <h1 className="font-display-sans text-2xl font-semibold tracking-tight text-ink">
          Contraseña actualizada
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Ya puedes usar tu nueva contraseña. Te llevamos a tu panel.
        </p>
        <ResetSuccessRedirect />
      </div>
    );
  }

  // ── Estado: enlace expirado ───────────────────────────────────────
  if (expired) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <Clock className="size-6" aria-hidden="true" />
        </div>
        <h1 className="font-display-sans text-2xl font-semibold tracking-tight text-ink">
          El enlace expiró
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Por seguridad, los enlaces de recuperación caducan a los 60 minutos.
          Solicita uno nuevo para continuar.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent/90"
        >
          Solicitar enlace nuevo →
        </Link>
        <Link
          href="/login"
          className="mt-4 inline-block text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          ← Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  // ── Estado: formulario ────────────────────────────────────────────
  return (
    <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="kc-enter-item mb-8" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <p className="kc-eyebrow mb-3 text-accent">Nueva contraseña</p>
        <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
          Crea tu contraseña
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Crea una contraseña nueva para tu cuenta. Mínimo 8 caracteres.
        </p>
      </div>

      <ResetPasswordForm serverError={error} />
    </div>
  );
}
