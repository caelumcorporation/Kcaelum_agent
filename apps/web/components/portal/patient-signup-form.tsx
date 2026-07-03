"use client";

import { useState } from "react";
import Link from "next/link";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/auth/password-field";
import { registerPatientAccount } from "@/app/p/[slug]/invitacion/signup/actions";

// Formulario de creación de cuenta del paciente (mockup portal-inv · 08).
// Postea al server action (stub) con el slug bindeado. Valida aceptación de
// términos en cliente antes de habilitar el botón.
export function SignupForm({
  slug,
  error,
}: {
  slug: string;
  error?: string;
}) {
  const [accepted, setAccepted] = useState(false);
  const [password, setPassword] = useState("");
  const action = registerPatientAccount.bind(null, slug);

  return (
    <form action={action} className="space-y-4">
      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="full_name">Nombre completo</Label>
        <Input
          id="full_name"
          name="full_name"
          type="text"
          autoComplete="name"
          required
          placeholder="Tu nombre y apellido"
        />
      </div>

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
        value={password}
        onChange={setPassword}
        placeholder="Mínimo 8 caracteres"
      />

      <label className="flex items-start gap-2.5 pt-1 text-[13px] leading-snug text-ink-muted">
        <input
          type="checkbox"
          name="accept_terms"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5 size-4 accent-accent"
          required
        />
        <span>
          Acepto los{" "}
          <Link href="/terminos" className="text-accent hover:underline">
            términos
          </Link>{" "}
          y el tratamiento de mis{" "}
          <Link href="/privacidad" className="text-accent hover:underline">
            datos de salud
          </Link>
          .
        </span>
      </label>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={!accepted || password.length < 8}
      >
        Empezar →
      </Button>
    </form>
  );
}
