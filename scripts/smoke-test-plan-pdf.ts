/**
 * Smoke test manual: Plan Generator IA + PDF.
 *
 * Uso (NO corre en build):
 *   ANTHROPIC_API_KEY=... npx tsx scripts/smoke-test-plan-pdf.ts
 *
 * 1. Llama generatePlan con un contexto de paciente mock y verifica que
 *    devuelve una estructura válida. Si ANTHROPIC_API_KEY está seteada,
 *    espera source="anthropic"; si no, cae al stub local (source="stub").
 * 2. Renderiza el PDF del plan con @react-pdf/renderer a tmp/test-plan.pdf.
 *
 * Si algo falla, documenta el síntoma en docs/known-issues.md.
 */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import * as React from "react";

// plan-pdf.tsx vive bajo el tsconfig jsx:"preserve" de apps/web; al correr este
// script con tsx, esbuild usa el transform clásico (React.createElement) y
// necesita un React global. Lo inyectamos (solo afecta a este script manual).
(globalThis as unknown as { React: typeof React }).React = React;

import { planGenerator } from "@plataforma-nutri/agents";
import type {
  FoodContext,
  PatientContext,
  PlanRequest,
} from "@plataforma-nutri/types";

const patient: PatientContext = {
  id: "smoke-test-patient",
  full_name: "Paciente de Prueba",
  birth_date: "1992-05-10",
  gender: "female",
  initial_weight_kg: 68,
  height_cm: 165,
  target_weight_kg: 62,
  goal: "lose_weight",
  allergies: "ninguna",
  medical_conditions: null,
  medications: null,
  food_preferences: "pollo, quinua, palta",
  food_dislikes: "hígado",
  notes: "Entrena 3x por semana.",
};

const foods: FoodContext[] = [
  { id: "f1", name: "Pechuga de pollo", category: "proteina", calories_per_100g: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, is_typical_peruvian: true },
  { id: "f2", name: "Quinua cocida", category: "cereal", calories_per_100g: 120, protein_g: 4.4, carbs_g: 21, fat_g: 1.9, is_typical_peruvian: true },
  { id: "f3", name: "Palta", category: "grasa", calories_per_100g: 160, protein_g: 2, carbs_g: 9, fat_g: 15, is_typical_peruvian: true },
  { id: "f4", name: "Huevo", category: "proteina", calories_per_100g: 155, protein_g: 13, carbs_g: 1.1, fat_g: 11, is_typical_peruvian: false },
  { id: "f5", name: "Camote", category: "tuberculo", calories_per_100g: 86, protein_g: 1.6, carbs_g: 20, fat_g: 0.1, is_typical_peruvian: true },
];

const request: PlanRequest = {
  total_calories: 1600,
  format: "flexible",
  additional_notes: "Smoke test",
};

async function main() {
  console.log("→ Llamando generatePlan…");
  const result = await planGenerator.generatePlan({ patient, foods, request });

  console.log(`  source: ${result.source}`);
  console.log(`  título: ${result.plan.title}`);
  console.log(`  kcal:   ${result.plan.total_calories}`);
  console.log(`  comidas: ${result.plan.meals.length}`);

  const ok =
    typeof result.plan.title === "string" &&
    result.plan.meals.length > 0 &&
    result.plan.total_calories > 0;
  if (!ok) {
    console.error("✗ Estructura de plan inválida.");
    process.exitCode = 1;
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn(
      "⚠ ANTHROPIC_API_KEY no seteada — se usó el stub local (source=stub).",
    );
  }

  // ── PDF ──────────────────────────────────────────────────────────────
  console.log("→ Renderizando PDF…");
  try {
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const { PlanPdfDocument } = await import(
      "../apps/web/components/plan-pdf"
    );
    const meals = result.plan.meals.map((m) => ({
      meal_type: m.meal_type,
      name: m.name,
      description: m.description,
      calories: m.calories,
      protein_g: m.protein_g,
      carbs_g: m.carbs_g,
      fat_g: m.fat_g,
      items: m.items.map((it) => ({
        custom_name: it.custom_name,
        food_name: it.custom_name,
        quantity_g: it.quantity_g,
        household_measure: it.household_measure,
      })),
    }));
    const doc = PlanPdfDocument({
      professionalName: "Nutricionista de Prueba",
      patientName: patient.full_name,
      planTitle: result.plan.title,
      meals,
      indications: [],
      clinicalNotes: null,
      theme: "clinical_light",
      accentColor: "#1F4E3D",
      tagline: "KCAELUM NUTRITION",
    } as Parameters<typeof PlanPdfDocument>[0]);
    const buffer = await renderToBuffer(doc);
    const outDir = path.join(process.cwd(), "tmp");
    await mkdir(outDir, { recursive: true });
    const outFile = path.join(outDir, "test-plan.pdf");
    await writeFile(outFile, buffer);
    console.log(`✓ PDF generado: ${outFile} (${buffer.length} bytes)`);
  } catch (err) {
    console.error("✗ Falló el render del PDF:", err);
    console.error("  Documenta esto en docs/known-issues.md.");
    process.exitCode = 1;
  }
}

void main();
