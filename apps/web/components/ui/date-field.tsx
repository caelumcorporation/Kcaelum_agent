"use client";

import * as React from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { cn } from "@/lib/utils";

// KCAELUM v8 — DateField (reemplaza <input type="date">).
// El date picker nativo abre el calendario del navegador (azul, no estilable).
// Este lo sustituye por un calendario de marca: verde botánico, cream, popover
// redondeado con sombra en capas y entrada animada. Drop-in: mismo API
// (id, name, value en formato YYYY-MM-DD, onChange con target.value, required,
// disabled, min, max). El valor viaja en un <input type="hidden"> para FormData.

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const WEEKDAYS = ["LU", "MA", "MI", "JU", "VI", "SA", "DO"]; // semana inicia lunes

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function toISO(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function parseISO(v?: string): Date | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
function display(v?: string): string {
  const d = parseISO(v);
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "";
}
// Interpreta lo tipeado a mano: acepta dd/mm/aaaa (o con - .), yyyy-mm-dd y
// 8 dígitos pegados (ddmmaaaa). Devuelve "" para vacío, el ISO yyyy-mm-dd si
// es válido, o null si no parsea.
function parseTyped(raw: string): string | null {
  const t = raw.trim();
  if (!t) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : toISO(d);
  }
  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(t);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return Number.isNaN(d.getTime()) ? null : toISO(d);
  }
  // 8 dígitos pegados, sin separadores: se interpretan como ddmmaaaa.
  m = /^(\d{2})(\d{2})(\d{4})$/.exec(t);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return Number.isNaN(d.getTime()) ? null : toISO(d);
  }
  return null;
}

// Máscara en vivo mientras se teclea (bug #2). Si el usuario escribe algún
// separador (/ - .) respeta su formato — así puede tipear ISO aaaa-mm-dd o
// dd-mm-aaaa libremente. Si teclea dígitos puros, inserta "/" para formar
// dd/mm/aaaa progresivamente: "12031997" → "12/03/1997".
function maskInput(raw: string): string {
  if (/[/\-.]/.test(raw)) return raw;
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)
    .join("/");
}
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export type DateFieldProps = {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (e: { target: { value: string; name: string } }) => void;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
  placeholder?: string;
};

export function DateField({
  id,
  name,
  value,
  defaultValue,
  onChange,
  required,
  disabled,
  min,
  max,
  className,
  placeholder = "dd/mm/aaaa",
}: DateFieldProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const current = isControlled ? (value ?? "") : internal;

  const [open, setOpen] = React.useState(false);
  // Texto visible editable a mano (bug #14). Se sincroniza cuando cambia el
  // valor (selección desde el calendario o cambio externo).
  const [text, setText] = React.useState(() => display(current));
  const [invalid, setInvalid] = React.useState(false);
  React.useEffect(() => {
    setText(display(current));
    setInvalid(false);
  }, [current]);
  const today = React.useMemo(() => new Date(), []);
  const [view, setView] = React.useState<Date>(
    () => parseISO(current) ?? new Date(today.getFullYear(), today.getMonth(), 1),
  );
  // Vista del popover: grilla de días o selector rápido de año (bug #3).
  const [picker, setPicker] = React.useState<"days" | "years">("days");
  const rootRef = React.useRef<HTMLDivElement>(null);

  const minD = parseISO(min);
  const maxD = parseISO(max);
  // Rango de años para el selector (default: 1900 → hoy).
  const minYear = minD ? minD.getFullYear() : 1900;
  const maxYear = maxD ? maxD.getFullYear() : today.getFullYear();

  React.useEffect(() => {
    if (open) {
      setView(parseISO(current) ?? new Date(today.getFullYear(), today.getMonth(), 1));
      setPicker("days");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function emit(v: string) {
    if (!isControlled) setInternal(v);
    onChange?.({ target: { value: v, name: name ?? "" } });
  }
  function pick(d: Date) {
    emit(toISO(d));
    setOpen(false);
  }
  function isDisabled(d: Date) {
    if (minD && d < new Date(minD.getFullYear(), minD.getMonth(), minD.getDate())) return true;
    if (maxD && d > new Date(maxD.getFullYear(), maxD.getMonth(), maxD.getDate())) return true;
    return false;
  }

  // Construye la grilla del mes (semana inicia lunes).
  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // 0 = lunes
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells: Date[] = Array.from({ length: 42 }, (_, i) =>
    new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i),
  );
  const selectedDate = parseISO(current);

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={current} required={required} />
      <div className="relative">
        <input
          type="text"
          id={id}
          inputMode="numeric"
          disabled={disabled}
          value={text}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          onChange={(e) => {
            setText(maskInput(e.target.value));
            if (invalid) setInvalid(false);
          }}
          onBlur={() => {
            const iso = parseTyped(text);
            if (iso === null) {
              // Inválido: marca el error pero no bloquea el submit (el valor
              // que viaja en FormData es el último ISO válido del hidden input).
              setInvalid(text.trim() !== "");
              return;
            }
            setInvalid(false);
            emit(iso);
            setText(iso ? display(iso) : "");
          }}
          className={cn(
            "h-10 w-full rounded-lg border bg-surface px-3 py-2 pr-10 text-sm text-foreground transition-[border-color,box-shadow] duration-150 placeholder:text-ink-faint hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            invalid ? "border-destructive" : "border-border",
            open && !invalid && "border-border-strong",
            className,
          )}
        />
        <button
          type="button"
          aria-label="Abrir calendario"
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => !disabled && setOpen((o) => !o)}
          className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CalendarDays className="size-4" aria-hidden="true" />
        </button>
      </div>
      {invalid ? (
        <p className="mt-1 text-[11px] text-destructive">
          Fecha inválida. Usa dd/mm/aaaa o aaaa-mm-dd.
        </p>
      ) : null}

      {open ? (
        <div
          role="dialog"
          className="absolute z-50 mt-1.5 w-[280px] origin-top rounded-xl border border-border bg-surface p-3 shadow-[0_22px_60px_-18px_rgba(26,23,20,0.3)] animate-[kc-menu-in_0.14s_cubic-bezier(0.22,1,0.36,1)]"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPicker((p) => (p === "years" ? "days" : "years"))}
              aria-label="Elegir año"
              className="rounded-md px-1.5 py-0.5 font-display-sans text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
            >
              {picker === "years"
                ? `${Math.floor(year / 10) * 10} – ${Math.floor(year / 10) * 10 + 9}`
                : `${MONTHS[month]} ${year}`}
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={picker === "years" ? "Década anterior" : "Mes anterior"}
                onClick={() =>
                  picker === "years"
                    ? setView(new Date(year - 10, month, 1))
                    : setView(new Date(year, month - 1, 1))
                }
                className="grid size-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink active:bg-border/50"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label={picker === "years" ? "Década siguiente" : "Mes siguiente"}
                onClick={() =>
                  picker === "years"
                    ? setView(new Date(year + 10, month, 1))
                    : setView(new Date(year, month + 1, 1))
                }
                className="grid size-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink active:bg-border/50"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          {picker === "years" ? (
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 12 }, (_, i) => {
                const y = Math.floor(year / 10) * 10 - 1 + i;
                const yDis = y < minYear || y > maxYear;
                const isCur = y === year;
                return (
                  <button
                    key={y}
                    type="button"
                    disabled={yDis}
                    onClick={() => {
                      setView(new Date(y, month, 1));
                      setPicker("days");
                    }}
                    className={cn(
                      "grid h-9 place-items-center rounded-lg text-[13px] transition-colors",
                      yDis && "cursor-not-allowed text-ink-faint opacity-40",
                      !yDis && !isCur && "text-ink hover:bg-surface-soft",
                      isCur && "bg-accent font-semibold text-white hover:bg-accent",
                    )}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mb-1 grid grid-cols-7 gap-0.5">
                {WEEKDAYS.map((w) => (
                  <div
                    key={w}
                    className="grid h-7 place-items-center font-mono text-[10px] tracking-[0.06em] text-ink-faint"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((d, i) => {
                  const outside = d.getMonth() !== month;
                  const isSel = selectedDate && sameDay(d, selectedDate);
                  const isToday = sameDay(d, today);
                  const dis = isDisabled(d);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={dis}
                      onClick={() => pick(d)}
                      className={cn(
                        "grid h-8 place-items-center rounded-lg text-[13px] transition-colors",
                        dis && "cursor-not-allowed text-ink-faint opacity-40",
                        !dis && outside && "text-ink-faint",
                        !dis && !outside && "text-ink hover:bg-surface-soft",
                        isToday && !isSel && "font-semibold text-accent",
                        isSel && "bg-accent font-semibold text-white hover:bg-accent",
                      )}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
            <button
              type="button"
              onClick={() => {
                emit("");
                setOpen(false);
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
            >
              Borrar
            </button>
            <button
              type="button"
              onClick={() => pick(new Date())}
              className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-glow"
            >
              Hoy
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
