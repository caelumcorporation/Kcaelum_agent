"use client";

import { Input } from "@/components/ui/input";

// Input de URL manual que escribe en un input oculto (por id) del form de
// marca, el mismo que usa el ImageUploader. Así el FormData lleva un solo
// campo por logo/foto, sin nombres duplicados.
export function UrlSyncInput({
  targetInputId,
  defaultValue,
  placeholder,
  ariaLabel,
}: {
  targetInputId: string;
  defaultValue?: string;
  placeholder?: string;
  ariaLabel: string;
}) {
  return (
    <Input
      type="url"
      defaultValue={defaultValue}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => {
        const hidden = document.getElementById(
          targetInputId,
        ) as HTMLInputElement | null;
        if (hidden) hidden.value = e.target.value;
      }}
    />
  );
}
