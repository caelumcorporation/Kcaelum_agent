"use client";

import { useState } from "react";
import { CalendarRange } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// B23 · Editor de vigencia del plan: desde / hasta + "sin fecha de fin"
// (indefinido). Calcula la duración en días y persiste vía server action.
export function PlanValidityEditor({
  action,
  startDate,
  endDate,
  isOpenEnded,
}: {
  action: (formData: FormData) => void;
  startDate: string | null;
  endDate: string | null;
  isOpenEnded: boolean;
}) {
  const [start, setStart] = useState(startDate ?? "");
  const [end, setEnd] = useState(endDate ?? "");
  const [open, setOpen] = useState(isOpenEnded);

  const days =
    !open && start && end
      ? Math.round(
          (new Date(end).getTime() - new Date(start).getTime()) / 86_400_000,
        ) + 1
      : null;

  const inputCls =
    "h-9 rounded-lg border border-border bg-surface px-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-accent/30";

  return (
    <form
      action={action}
      className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-muted"
    >
      <CalendarRange className="size-4 text-ink-faint" aria-hidden="true" />
      <label className="flex items-center gap-1.5">
        Desde
        <input
          type="date"
          name="starts_on"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={inputCls}
        />
      </label>
      <label
        className={cn(
          "flex items-center gap-1.5",
          open && "opacity-40",
        )}
      >
        Hasta
        <input
          type="date"
          name="ends_on"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          disabled={open}
          className={inputCls}
        />
      </label>
      <label className="flex cursor-pointer items-center gap-1.5">
        <input
          type="checkbox"
          name="is_open_ended"
          checked={open}
          onChange={(e) => setOpen(e.target.checked)}
          className="accent-[#1F4E3D]"
        />
        Sin fecha de fin
      </label>
      {days != null ? (
        <span className="font-mono text-xs text-ink-faint">
          Plan de {days} días
        </span>
      ) : null}
      <Button type="submit" variant="secondary" size="sm">
        Guardar vigencia
      </Button>
    </form>
  );
}
