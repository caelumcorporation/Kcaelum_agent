"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Campo de contraseña con toggle de ojo (mostrar/ocultar). Controlado opcional
// para que el formulario padre valide coincidencia / fuerza.
export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete = "new-password",
  minLength = 8,
  invalid = false,
  placeholder,
}: {
  id: string;
  name: string;
  label: string;
  value?: string;
  onChange?: (v: string) => void;
  autoComplete?: string;
  minLength?: number;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-2">
      <Label
        htmlFor={id}
        className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-faint"
      >
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          placeholder={placeholder}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          className={cn("pr-10", invalid && "border-destructive")}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-faint hover:text-ink"
          aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
        >
          {show ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

// Calcula fuerza 0–4 a partir de longitud y variedad de caracteres.
export function passwordStrength(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(4, score);
}

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordStrength(password);
  const labels = ["", "Débil", "Aceptable", "Buena", "Segura"];
  const colors = ["", "#b3261e", "#b08d2e", "#4fb58c", "#1f4e3d"];
  return (
    <div>
      <div className="flex gap-1">
        {Array.from({ length: 4 }, (_, i) => (
          <span
            key={i}
            className="h-1 flex-1 rounded-full"
            style={{ background: i < score ? colors[score] : "var(--bg-soft)" }}
          />
        ))}
      </div>
      {password ? (
        <p className="mt-1.5 font-mono text-[10px] text-ink-faint">
          {labels[score]} · mínimo 8 caracteres
        </p>
      ) : null}
    </div>
  );
}
