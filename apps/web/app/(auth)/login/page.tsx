import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { resendConfirmation, signIn } from "./actions";

type SearchParams = Promise<{
  error?: string;
  unconfirmed?: string;
  email?: string;
}>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error, unconfirmed, email } = await searchParams;

  return (
    <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="kc-enter-item mb-8" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <p className="kc-eyebrow mb-3 text-accent">Bienvenido</p>
        <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
          Inicia sesión
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Entra a tu consultorio.
        </p>
      </div>

      {unconfirmed && (
        <div className="mb-4 rounded-md border border-border bg-secondary/40 px-4 py-3">
          <p className="text-sm text-foreground">
            Tu correo aún no está confirmado. Revisa tu bandeja o reenvía el
            enlace de confirmación.
          </p>
          <form action={resendConfirmation} className="mt-3">
            <input type="hidden" name="email" value={email ?? ""} />
            <Button type="submit" variant="outline" size="sm">
              Reenviar email de confirmación
            </Button>
          </form>
        </div>
      )}

      <form
        action={signIn}
        className="kc-enter-item space-y-4"
        style={{ "--kc-i": 1 } as React.CSSProperties}
      >
        <div className="space-y-2">
          <Label
            htmlFor="email"
            className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
          >
            Correo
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

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
            >
              Contraseña
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Tu contraseña"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full">
          Entrar →
        </Button>
      </form>

      <p
        className="kc-enter-item mt-6 text-center text-sm text-ink-muted"
        style={{ "--kc-i": 2 } as React.CSSProperties}
      >
        ¿No tienes cuenta aún?{" "}
        <Link
          href="/signup"
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          Crea una
        </Link>
      </p>
    </div>
  );
}
