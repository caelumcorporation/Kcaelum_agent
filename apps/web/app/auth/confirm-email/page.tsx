import Link from "next/link";
import { Mail } from "lucide-react";

import { ResendConfirmation } from "@/components/auth/resend-confirmation";

type SearchParams = Promise<{ email?: string; resent?: string }>;

export default async function ConfirmEmailPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { email, resent } = await searchParams;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="absolute left-6 top-6 font-display text-xl font-extrabold uppercase tracking-tight text-ink transition-opacity duration-150 hover:opacity-80 sm:left-8 sm:top-8"
      >
        Kcaelum
      </Link>

      <main className="relative w-full max-w-md">
        {resent ? (
          <div className="absolute -top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-[12.5px] font-medium text-accent-foreground shadow-[0_6px_18px_rgba(31,78,61,0.3)]">
            ✓ Enlace reenviado
          </div>
        ) : null}

        <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full bg-accent-glow text-accent">
            <Mail className="size-6" aria-hidden="true" />
          </div>
          <h1 className="font-display-sans text-2xl font-semibold tracking-tight text-ink">
            Confirma tu correo
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            {resent ? "Te reenviamos el enlace a" : "Te enviamos un enlace de confirmación a"}
          </p>
          {email ? (
            <p className="mt-1 font-mono text-[13px] text-ink">{email}</p>
          ) : (
            <p className="mt-1 text-sm text-ink-muted">tu correo</p>
          )}

          <div className="mt-8">
            <ResendConfirmation email={email} initialCountdown={resent ? 52 : 0} />
          </div>

          <Link
            href="/signup"
            className="mt-4 inline-block text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline"
          >
            ¿Correo equivocado?{" "}
            <span className="font-medium text-accent">Cambiar correo</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
