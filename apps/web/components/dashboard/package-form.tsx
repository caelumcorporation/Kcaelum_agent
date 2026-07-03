import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type PackageFormValues = {
  name?: string | null;
  description?: string | null;
  price_pen?: number | null;
  duration_days?: number | null;
  num_consultations?: number | null;
  num_plans?: number | null;
  active?: boolean | null;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  defaults?: PackageFormValues;
  submitLabel: string;
  /** URL del enlace "Cancelar" (uso página). Ignorado si se pasa onCancel. */
  cancelHref?: string;
  /** Si se provee, "Cancelar" es un botón que llama a esto (uso modal). */
  onCancel?: () => void;
  error?: string;
};

export function PackageForm({
  action,
  defaults,
  submitLabel,
  cancelHref,
  onCancel,
  error,
}: Props) {
  const d = defaults ?? {};
  const num = (v: number | null | undefined) => (v == null ? "" : String(v));

  return (
    <form action={action} className="space-y-5">
      <Field label="Nombre del pack" htmlFor="name" required>
        <Input
          id="name"
          name="name"
          required
          defaultValue={d.name ?? ""}
          placeholder="Pack 1 mes — Consulta + Plan + Seguimiento"
        />
      </Field>

      <Field label="Descripción" htmlFor="description">
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={d.description ?? ""}
          placeholder="Qué incluye, a quién va dirigido, condiciones…"
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Field label="Precio (S/)" htmlFor="price_pen">
          <Input
            id="price_pen"
            name="price_pen"
            type="number"
            step="0.50"
            min="0"
            defaultValue={num(d.price_pen)}
            placeholder="120.00"
          />
        </Field>
        <Field label="Duración (días)" htmlFor="duration_days">
          <Input
            id="duration_days"
            name="duration_days"
            type="number"
            min="0"
            defaultValue={num(d.duration_days)}
            placeholder="30"
          />
        </Field>
        <Field label="Consultas incluidas" htmlFor="num_consultations">
          <Input
            id="num_consultations"
            name="num_consultations"
            type="number"
            min="0"
            defaultValue={num(d.num_consultations)}
            placeholder="2"
          />
        </Field>
        <Field label="Planes incluidos" htmlFor="num_plans">
          <Input
            id="num_plans"
            name="num_plans"
            type="number"
            min="0"
            defaultValue={num(d.num_plans)}
            placeholder="1"
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          name="active"
          defaultChecked={d.active ?? true}
          className="size-4 rounded border-border text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
        Activo (visible para vender)
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            Cancelar
          </button>
        ) : (
          <Link
            href={cancelHref ?? "/dashboard/packages"}
            className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            Cancelar
          </Link>
        )}
        <Button type="submit" size="default">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}
