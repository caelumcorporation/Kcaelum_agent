import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { signUp } from "./actions";

type SearchParams = Promise<{ error?: string }>;

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;

  return (
    <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
      <div className="kc-enter-item mb-8" style={{ "--kc-i": 0 } as React.CSSProperties}>
        <p className="kc-eyebrow mb-3 text-accent">Empieza gratis · 14 días</p>
        <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
          Crea tu cuenta
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Todas las features Pro. Sin tarjeta de crédito.
        </p>
      </div>

      <form
        action={signUp}
        className="kc-enter-item space-y-4"
        style={{ "--kc-i": 1 } as React.CSSProperties}
      >
        <div className="space-y-2">
          <Label
            htmlFor="full_name"
            className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
          >
            Nombre completo
          </Label>
          <Input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            placeholder="María García"
          />
        </div>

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
            placeholder="tu@correo.com"
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password"
            className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
          >
            Contraseña
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Mínimo 8 caracteres"
          />
        </div>

        <label className="flex items-start gap-2.5 text-sm text-ink-muted">
          <input
            type="checkbox"
            name="accept_terms"
            value="1"
            required
            className="mt-0.5 size-4 rounded border-border accent-accent"
          />
          <span>
            Acepto los{" "}
            <Link
              href="/terminos"
              target="_blank"
              className="font-medium text-ink underline-offset-4 hover:underline"
            >
              términos
            </Link>{" "}
            y la{" "}
            <Link
              href="/privacidad"
              target="_blank"
              className="font-medium text-ink underline-offset-4 hover:underline"
            >
              política de privacidad
            </Link>
            .
          </span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full">
          Crear cuenta →
        </Button>

        <p className="text-center font-mono text-[11px] uppercase tracking-[0.12em] text-ink-faint">
          Sin tarjeta · Yape · Plin · Culqi
        </p>
      </form>

      <p
        className="kc-enter-item mt-6 text-center text-sm text-ink-muted"
        style={{ "--kc-i": 2 } as React.CSSProperties}
      >
        ¿Ya tienes cuenta?{" "}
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
