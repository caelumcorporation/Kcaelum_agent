"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  PackageForm,
  type PackageFormValues,
} from "@/components/dashboard/package-form";
import {
  createPackageInline,
  updatePackageInline,
} from "@/app/(dashboard)/dashboard/packages/actions";

// Modal de creación / edición de packs. Reemplaza la navegación a páginas
// dedicadas (/new, /[id]/edit) para no perder el contexto de la lista. Reusa el
// componente `PackageForm` y las server actions inline que devuelven resultado.

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  defaults?: PackageFormValues;
  onSubmit: (formData: FormData) => Promise<{ error?: string }>;
};

function PackDialog({
  open,
  onClose,
  title,
  submitLabel,
  defaults,
  onSubmit,
}: DialogProps) {
  const [error, setError] = useState<string | undefined>(undefined);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display-sans text-lg font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-faint hover:text-ink"
            aria-label="Cerrar"
          >
            <X className="size-5" />
          </button>
        </div>

        <PackageForm
          action={async (formData) => {
            const res = await onSubmit(formData);
            if (res.error) {
              setError(res.error);
              return;
            }
            setError(undefined);
            onClose();
          }}
          defaults={defaults}
          submitLabel={submitLabel}
          onCancel={onClose}
          error={error}
        />
      </div>
    </div>
  );
}

export function NewPackButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { success } = useToast();

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" /> Nuevo pack
      </Button>
      <PackDialog
        key={open ? "open" : "closed"}
        open={open}
        onClose={() => setOpen(false)}
        title="Nuevo pack"
        submitLabel="Crear pack"
        onSubmit={async (formData) => {
          const res = await createPackageInline(formData);
          if (!res.error) {
            success("Pack creado");
            router.refresh();
          }
          return res;
        }}
      />
    </>
  );
}

export function EditPackButton({
  pack,
  dark,
}: {
  pack: PackageFormValues & { id: string };
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { success } = useToast();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "font-medium underline-offset-4 hover:underline",
          dark ? "text-white" : "text-ink",
        )}
      >
        Editar
      </button>
      <PackDialog
        key={open ? "open" : "closed"}
        open={open}
        onClose={() => setOpen(false)}
        title="Editar pack"
        submitLabel="Guardar cambios"
        defaults={pack}
        onSubmit={async (formData) => {
          const res = await updatePackageInline(pack.id, formData);
          if (!res.error) {
            success("Pack actualizado");
            router.refresh();
          }
          return res;
        }}
      />
    </>
  );
}
