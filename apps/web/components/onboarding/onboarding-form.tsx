"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

import { saveOnboarding } from "@/app/p/[slug]/onboarding/[accessToken]/actions";
import { useCountUp } from "@/lib/motion/use-count-up";
import { useUnsavedChanges } from "@/lib/hooks/use-unsaved-changes";
import { isValidEmail } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { PhoneInput } from "@/components/ui/phone-input";
import { Select } from "@/components/ui/select";
import {
  optionLabel,
  type OnboardingField,
  type OnboardingSection,
  type ResponsesMap,
  type ResponseValue,
} from "./types";

type Brand = {
  brandName: string;
  fullName: string | null;
  logoUrl: string | null;
};

type Props = {
  accessToken: string;
  sections: OnboardingSection[];
  initialResponses: ResponsesMap;
  initialStepsCompleted: number;
  brand: Brand;
  completed: boolean;
  acceptConsent?: () => Promise<{ ok: boolean; message?: string }>;
};

const DEBOUNCE_MS = 800;

// El esquema de campos del cuestionario es dinámico (jsonb) y no distingue
// "phone"/"email" como tipos propios: todo lo libre llega como `text`. Para
// aplicar PhoneInput y validación inline, inferimos el subtipo por la `key`
// (o el `label` como respaldo) sin tocar el esquema sembrado.
function fieldHaystack(field: OnboardingField): string {
  return `${field.key} ${field.label}`.toLowerCase();
}

function isPhoneField(field: OnboardingField): boolean {
  if (field.type !== "text") return false;
  const h = fieldHaystack(field);
  return (
    /\b(phone|whatsapp|wsp|celular|movil|móvil)\b/.test(h) ||
    /tel[eé]fono/.test(h) ||
    h.includes("whatsapp")
  );
}

function isEmailField(field: OnboardingField): boolean {
  if (field.type !== "text") return false;
  const h = fieldHaystack(field);
  return h.includes("email") || h.includes("e-mail") || h.includes("correo");
}

export function OnboardingForm({
  accessToken,
  sections,
  initialResponses,
  initialStepsCompleted,
  brand,
  completed: initialCompleted,
  acceptConsent,
}: Props) {
  const total = sections.length;

  // Consentimiento informado (etapa 30): se exige antes de empezar. Si el
  // paciente ya avanzó (returning), asumimos que ya consintió.
  const [consented, setConsented] = useState<boolean>(
    !acceptConsent || initialStepsCompleted > 0 || initialCompleted,
  );

  const [responses, setResponses] = useState<ResponsesMap>(initialResponses);
  const [current, setCurrent] = useState<number>(() => {
    // Arranca en el primer paso no completado (o el primero).
    const start = Math.min(initialStepsCompleted, Math.max(total - 1, 0));
    return start;
  });
  const [maxStepsReached, setMaxStepsReached] = useState<number>(
    initialStepsCompleted,
  );
  const [completed, setCompleted] = useState<boolean>(initialCompleted);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  // Hay cambios sin persistir mientras el debounce/guardado no haya terminado.
  // Advierte al paciente antes de cerrar la pestaña para no perder lo escrito.
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty && !completed);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef<{ responses: ResponsesMap; steps: number }>({
    responses: initialResponses,
    steps: initialStepsCompleted,
  });

  const flush = useCallback(async () => {
    setSaveState("saving");
    const { responses: r, steps } = latestRef.current;
    const res = await saveOnboarding(accessToken, r, steps);
    setSaveState(res.ok ? "saved" : "idle");
    if (res.ok) setDirty(false);
  }, [accessToken]);

  const scheduleSave = useCallback(
    (nextResponses: ResponsesMap, steps: number) => {
      latestRef.current = { responses: nextResponses, steps };
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        void flush();
      }, DEBOUNCE_MS);
    },
    [flush],
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const setValue = useCallback(
    (key: string, value: ResponseValue) => {
      setResponses((prev) => {
        const next = { ...prev, [key]: value };
        scheduleSave(next, maxStepsReached);
        setSaveState("saving");
        setDirty(true);
        return next;
      });
    },
    [scheduleSave, maxStepsReached],
  );

  // Sin secciones válidas: cuestionario no disponible.
  if (total === 0) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <p className="kc-eyebrow mb-3">Cuestionario</p>
        <h1 className="font-display text-4xl font-extrabold text-ink">
          No disponible
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          Este cuestionario aún no tiene preguntas configuradas. Contacta a tu
          nutricionista.
        </p>
      </div>
    );
  }

  if (!consented && acceptConsent) {
    return (
      <ConsentGate
        brand={brand}
        onAccept={async () => {
          await acceptConsent();
          setConsented(true);
        }}
      />
    );
  }

  const section = sections[current];

  async function goNext() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const isLast = current >= total - 1;
    const newSteps = Math.max(maxStepsReached, current + 1);
    setMaxStepsReached(newSteps);
    setSaveState("saving");
    const res = await saveOnboarding(accessToken, responses, newSteps);
    setSaveState(res.ok ? "saved" : "idle");
    if (res.ok) setDirty(false);
    if (isLast) {
      setCompleted(true);
    } else {
      setCurrent((c) => c + 1);
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    }
  }

  function goBack() {
    if (current === 0) return;
    setCurrent((c) => c - 1);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  function goTo(index: number) {
    // Solo permitir saltar a pasos ya alcanzados (o el actual/siguiente).
    if (index <= maxStepsReached) {
      setCurrent(index);
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    }
  }

  if (completed) {
    return <ThankYou brand={brand} steps={total} />;
  }

  const progressPct = total > 0 ? Math.round((current / total) * 100) : 0;
  const isLast = current >= total - 1;

  return (
    <div className="min-h-screen bg-cream">
      {/* ── Topbar (desktop) ───────────────────────────────────────── */}
      <header className="hidden border-b border-border bg-surface md:grid md:grid-cols-[auto_1fr_auto] md:items-center md:gap-6 md:px-12 md:py-4">
        <BrandMark brand={brand} />
        <p className="text-center font-mono text-xs tracking-wide text-ink-muted">
          Cuestionario para tu consulta
          {brand.fullName ? (
            <span className="ml-1 font-sans font-semibold text-ink">
              con {brand.fullName}
            </span>
          ) : null}
        </p>
        <SaveIndicator state={saveState} />
      </header>

      {/* ── Header sticky (mobile) ─────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface px-5 py-3 md:hidden">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-black tracking-[0.08em] text-ink">
            {brand.brandName}
          </span>
          <SaveIndicator state={saveState} compact />
        </div>
        <p className="mt-2 font-mono text-[10px] text-ink-faint">
          Paso {current + 1} de {total} · {section?.title}
        </p>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border">
          <div
            className="h-full bg-accent-bright transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* ── Layout responsivo ──────────────────────────────────────── */}
      <div className="md:grid md:grid-cols-[260px_1fr_320px] md:items-start">
        {/* Sidebar índice (solo desktop) */}
        <aside className="hidden border-r border-border px-6 py-8 md:block">
          <p className="kc-eyebrow mb-4">
            {total} pasos
            {totalMinutes(sections) ? ` · ~${totalMinutes(sections)} min` : ""}
          </p>
          <nav className="space-y-0.5">
            {sections.map((s, i) => {
              const done = i < maxStepsReached;
              const active = i === current;
              const reachable = i <= maxStepsReached;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(i)}
                  disabled={!reachable}
                  className={cn(
                    "grid w-full grid-cols-[28px_1fr] items-center gap-3 rounded-[10px] px-3.5 py-3 text-left transition-colors",
                    active && "bg-accent-glow",
                    reachable && !active && "hover:bg-surface-soft",
                    !reachable && "cursor-not-allowed opacity-60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full border font-mono text-[11px] font-semibold",
                      done
                        ? "border-accent-bright bg-accent-bright text-cream"
                        : active
                          ? "border-2 border-accent-bright bg-surface text-accent-bright"
                          : "border-[color:var(--border-strong)] bg-surface text-ink-faint",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className="flex flex-col">
                    <span
                      className={cn(
                        "font-sans text-[13px] font-medium",
                        active
                          ? "text-ink"
                          : done
                            ? "text-ink-faint"
                            : "text-ink-muted",
                      )}
                    >
                      {s.title}
                    </span>
                    {s.estimated_minutes ? (
                      <span className="mt-0.5 font-mono text-[10px] text-ink-faint">
                        {s.estimated_minutes} min
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Contenido central */}
        <main
          key={current}
          className="mx-auto w-full max-w-[800px] px-5 pb-32 pt-7 md:px-14 md:pb-20 md:pt-12"
        >
          <p
            className="kc-enter-item kc-eyebrow mb-3 !text-accent-bright"
            style={{ "--kc-i": 0 } as React.CSSProperties}
          >
            Paso {current + 1} de {total}
          </p>
          <h1
            className="kc-enter-item font-display text-3xl font-extrabold leading-none tracking-tight text-ink md:text-[44px]"
            style={{ "--kc-i": 1 } as React.CSSProperties}
          >
            {section?.title}
          </h1>
          <p
            className="kc-enter-item mb-8 mt-3 max-w-[580px] text-sm text-ink-muted md:text-[15px] md:leading-relaxed"
            style={{ "--kc-i": 2 } as React.CSSProperties}
          >
            Tómate tu tiempo. Guardamos tu progreso automáticamente, puedes
            cerrar y volver cuando quieras.
          </p>

          {section ? (
            <div
              className="kc-enter-item border-t border-border pt-7"
              style={{ "--kc-i": 3 } as React.CSSProperties}
            >
              <h3 className="mb-5 border-b border-border pb-2.5 font-display text-[22px] font-extrabold tracking-tight text-ink">
                {section.title}
              </h3>
              <div className="space-y-6">
                {section.fields.map((field) => (
                  <FieldRenderer
                    key={field.key}
                    field={field}
                    value={responses[field.key] ?? null}
                    onChange={(v) => setValue(field.key, v)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {/* Footer desktop */}
          <div className="mt-12 hidden items-center justify-between border-t border-border pt-6 md:flex">
            <span className="font-mono text-[11px] text-ink-faint">
              Paso {current + 1} de {total}
            </span>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={goBack}
                disabled={current === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2.5 font-sans text-[13px] font-medium text-ink transition-colors hover:border-foreground disabled:opacity-40"
              >
                <ArrowLeft className="size-4" /> Atrás
              </button>
              <button
                type="button"
                onClick={() => void goNext()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-bright px-5 py-2.5 font-sans text-[13px] font-semibold text-cream transition-opacity hover:opacity-90"
              >
                {isLast ? "Finalizar" : "Continuar"}
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </main>

        {/* Sidebar contexto (solo desktop) */}
        <aside className="hidden border-l border-border bg-surface-soft px-7 py-8 md:block">
          <div className="mb-7">
            <p className="kc-eyebrow mb-2.5">Tu nutricionista</p>
            <div className="kc-card-lift rounded-[10px] border border-border bg-surface p-4">
              <p className="font-display text-lg font-extrabold tracking-tight text-ink">
                {brand.fullName ?? brand.brandName}
              </p>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-ink-muted">
                Tus respuestas llegan directo a su ficha clínica.
              </p>
            </div>
          </div>

          <div className="mb-7">
            <p className="kc-eyebrow mb-2.5">Consejo</p>
            <div className="kc-card-lift rounded-[10px] border border-accent-bright bg-accent-glow p-4">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-accent-bright">
                Tip
              </p>
              <p className="text-xs leading-relaxed text-ink">
                No te preocupes por ser exacto. Lo que importa es que sea
                representativo de tu día normal. Si tienes dudas, lo repasamos
                en consulta.
              </p>
            </div>
          </div>

          <div>
            <p className="kc-eyebrow mb-2.5">Privacidad</p>
            <div className="rounded-[10px] border border-border bg-surface p-4 font-mono text-[11px] leading-relaxed text-ink-muted">
              <strong className="font-sans text-ink">
                Solo tu nutricionista ve esto.
              </strong>
              <br />
              Guardamos tu progreso automáticamente. Puedes cerrar la ventana
              en cualquier momento.
            </div>
          </div>
        </aside>
      </div>

      {/* Footer fijo (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-border bg-surface px-5 py-3 md:hidden">
        <button
          type="button"
          onClick={goBack}
          disabled={current === 0}
          className="inline-flex items-center justify-center rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-3 font-sans text-[13px] font-medium text-ink-muted disabled:opacity-40"
          aria-label="Atrás"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => void goNext()}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent-bright px-4 py-3 font-sans text-sm font-semibold text-cream"
        >
          {isLast ? "Finalizar" : "Continuar"}
        </button>
      </div>
    </div>
  );
}

// ── Renderizado dinámico de un field según su type ──────────────────────
function FieldRenderer({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const labelEl = (
    <label className="mb-2 block font-sans text-xs font-medium text-ink">
      {field.label}
    </label>
  );

  // Subtipos inferidos sobre campos `text`: teléfono y correo reciben trato
  // especial (PhoneInput / validación inline) antes del switch genérico.
  if (isPhoneField(field)) {
    return <PhoneField field={field} value={value} onChange={onChange} />;
  }
  if (isEmailField(field)) {
    return <EmailField field={field} value={value} onChange={onChange} />;
  }

  switch (field.type) {
    case "textarea":
      return (
        <div>
          {labelEl}
          <textarea
            rows={3}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-3 font-sans text-sm text-ink transition-colors placeholder:text-ink-faint focus:border-accent focus:outline-none"
            placeholder="Escribe aquí…"
          />
        </div>
      );

    case "number":
      return (
        <div>
          {labelEl}
          <input
            type="number"
            inputMode="decimal"
            value={value == null ? "" : String(value)}
            min={field.min}
            max={field.max}
            onChange={(e) =>
              onChange(e.target.value === "" ? null : e.target.value)
            }
            className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-3 font-sans text-sm text-ink transition-colors focus:border-accent focus:outline-none"
            placeholder="0"
          />
        </div>
      );

    case "select":
      return (
        <div>
          {labelEl}
          <Select
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value || null)}
          >
            <option value="">Selecciona…</option>
            {(field.options ?? []).map((opt) => (
              <option key={opt} value={opt}>
                {optionLabel(opt)}
              </option>
            ))}
          </Select>
        </div>
      );

    case "chips":
      return (
        <ChipsField field={field} value={value} onChange={onChange} />
      );

    case "slider":
      return (
        <SliderField field={field} value={value} onChange={onChange} />
      );

    case "radio_cards":
    case "radio":
      return (
        <RadioCardsField field={field} value={value} onChange={onChange} />
      );

    case "text":
    default:
      return (
        <div>
          {labelEl}
          <input
            type="text"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-3 font-sans text-sm text-ink transition-colors placeholder:text-ink-faint focus:border-accent focus:outline-none"
            placeholder="Escribe aquí…"
          />
        </div>
      );
  }
}

// Campo de teléfono/WhatsApp del paciente: reusa el PhoneInput con bandera
// y prefijo internacional (Perú por defecto). Guarda el valor E.164 como
// string en el mapa de respuestas. Valida en tiempo real vía libphonenumber.
function PhoneField({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const current = typeof value === "string" ? value : "";
  // Inválido solo cuando el paciente ya escribió algo que no parsea.
  const [invalid, setInvalid] = useState(false);

  return (
    <div>
      <label className="mb-2 block font-sans text-xs font-medium text-ink">
        {field.label}
      </label>
      <PhoneInput
        name={`onb_${field.key}`}
        defaultValue={current}
        defaultCountry="pe"
        onChange={(next, valid) => {
          onChange(next ? next : null);
          setInvalid(next.length > 0 && !valid);
        }}
      />
      {invalid ? (
        <p className="mt-1 text-[11px] text-destructive">
          Número de teléfono no válido.
        </p>
      ) : null}
    </div>
  );
}

// Campo de correo: validación inline en tiempo real. Borde rojo + mensaje
// cuando el texto no parece un email; vacío se considera neutro (no error).
function EmailField({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const current = typeof value === "string" ? value : "";
  const invalid = current.trim().length > 0 && !isValidEmail(current);

  return (
    <div>
      <label className="mb-2 block font-sans text-xs font-medium text-ink">
        {field.label}
      </label>
      <input
        type="email"
        inputMode="email"
        autoComplete="email"
        value={current}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full rounded-lg border bg-surface px-3.5 py-3 font-sans text-sm text-ink transition-colors placeholder:text-ink-faint focus:outline-none",
          invalid
            ? "border-destructive focus:border-destructive"
            : "border-[color:var(--border-strong)] focus:border-accent",
        )}
        placeholder="tu@correo.com"
      />
      {invalid ? (
        <p className="mt-1 text-[11px] text-destructive">Correo no válido.</p>
      ) : null}
    </div>
  );
}

// chips: multi-selección si hay options; entrada libre (separada por comas) si no.
function ChipsField({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const selected: string[] = Array.isArray(value) ? value : [];

  if (field.options && field.options.length > 0) {
    function toggle(opt: string) {
      const next = selected.includes(opt)
        ? selected.filter((s) => s !== opt)
        : [...selected, opt];
      onChange(next);
    }
    return (
      <div>
        <label className="mb-2 block font-sans text-xs font-medium text-ink">
          {field.label}
        </label>
        <div className="flex flex-wrap gap-1.5">
          {field.options.map((opt) => {
            const on = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                className={cn(
                  "rounded-full border px-3.5 py-2 font-sans text-xs transition-colors",
                  on
                    ? "border-accent-bright bg-accent-bright font-medium text-cream"
                    : "border-[color:var(--border-strong)] bg-surface text-ink-muted hover:border-foreground",
                )}
              >
                {optionLabel(opt)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Sin options: entrada libre, una etiqueta por línea separada por coma.
  const text = selected.join(", ");
  return (
    <div>
      <label className="mb-2 block font-sans text-xs font-medium text-ink">
        {field.label}
      </label>
      <input
        type="text"
        value={text}
        onChange={(e) => {
          const parts = e.target.value
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          onChange(parts);
        }}
        className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-3 font-sans text-sm text-ink transition-colors placeholder:text-ink-faint focus:border-accent focus:outline-none"
        placeholder="Separa con comas: opción 1, opción 2…"
      />
    </div>
  );
}

function SliderField({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const min = field.min ?? 0;
  const max = field.max ?? 10;
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value !== ""
        ? Number(value)
        : Math.round((min + max) / 2);
  const safe = Number.isFinite(numeric) ? numeric : min;

  return (
    <div>
      <label className="mb-2 block font-sans text-xs font-medium text-ink">
        {field.label}
      </label>
      <div className="grid grid-cols-[1fr_auto] items-center gap-4 rounded-[10px] border border-[color:var(--border-strong)] bg-surface px-4 py-3.5">
        <input
          type="range"
          min={min}
          max={max}
          value={safe}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color:var(--border-strong)] accent-[var(--accent)]"
        />
        <span className="min-w-[52px] text-right font-display text-2xl font-extrabold text-accent-bright">
          {safe}
        </span>
      </div>
    </div>
  );
}

function RadioCardsField({
  field,
  value,
  onChange,
}: {
  field: OnboardingField;
  value: ResponseValue;
  onChange: (v: ResponseValue) => void;
}) {
  const selected = typeof value === "string" ? value : "";
  return (
    <div>
      <label className="mb-2 block font-sans text-xs font-medium text-ink">
        {field.label}
      </label>
      <div className="grid gap-1.5">
        {(field.options ?? []).map((opt) => {
          const on = selected === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={cn(
                "grid grid-cols-[20px_1fr] items-center gap-3.5 rounded-[10px] border px-4 py-3.5 text-left transition-colors",
                on
                  ? "border-accent-bright bg-accent-glow"
                  : "border-[color:var(--border-strong)] bg-surface hover:border-foreground",
              )}
            >
              <span
                className={cn(
                  "relative size-[18px] rounded-full border-[1.5px]",
                  on
                    ? "border-accent-bright"
                    : "border-[color:var(--border-strong)]",
                )}
              >
                {on ? (
                  <span className="absolute inset-[3px] rounded-full bg-accent-bright" />
                ) : null}
              </span>
              <span className="font-sans text-[13px] font-medium text-ink">
                {optionLabel(opt)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BrandMark({ brand }: { brand: Brand }) {
  if (brand.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={brand.logoUrl}
        alt={brand.brandName}
        className="h-7 w-auto object-contain"
      />
    );
  }
  return (
    <span className="font-display text-lg font-black tracking-[0.05em] text-ink">
      {brand.brandName}
    </span>
  );
}

function SaveIndicator({
  state,
  compact,
}: {
  state: "idle" | "saving" | "saved";
  compact?: boolean;
}) {
  const label =
    state === "saving"
      ? "Guardando…"
      : state === "saved"
        ? "Guardado"
        : "Guardado automático";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent-bright">
      <span
        className={cn(
          "size-1.5 rounded-full bg-accent-bright",
          state === "saving" && "animate-pulse",
        )}
      />
      {compact ? null : label}
    </span>
  );
}

// Pantalla de cierre = el "momento que brilla" del portal. Único lugar donde
// se permite la celebración con emoji (rachas/logros, handoff §06): count-up
// de los pasos completados + trazo de cierre con kc-draw, todo escalonado.
function ThankYou({ brand, steps }: { brand: Brand; steps: number }) {
  const stepsAnim = useCountUp(steps);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
      <div
        className="kc-enter-item mb-6 grid size-16 place-items-center rounded-full bg-accent-bright"
        style={{ "--kc-i": 0 } as React.CSSProperties}
      >
        <Check className="size-8 text-cream" />
      </div>
      <p
        className="kc-enter-item kc-eyebrow mb-3 !text-accent-bright"
        style={{ "--kc-i": 1 } as React.CSSProperties}
      >
        Completado
      </p>
      <h1
        className="kc-enter-item font-display text-4xl font-extrabold tracking-tight text-ink md:text-5xl"
        style={{ "--kc-i": 2 } as React.CSSProperties}
      >
        ¡Gracias! 🎉
      </h1>

      {steps > 0 ? (
        <div
          className="kc-enter-item mt-6 flex items-baseline gap-2"
          style={{ "--kc-i": 3 } as React.CSSProperties}
        >
          <span className="font-display text-[64px] font-extrabold leading-[0.85] text-accent-bright">
            {stepsAnim}
          </span>
          <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink-faint">
            {steps === 1 ? "paso completado" : "pasos completados"}
          </span>
        </div>
      ) : null}

      {/* Trazo de cierre — se dibuja una vez al montar (kc-draw). */}
      <svg
        viewBox="0 0 200 24"
        preserveAspectRatio="none"
        className="kc-enter-item mt-5 h-6 w-48"
        style={{ "--kc-i": 4 } as React.CSSProperties}
        aria-hidden="true"
      >
        <path
          className="kc-draw"
          d="M4,18 L46,14 L92,16 L140,8 L196,5"
          fill="none"
          stroke="var(--accent-bright)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <p
        className="kc-enter-item mt-5 max-w-md text-sm text-ink-muted md:text-base"
        style={{ "--kc-i": 5 } as React.CSSProperties}
      >
        Recibimos todas tus respuestas. {brand.fullName ?? brand.brandName} las
        revisará antes de tu consulta. Ya puedes cerrar esta ventana.
      </p>
    </div>
  );
}

function totalMinutes(sections: OnboardingSection[]): number {
  return sections.reduce((acc, s) => acc + (s.estimated_minutes ?? 0), 0);
}

function ConsentGate({
  brand,
  onAccept,
}: {
  brand: Brand;
  onAccept: () => Promise<void>;
}) {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-6 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-7">
        <p className="kc-eyebrow mb-2">Antes de empezar</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
          Consentimiento informado
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Al continuar, autorizas a{" "}
          <span className="font-medium text-ink">
            {brand.fullName ?? brand.brandName}
          </span>{" "}
          a recopilar y tratar los datos que ingreses en este cuestionario con
          el fin de elaborar tu plan nutricional y darte seguimiento. Tus datos
          se almacenan de forma segura y solo tu nutricionista accede a ellos.
          Puedes solicitar acceso, rectificación o eliminación en cualquier
          momento a través de tu nutricionista.
        </p>

        <label className="mt-5 flex items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--accent)]"
          />
          <span>
            He leído y acepto el tratamiento de mis datos para fines
            nutricionales.
          </span>
        </label>

        <button
          type="button"
          disabled={!checked || saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onAccept();
            } finally {
              setSaving(false);
            }
          }}
          className="mt-6 w-full rounded-lg bg-accent-bright px-4 py-3 font-sans text-sm font-semibold text-cream transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {saving ? "Guardando…" : "Aceptar y continuar"}
        </button>
      </div>
    </div>
  );
}
