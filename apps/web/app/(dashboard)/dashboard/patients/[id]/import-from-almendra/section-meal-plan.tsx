"use client";

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import {
  parse,
  type ParsedMealPlan,
  type MealType,
} from "@/lib/import/almendra/meal-plan";

import { importMealPlanFromAlmendra } from "./actions";
import {
  ParseDetail,
  InlineError,
  type SectionStatus,
} from "./wizard-shared";

const PLACEHOLDER = `Desayuno (7:00 am)
- 2 tostadas de pan integral
- 1 huevo revuelto
- 1 taza de café con leche

Almuerzo (1:00 pm)
- 150g pechuga de pollo a la plancha
- 1 taza de arroz integral
- Ensalada mixta`;

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Media tarde",
  dinner: "Cena",
  evening_snack: "Antes de dormir",
};

export function SectionMealPlan({
  patientId,
  onStatus,
}: {
  patientId: string;
  onStatus: (status: SectionStatus) => void;
}) {
  const { toast } = useToast();
  const [rawText, setRawText] = React.useState("");
  const [parsed, setParsed] = React.useState<ParsedMealPlan | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [ignored, setIgnored] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [createdPlanId, setCreatedPlanId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handlePreview() {
    setError(null);
    const result = parse(rawText);
    if (!result.ok) {
      setError(result.error);
      setParsed(null);
      return;
    }
    setParsed(result.parsed);
    setWarnings(result.warnings);
    setIgnored(result.ignoredLines);
    onStatus("pasted");
  }

  function handleConfirm() {
    if (!parsed) return;
    setError(null);
    startTransition(async () => {
      const res = await importMealPlanFromAlmendra(patientId, rawText);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCreatedPlanId(res.planId);
      toast({ variant: "success", title: "✓ Plan creado", description: res.message });
      onStatus("confirmed");
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Abre el plan vigente en Almendra, copia la grilla de comidas y pégala
        aquí. Se creará un plan nuevo con las comidas como texto descriptivo
        (luego puedes reemplazar los ítems por alimentos del catálogo).
      </p>

      {createdPlanId ? (
        <div className="rounded-lg border border-accent/30 bg-accent-glow p-4">
          <p className="text-sm font-medium text-ink">
            Plan creado correctamente.
          </p>
          <Link
            href={`/dashboard/patients/${patientId}/plans/${createdPlanId}`}
            className="mt-2 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            Ver plan →
          </Link>
        </div>
      ) : (
        <>
          <Textarea
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (parsed) {
                setParsed(null);
                onStatus("pending");
              }
            }}
            rows={10}
            spellCheck={false}
            placeholder={PLACEHOLDER}
            className="font-mono text-xs"
            aria-label="Plan alimenticio copiado de Almendra"
          />

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={handlePreview}
              disabled={rawText.trim() === ""}
            >
              Previsualizar
            </Button>
          </div>

          <InlineError message={error} />

          {parsed && (
            <div className="space-y-4">
              <p className="text-sm text-ink">
                Detectamos <strong>{parsed.meals.length} comida(s)</strong>.
              </p>

              <div className="space-y-3">
                {parsed.meals.map((meal, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border bg-surface-soft p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-display-sans text-sm font-semibold text-ink">
                        {meal.name}
                      </span>
                      <Badge variant="muted" size="sm">
                        {MEAL_LABELS[meal.meal_type]}
                      </Badge>
                      {meal.time && (
                        <span className="text-xs text-ink-muted">
                          {meal.time}
                        </span>
                      )}
                    </div>
                    <ul className="mt-2 space-y-0.5 text-xs text-ink-muted">
                      {meal.items.map((it, j) => (
                        <li key={j}>• {it.raw}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <ParseDetail
                data={parsed}
                warnings={warnings}
                ignoredLines={ignored}
              />

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleConfirm}
                  disabled={isPending || parsed.meals.length === 0}
                >
                  {isPending ? "Creando plan…" : "Confirmar y crear plan"}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
