"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  PasswordField,
  PasswordStrength,
} from "@/components/auth/password-field";
import { updatePassword } from "@/app/(auth)/reset-password/actions";

// Form de nueva contraseña con medidor de fuerza, toggle de ojo y validación
// de coincidencia en cliente. Postea al server action `updatePassword`.
export function ResetPasswordForm({ serverError }: { serverError?: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const mismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = password.length >= 8 && password === confirm;

  return (
    <form
      action={updatePassword}
      className="kc-enter-item space-y-4"
      style={{ "--kc-i": 1 } as React.CSSProperties}
    >
      <div className="space-y-2">
        <PasswordField
          id="password"
          name="password"
          label="Contraseña nueva"
          value={password}
          onChange={setPassword}
          placeholder="Mínimo 8 caracteres"
        />
        <PasswordStrength password={password} />
      </div>

      <PasswordField
        id="confirm"
        name="confirm"
        label="Repetir contraseña"
        value={confirm}
        onChange={setConfirm}
        invalid={mismatch}
        placeholder="Repite la contraseña"
      />

      {mismatch ? (
        <p role="alert" className="text-sm text-destructive">
          ⚠ Las contraseñas no coinciden.
        </p>
      ) : null}

      {serverError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
        Guardar contraseña
      </Button>
    </form>
  );
}
