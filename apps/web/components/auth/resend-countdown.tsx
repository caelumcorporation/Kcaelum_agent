"use client";

import { useEffect, useState } from "react";

// Enlace "Reenviar" con countdown anti-spam para el estado "enviado" de
// /forgot-password. Arranca contando (el enlace acaba de enviarse) y, al
// agotarse, habilita un submit que repostea al server action recibido.
export function ResendCountdown({
  action,
  email,
  initialCountdown = 48,
}: {
  action: (formData: FormData) => void | Promise<void>;
  email: string | undefined;
  initialCountdown?: number;
}) {
  const [left, setLeft] = useState(initialCountdown);

  useEffect(() => {
    if (left <= 0) return;
    const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [left]);

  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  if (left > 0) {
    return <span className="text-ink-faint">Reenviar en {mmss}</span>;
  }

  return (
    <form action={action} onSubmit={() => setLeft(initialCountdown)} className="inline">
      {email ? <input type="hidden" name="email" value={email} /> : null}
      <button
        type="submit"
        className="font-medium text-accent underline-offset-4 hover:underline"
      >
        Reenviar enlace
      </button>
    </form>
  );
}
