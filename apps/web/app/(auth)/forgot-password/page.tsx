import Link from "next/link";
import { MailCheck } from "lucide-react";

import { ResendCountdown } from "@/components/auth/resend-countdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { requestPasswordReset } from "./actions";

type SearchParams = Promise<{
  error?: string;
  sent?: string;
  email?: string;
}>;

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error, sent, email } = await searchParams;

  if (sent) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-full bg-accent-glow text-accent">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>
        <h1 className="font-display-sans text-2xl font-semibold tracking-tight text-ink">
          Revisa tu correo
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Si existe una cuenta asociada a ese correo, te enviamos un enlace para
          restablecer tu contraseña. Revisa también spam y promociones.
        </p>
        <div className="mt-5 rounded-lg border border-border bg-surface-soft px-4 py-3 font-mono text-xs text-ink-muted">
          El enlace caduca en 60 minutos.
        </div>
        <div className="mt-5 text-sm text-ink-muted">
          ¿No llegó?{" "}
          <ResendCountdown action={requestPasswordReset} email={email} />
        </div>
        <Link
          href="/login"
          className="mt-6 inline-block text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          ← Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="kc-enter-item mb-8" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <p className="kc-eyebrow mb-3 text-accent">Recuperar acceso</p>
        <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
          Restablecer contraseña
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Ingresa el correo de tu cuenta y te enviaremos un enlace para crear
          una nueva.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="kc-enter-item mb-5 flex gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3"
          style={{ "--kc-i": 1 } as React.CSSProperties}
        >
          <span aria-hidden="true" className="text-sm leading-tight text-destructive">
            ⚠
          </span>
          <div>
            <p className="text-sm font-semibold text-destructive">
              No pudimos procesar tu solicitud
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              Hubo un problema de nuestro lado. Vuelve a intentarlo en unos
              minutos.
            </p>
          </div>
        </div>
      )}

      <form
        action={requestPasswordReset}
        className="kc-enter-item space-y-4"
        style={{ "--kc-i": 2 } as React.CSSProperties}
      >
        <div className="space-y-2">
          <Label
            htmlFor="email"
            className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
          >
            Correo electrónico
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email ?? ""}
            placeholder="tu@correo.com"
          />
        </div>

        <Button type="submit" size="lg" className="w-full">
          {error ? "Reintentar →" : "Enviar enlace de recuperación →"}
        </Button>
      </form>

      <p
        className="kc-enter-item mt-6 text-center text-sm text-ink-muted"
        style={{ "--kc-i": 3 } as React.CSSProperties}
      >
        ¿Recordaste tu contraseña?{" "}
        <Link
          href="/login"
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}
