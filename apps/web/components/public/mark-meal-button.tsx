"use client";

import { useState } from "react";
import { Check } from "lucide-react";

// Botón "Marcar como cumplida" del HTML compartible. POST al endpoint público
// con el token; no requiere sesión.

export function MarkMealButton({
  token,
  mealId,
  accent,
}: {
  token: string;
  mealId: string;
  accent: string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );

  async function mark() {
    setState("loading");
    try {
      const res = await fetch(
        `/api/plan-share/${encodeURIComponent(token)}/meal-completed`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ meal_id: mealId }),
        },
      );
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-white"
        style={{ backgroundColor: accent }}
      >
        <Check className="size-4" aria-hidden="true" />
        Cumplida
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void mark()}
      disabled={state === "loading"}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60"
      style={{ borderColor: accent, color: accent }}
    >
      <Check className="size-4" aria-hidden="true" />
      {state === "loading"
        ? "Guardando…"
        : state === "error"
          ? "Reintentar"
          : "Marcar como cumplida"}
    </button>
  );
}
