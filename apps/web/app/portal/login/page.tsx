import type { Metadata } from "next";
import { Lock } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/auth/password-field";

import { patientLogin } from "./actions";

export const metadata: Metadata = {
  title: "Entrar a mi portal · KCAELUM",
  robots: { index: false, follow: false },
};

export default async function PortalLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <p className="kc-eyebrow mb-3 text-accent">Tu portal</p>
        <h1 className="font-display-sans text-[26px] font-semibold tracking-tight text-ink">
          Entra a tu portal
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Con el correo y la contraseña que creaste.
        </p>

        <form action={patientLogin} className="mt-6 space-y-4">
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="tu@correo.com"
            />
          </div>

          <PasswordField
            id="password"
            name="password"
            label="Contraseña"
            autoComplete="current-password"
            placeholder="Tu contraseña"
          />

          <Button type="submit" size="lg" className="w-full">
            Entrar →
          </Button>
        </form>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center font-mono text-[10px] text-ink-faint">
          <Lock className="size-3" aria-hidden="true" />
          Tus datos están cifrados y son privados
        </p>
      </div>
    </div>
  );
}
