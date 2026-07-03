"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

// Dropdown sencillo con cierre al click-outside. Trigger y contenido libres.
export function Menu({
  triggerContent,
  triggerClassName,
  children,
  align = "end",
}: {
  triggerContent: ReactNode;
  triggerClassName?: string;
  children: ReactNode;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={triggerClassName}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {triggerContent}
      </button>
      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute z-50 mt-1.5 min-w-[240px] overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-[0_18px_60px_-12px_rgba(26,23,20,0.18)] animate-[kc-menu-in_0.14s_cubic-bezier(0.22,1,0.36,1)]",
            align === "end" ? "right-0 origin-top-right" : "left-0 origin-top-left",
          )}
          onClick={(e) => {
            // Solo autocerramos al navegar por un enlace. Para items que hacen
            // submit de un <form> (Archivar/Reactivar) o botones que abren un
            // diálogo (Eliminar), NO desmontamos el subtree en el mismo click:
            // si lo hiciéramos, el submit nativo no llegaría a dispararse y el
            // diálogo nunca se montaría. El click-outside (mousedown) cierra el
            // resto.
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-surface-soft active:bg-border/50",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function MenuDivider() {
  return <div className="my-1.5 h-px bg-border" />;
}
