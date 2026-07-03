"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { resendConfirmation } from "@/app/(auth)/login/actions";

// Botón "Reenviar enlace" con countdown anti-spam (mockup confirm-email).
// Postea al server action `resendConfirmation`. Tras enviar, deshabilita el
// botón y muestra "Reenviar en M:SS" hasta agotar el contador.
export function ResendConfirmation({
  email,
  initialCountdown = 0,
}: {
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

  return (
    <form action={resendConfirmation} onSubmit={() => setLeft(60)}>
      {email ? <input type="hidden" name="email" value={email} /> : null}
      <Button type="submit" size="lg" className="w-full" disabled={left > 0}>
        {left > 0 ? `Reenviar en ${mmss}` : "Reenviar enlace"}
      </Button>
    </form>
  );
}
