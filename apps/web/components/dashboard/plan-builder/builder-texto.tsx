"use client";

// Builder Texto libre (editor estructurado por comidas) — Lote E.
//
// Una sección por comida con un textarea de prosa libre. Atajos de quick-fill:
// insertar una plantilla peruana de ejemplo y volcar las comidas típicas del
// paciente. Sin cálculo de macros (el validador clínico de la sidebar se
// desactiva en este modo). Serializa cada sección a una comida en plan_blob.

import { useState } from "react";
import { FileText, User } from "lucide-react";

import { Textarea } from "@/components/ui/textarea";
import type { PlanTargetsV2 } from "./types";

const SECTIONS = [
  { meal_type: "breakfast", label: "Desayuno", time: "07:30" },
  { meal_type: "morning_snack", label: "Media mañana", time: "10:30" },
  { meal_type: "lunch", label: "Almuerzo", time: "13:30" },
  { meal_type: "afternoon_snack", label: "Media tarde", time: "17:00" },
  { meal_type: "dinner", label: "Cena", time: "20:00" },
] as const;

const PE_TEMPLATE: Record<string, string> = {
  breakfast:
    "Avena cocida con leche, 1 plátano y un puñado de nueces. Café o emoliente.",
  morning_snack: "1 fruta de estación (manzana, mandarina) + 30 g de maní.",
  lunch:
    "Arroz integral, lentejas o pollo a la plancha, ensalada criolla y palta. Refresco de cebada sin azúcar.",
  afternoon_snack: "Yogur natural con un poco de granola y papaya.",
  dinner:
    "Sopa de verduras o crema de zapallo + pescado al vapor con camote. Infusión de manzanilla.",
};

export function BuilderTexto({
  typicalMealsText,
}: {
  // targets se acepta para mantener la firma homogénea con los otros builders
  // (el shell lo pasa), aunque el modo texto no calcula macros.
  targets?: PlanTargetsV2;
  typicalMealsText: string | null;
}) {
  const [sections, setSections] = useState<Record<string, string>>({});

  function update(meal: string, value: string) {
    setSections((prev) => ({ ...prev, [meal]: value }));
  }

  function fillPeruvianTemplate() {
    setSections((prev) => {
      const next = { ...prev };
      SECTIONS.forEach((s) => {
        if (!next[s.meal_type] || next[s.meal_type]!.trim() === "") {
          next[s.meal_type] = PE_TEMPLATE[s.meal_type] ?? "";
        }
      });
      return next;
    });
  }

  function insertTypicalMeals() {
    if (!typicalMealsText) return;
    setSections((prev) => {
      const cur = prev.breakfast ?? "";
      const sep = cur.trim() === "" ? "" : "\n\n";
      return {
        ...prev,
        breakfast: `${cur}${sep}Comidas típicas del paciente:\n${typicalMealsText}`,
      };
    });
  }

  const planBlob = {
    total_calories: 0,
    target_protein_g: 0,
    target_carbs_g: 0,
    target_fat_g: 0,
    meals: SECTIONS.filter(
      (s) => (sections[s.meal_type] ?? "").trim() !== "",
    ).map((s) => ({
      meal_type: s.meal_type,
      name: s.label,
      description: sections[s.meal_type] ?? "",
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      items: [] as unknown[],
    })),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={fillPeruvianTemplate}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/40"
        >
          <FileText className="size-3.5 text-accent" aria-hidden="true" />
          Insertar plantilla peruana
        </button>
        <button
          type="button"
          onClick={insertTypicalMeals}
          disabled={!typicalMealsText}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/40 disabled:opacity-40"
        >
          <User className="size-3.5 text-accent" aria-hidden="true" />
          Insertar comida típica del paciente
        </button>
      </div>

      <div className="space-y-3">
        {SECTIONS.map((s) => (
          <div
            key={s.meal_type}
            className="rounded-lg border border-border bg-surface"
          >
            <div className="flex items-center gap-2 border-b border-border bg-surface-soft px-4 py-2">
              <span className="text-sm font-medium text-ink">{s.label}</span>
              <span className="font-mono text-[10px] text-ink-faint">
                {s.time}
              </span>
            </div>
            <div className="p-3">
              <Textarea
                value={sections[s.meal_type] ?? ""}
                onChange={(e) => update(s.meal_type, e.target.value)}
                rows={3}
                placeholder={`Escribe el ${s.label.toLowerCase()} en prosa libre…`}
                className="border-0 bg-transparent p-0 focus-visible:ring-0"
              />
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-ink-faint">
        Modo texto libre: el plan se guarda como prosa por comida, sin cálculo
        de macros.
      </p>

      <input type="hidden" name="plan_blob" value={JSON.stringify(planBlob)} />
    </div>
  );
}
