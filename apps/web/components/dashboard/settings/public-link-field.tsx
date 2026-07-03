"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";

// Campo "Tu enlace público": input del slug con un hint en vivo que muestra cómo
// queda la URL pública (/n/{slug}) a medida que el usuario escribe. La columna en
// BD sigue llamándose public_slug; aquí solo cambia la presentación.

type Props = {
  name: string;
  defaultValue?: string;
  placeholder?: string;
  id?: string;
};

export function PublicLinkField({
  name,
  defaultValue = "",
  placeholder = "maria-garcia",
  id,
}: Props) {
  const [value, setValue] = React.useState(defaultValue);

  return (
    <div className="space-y-1.5">
      <Input
        id={id}
        name={name}
        placeholder={placeholder}
        defaultValue={defaultValue}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
      />
      <p className="font-mono text-xs text-ink-faint">
        Tu página queda en: /n/{value.trim() || "[tu-enlace]"}
      </p>
    </div>
  );
}
