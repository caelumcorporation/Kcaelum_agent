"use client";

// Builder IA (generador con Claude Sonnet 4.6) — Lote E.
//
// Reutiliza el agente plan-generator (vía el server action generateIaDraft que
// le pasa el shell). El nutri escribe un prompt opcional + constraints; al
// generar, se previsualiza el plan y, si lo acepta, se guarda con el submit
// normal del shell (plan_blob). Sin API key, el agente cae a un stub local.

import { useState, useTransition } from "react";
import { Sparkles, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { PlanDraft } from "@plataforma-nutri/types";
import type { PlanTargetsV2 } from "./types";

export type GenerateArgs = {
  prompt: string;
  constraints: string[];
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};
export type GenerateResult =
  | { ok: true; draft: PlanDraft; source: string }
  | { ok: false; error: string };

const CONSTRAINTS = [
  "Sin lácteos",
  "Sin gluten",
  "Vegetariano",
  "Vegano",
  "Cetogénica",
  "Low FODMAP",
  "Alto en hierro",
  "Económico",
];

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Media tarde",
  dinner: "Cena",
  evening_snack: "Noche",
};

export function BuilderIA({
  generate,
  targets,
}: {
  generate: (args: GenerateArgs) => Promise<GenerateResult>;
  targets: PlanTargetsV2;
}) {
  const [prompt, setPrompt] = useState("");
  const [constraints, setConstraints] = useState<string[]>([]);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggleConstraint(c: string) {
    setConstraints((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
    );
  }

  function handleGenerate() {
    setError(null);
    startTransition(async () => {
      const res = await generate({
        prompt,
        constraints,
        kcal: targets.kcal,
        protein_g: targets.protein_g,
        carbs_g: targets.carbs_g,
        fat_g: targets.fat_g,
      });
      if (res.ok) {
        setDraft(res.draft);
        setSource(res.source);
      } else {
        setError(res.error);
        setDraft(null);
      }
    });
  }

  const planBlob = draft
    ? {
        total_calories: Math.round(draft.total_calories),
        target_protein_g: Math.round(draft.target_protein_g),
        target_carbs_g: Math.round(draft.target_carbs_g),
        target_fat_g: Math.round(draft.target_fat_g),
        meals: draft.meals.map((m) => ({
          meal_type: m.meal_type,
          name: m.name,
          description: m.description,
          calories: Math.round(m.calories),
          protein_g: Math.round(m.protein_g),
          carbs_g: Math.round(m.carbs_g),
          fat_g: Math.round(m.fat_g),
          items: m.items.map((it) => ({
            food_id: it.food_id,
            custom_name: it.custom_name,
            quantity_g: it.quantity_g,
            household_measure: it.household_measure,
          })),
        })),
      }
    : null;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Generador IA · Claude Sonnet 4.6
            </h3>
            <p className="text-xs text-ink-muted">
              Armo el plan desde la anamnesis del paciente + tus instrucciones.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <label className="text-xs font-medium text-ink-muted">
            Instrucciones (opcional)
          </label>
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="ej. el paciente viaja mucho, prioriza comidas fáciles de preparar fuera de casa"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CONSTRAINTS.map((c) => {
            const active = constraints.includes(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggleConstraint(c)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  active
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-surface text-ink-muted hover:border-accent/40",
                )}
                aria-pressed={active}
              >
                {active ? "✓ " : "+ "}
                {c}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Button type="button" onClick={handleGenerate} disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {pending ? "Generando…" : draft ? "Regenerar" : "Generar plan"}
          </Button>
          {source && !pending && (
            <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
              fuente: {source === "anthropic" ? "Claude" : "stub local"}
            </span>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      {/* Skeleton */}
      {pending && !draft && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-lg border border-border bg-surface-soft"
            />
          ))}
        </div>
      )}

      {/* Preview del draft */}
      {draft && (
        <div className="space-y-3">
          <div className="rounded-lg border border-accent/30 bg-accent-glow px-4 py-3">
            <h3 className="text-sm font-semibold text-ink">{draft.title}</h3>
            {draft.description && (
              <p className="mt-0.5 text-xs text-ink-muted">
                {draft.description}
              </p>
            )}
            <p className="mt-1 font-mono text-[11px] text-ink-faint">
              {Math.round(draft.total_calories)} kcal · P{" "}
              {Math.round(draft.target_protein_g)} · C{" "}
              {Math.round(draft.target_carbs_g)} · G{" "}
              {Math.round(draft.target_fat_g)}
            </p>
          </div>

          {draft.meals.map((m, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-border bg-surface p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink">
                  {MEAL_LABEL[m.meal_type] ?? m.name}
                </span>
                <span className="font-mono text-[10px] text-ink-faint">
                  {Math.round(m.calories)} kcal
                </span>
              </div>
              <ul className="mt-1.5 space-y-0.5">
                {m.items.map((it, j) => (
                  <li key={j} className="text-xs text-ink-muted">
                    {it.quantity_g ? `${it.quantity_g} g · ` : ""}
                    {it.custom_name ?? "Alimento del catálogo"}
                    {it.household_measure ? ` (${it.household_measure})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs text-ink-faint">
            Revisa el plan y pulsa «Guardar plan» arriba para persistirlo. Podrás
            ajustar las comidas en el editor del plan.
          </p>
        </div>
      )}

      {planBlob && (
        <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
      )}
    </div>
  );
}
