"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

// KCAELUM v8 — Select propio (reemplaza al <select> nativo).
// El <select> nativo abre una lista que pinta el SO (azul, cuadrada) y no se
// puede estilar. Este componente mantiene el MISMO API de call-site (acepta
// <option> como children, name, defaultValue, value, onChange, required,
// disabled) pero renderiza un dropdown de marca: redondeado, sombra en capas,
// opción seleccionada en accent-glow, entrada animada y navegación por teclado.
// El valor viaja en un <input type="hidden"> para los Server Actions / FormData.

type Opt = { value: string; label: string; disabled?: boolean };

function parseOptions(children: React.ReactNode): Opt[] {
  const out: Opt[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === "option") {
      const v = (child.props as { value?: unknown }).value;
      const raw = (child.props as { children?: React.ReactNode }).children;
      out.push({
        value: v == null ? "" : String(v),
        label: typeof raw === "string" ? raw : String(raw ?? ""),
        disabled: (child.props as { disabled?: boolean }).disabled,
      });
    } else if (
      child.type === "optgroup" ||
      child.type === React.Fragment
    ) {
      out.push(
        ...parseOptions(
          (child.props as { children?: React.ReactNode }).children,
        ),
      );
    }
  });
  return out;
}

const Select = React.forwardRef<
  HTMLSelectElement,
  Pick<React.SelectHTMLAttributes<HTMLSelectElement>, "name" | "defaultValue" | "value" | "onChange" | "required" | "disabled" | "id" | "className" | "children">
>(
  (
    {
      className,
      children,
      value,
      defaultValue,
      onChange,
      name,
      disabled,
      required,
      id,
      ...props
    },
    ref,
  ) => {
    const options = React.useMemo(() => parseOptions(children), [children]);
    const isControlled = value !== undefined;
    const [internal, setInternal] = React.useState<string>(
      defaultValue != null ? String(defaultValue) : (options[0]?.value ?? ""),
    );
    const current = isControlled ? String(value ?? "") : internal;

    const [open, setOpen] = React.useState(false);
    const [active, setActive] = React.useState(0);
    const rootRef = React.useRef<HTMLDivElement>(null);

    const selected = options.find((o) => o.value === current);
    const placeholder = options[0]?.label ?? "Selecciona…";

    React.useEffect(() => {
      function onDoc(e: MouseEvent) {
        if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
          setOpen(false);
        }
      }
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }, []);

    function openList() {
      if (disabled) return;
      setActive(Math.max(0, options.findIndex((o) => o.value === current)));
      setOpen(true);
    }

    function commit(opt: Opt) {
      if (opt.disabled) return;
      if (!isControlled) setInternal(opt.value);
      setOpen(false);
      onChange?.({
        target: { value: opt.value, name: name ?? "" },
        currentTarget: { value: opt.value, name: name ?? "" },
      } as unknown as React.ChangeEvent<HTMLSelectElement>);
    }

    function onTriggerKey(e: React.KeyboardEvent) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open ? setActive((a) => Math.min(options.length - 1, a + 1)) : openList();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
      } else if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "Enter" && open) {
        e.preventDefault();
        const o = options[active];
        if (o) commit(o);
      }
    }

    return (
      <div ref={rootRef} className="relative">
        <input
          ref={ref as unknown as React.Ref<HTMLInputElement>}
          type="hidden"
          name={name}
          value={current}
          required={required}
        />
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onTriggerKey}
          className={cn(
            "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm text-foreground transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            !current && "text-ink-faint",
            open && "border-border-strong",
            className,
          )}
          {...props}
        >
          <span className="truncate">
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        {open ? (
          <div
            role="listbox"
            tabIndex={-1}
            className="absolute z-50 mt-1.5 max-h-64 w-full origin-top overflow-auto rounded-xl border border-border bg-surface p-1.5 shadow-[0_22px_60px_-18px_rgba(26,23,20,0.3)] animate-[kc-menu-in_0.14s_cubic-bezier(0.22,1,0.36,1)]"
          >
            {options.map((o, i) => {
              const isSel = o.value === current;
              return (
                <button
                  key={o.value + i}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  disabled={o.disabled}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => commit(o)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    o.disabled
                      ? "cursor-not-allowed text-ink-faint opacity-60"
                      : "cursor-pointer text-ink",
                    i === active && !o.disabled && !isSel && "bg-surface-soft",
                    isSel && "bg-accent-glow font-medium text-accent",
                  )}
                >
                  <span className="truncate">{o.label}</span>
                  {isSel ? (
                    <Check className="size-4 shrink-0 text-accent" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  },
);
Select.displayName = "Select";

export { Select };
