"use client";

// Primitivas compartidas por los forms de sub-protocolos deportistas.
// Cada form recibe el AthleteModules completo y emite el objeto actualizado;
// estas utilidades reducen el boilerplate de inputs numéricos.

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type AthleteModules,
} from "@/lib/plans/athlete-types";

// Firma común de todos los forms de protocolo.
export type AthleteFormProps = {
  value: AthleteModules;
  onChange: (next: AthleteModules) => void;
};

export function FieldGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  step = "1",
  min = "0",
  max,
  suffix,
  hint,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step?: string;
  min?: string;
  max?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">
        {label}
        {suffix ? ` (${suffix})` : ""}
      </Label>
      <Input
        type="number"
        step={step}
        min={min}
        max={max}
        value={value ?? ""}
        onChange={(e) => {
          const t = e.target.value;
          onChange(t === "" ? null : Number(t));
        }}
        className="h-9 text-sm"
      />
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        placeholder={placeholder}
        className="h-9 text-sm"
      />
    </div>
  );
}

export function Citation({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md bg-secondary/60 px-3 py-2 text-[11px] text-muted-foreground">
      {children}
    </p>
  );
}
