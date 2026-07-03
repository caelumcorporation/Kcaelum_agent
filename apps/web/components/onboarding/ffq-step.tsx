"use client";

import { useCallback, useRef, useState } from "react";
import { Check } from "lucide-react";

import {
  saveFfqResponses,
  type FfqAnswer,
} from "@/app/p/[slug]/onboarding/[accessToken]/actions";
import { cn } from "@/lib/utils";

export type FfqStepGroup = {
  id: string;
  name: string;
  items: string[];
};

type AnswerState = {
  frequency: string | null;
  servings: string;
};

const FREQUENCIES: { value: string; label: string }[] = [
  { value: "diario", label: "Diario" },
  { value: "semanal", label: "Semanal" },
  { value: "quincenal", label: "Quincenal" },
  { value: "mensual", label: "Mensual" },
  { value: "rara_vez", label: "Rara vez" },
  { value: "nunca", label: "Nunca" },
];

const DEBOUNCE_MS = 800;

// Paso opcional "Frecuencia de consumo" del cuestionario asincrónico del
// paciente. Para cada grupo del FFQ del nutri, el paciente elige con qué
// frecuencia lo consume y cuántas porciones por toma. Autoguardado vía RPC
// pública (el token actúa como credencial). Componente autocontenido: se
// puede insertar como un step más del OnboardingForm.
export function FfqStep({
  accessToken,
  groups,
  initial,
}: {
  accessToken: string;
  groups: FfqStepGroup[];
  initial?: Record<string, AnswerState>;
}) {
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(
    () => initial ?? {},
  );
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef<Record<string, AnswerState>>(answers);

  const flush = useCallback(async () => {
    setSaveState("saving");
    const payload: FfqAnswer[] = Object.entries(latestRef.current)
      .filter(([, v]) => v.frequency)
      .map(([groupId, v]) => ({
        group_id: groupId,
        frequency: v.frequency,
        servings_per_unit:
          v.servings.trim() === "" ? null : Number(v.servings),
      }));
    const res = await saveFfqResponses(accessToken, payload);
    setSaveState(res.ok ? "saved" : "idle");
  }, [accessToken]);

  const schedule = useCallback(
    (next: Record<string, AnswerState>) => {
      latestRef.current = next;
      setSaveState("saving");
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  const setFrequency = (groupId: string, frequency: string) => {
    setAnswers((prev) => {
      const cur = prev[groupId] ?? { frequency: null, servings: "" };
      const next = {
        ...prev,
        [groupId]: {
          ...cur,
          frequency: cur.frequency === frequency ? null : frequency,
        },
      };
      schedule(next);
      return next;
    });
  };

  const setServings = (groupId: string, servings: string) => {
    setAnswers((prev) => {
      const cur = prev[groupId] ?? { frequency: null, servings: "" };
      const next = { ...prev, [groupId]: { ...cur, servings } };
      schedule(next);
      return next;
    });
  };

  if (groups.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Tu nutricionista no configuró grupos de frecuencia de consumo. Puedes
        continuar.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-muted">
          ¿Con qué frecuencia consumes cada grupo de alimentos? Si quieres,
          indica cuántas porciones sueles comer por vez.
        </p>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent-bright">
          <span
            className={cn(
              "size-1.5 rounded-full bg-accent-bright",
              saveState === "saving" && "animate-pulse",
            )}
          />
          {saveState === "saving"
            ? "Guardando…"
            : saveState === "saved"
              ? "Guardado"
              : "Guardado automático"}
        </span>
      </div>

      <ul className="space-y-3">
        {groups.map((g) => {
          const a = answers[g.id] ?? { frequency: null, servings: "" };
          return (
            <li
              key={g.id}
              className="rounded-[10px] border border-[color:var(--border-strong)] bg-surface p-4"
            >
              <p className="font-sans text-sm font-semibold text-ink">
                {g.name}
              </p>
              {g.items.length > 0 ? (
                <p className="mt-0.5 text-xs text-ink-muted">
                  {g.items.join(", ")}
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {FREQUENCIES.map((f) => {
                  const on = a.frequency === f.value;
                  return (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setFrequency(g.id, f.value)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-sans text-xs transition-colors",
                        on
                          ? "border-accent-bright bg-accent-bright font-medium text-cream"
                          : "border-[color:var(--border-strong)] bg-surface text-ink-muted hover:border-foreground",
                      )}
                    >
                      {on ? <Check className="size-3" /> : null}
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {a.frequency && a.frequency !== "nunca" ? (
                <div className="mt-3 flex items-center gap-2">
                  <label className="font-sans text-xs text-ink-muted">
                    Porciones por vez
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.5"
                    value={a.servings}
                    onChange={(e) => setServings(g.id, e.target.value)}
                    className="w-24 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-1.5 font-sans text-sm text-ink focus:border-accent focus:outline-none"
                    placeholder="Ej. 1"
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
