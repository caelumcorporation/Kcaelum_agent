"use server";

// Lote 3.5 · Bloque 2 — Recálculo retroactivo al cambiar la fórmula del paciente.
// Cambiar `patients.body_fat_formula` no solo afecta las próximas mediciones:
// recalcula body_fat_percent + derivados 0079 de TODAS las mediciones existentes
// para que el histórico quede consistente con la fórmula activa. La masa magra,
// por ahora, solo afecta el display (los derivados 0079 ya se persisten con Boer
// al guardar), así que su acción solo persiste el campo.

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  computeAnthroDerived,
  sexFromGender,
} from "@/lib/anthropometry/calculations";
import {
  asPatientBodyFatFormula,
  type PatientBodyFatFormula,
} from "@/lib/anthropometry/body-fat";
import {
  bodyFatFromSkinfolds,
  SKINFOLD_SELECT,
} from "@/lib/anthropometry/body-fat-recalc";

export type FormulaChangeResult = { recalculated: number };

function ageFromBirthDate(birthDate: unknown): number | null {
  if (typeof birthDate !== "string" || birthDate.trim() === "") return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

function toNum(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Cambia patients.body_fat_formula y recalcula body_fat_percent + derivados 0079
// (fat_mass_kg, fat_free_mass_kg, lean_body_mass_kg, masas/aguas/índices) para
// todas las mediciones del paciente. Las mediciones sin los pliegues que pide la
// fórmula nueva se dejan tal cual (no rompe el batch). Devuelve cuántas se
// recalcularon.
export async function changePatientBodyFatFormula(
  patientId: string,
  newFormula: PatientBodyFatFormula,
): Promise<FormulaChangeResult> {
  const formula = asPatientBodyFatFormula(newFormula);

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // 1) Persistir la fórmula activa del paciente.
  await supabase
    .from("patients")
    .update({ body_fat_formula: formula })
    .eq("id", patientId);

  // 2) Contexto del paciente (sexo / edad / talla de respaldo).
  const { data: patient } = await supabase
    .from("patients")
    .select("gender, birth_date, height_cm")
    .eq("id", patientId)
    .maybeSingle();
  if (!patient) return { recalculated: 0 };

  const sex = patient.gender === "female" ? "female" : "male";
  const ageYears = ageFromBirthDate(patient.birth_date);
  const fichaHeightCm =
    patient.height_cm != null ? Number(patient.height_cm) : null;

  // 3) Todas las mediciones con sus pliegues + base para los derivados.
  const { data: rows } = await supabase
    .from("measurements")
    .select(`id, weight_kg, height_cm, waist_cm, hip_cm, ${SKINFOLD_SELECT}`)
    .eq("patient_id", patientId);

  let recalculated = 0;

  for (const raw of rows ?? []) {
    const row = raw as unknown as Record<string, unknown>;
    const bf = bodyFatFromSkinfolds(formula, sex, ageYears, row);
    // Sin los pliegues requeridos → se deja la fila como está (skipped).
    if (bf == null) continue;

    const bodyFatPct = Math.round(bf * 100) / 100;
    const heightCm = toNum(row.height_cm) ?? fichaHeightCm;
    const derived = computeAnthroDerived({
      sex: sexFromGender(patient.gender as string | null),
      ageYears,
      heightCm,
      weightKg: toNum(row.weight_kg),
      bodyFatPct,
      waistCm: toNum(row.waist_cm),
      hipCm: toNum(row.hip_cm),
    });

    await supabase
      .from("measurements")
      .update({
        body_fat_percent: bodyFatPct,
        body_water_total_kg: derived.body_water_total_kg,
        body_water_pct: derived.body_water_pct,
        fat_mass_kg: derived.fat_mass_kg,
        fat_free_mass_kg: derived.fat_free_mass_kg,
        lean_body_mass_kg: derived.lean_body_mass_kg,
        residual_mass_kg: derived.residual_mass_kg,
        residual_mass_pct: derived.residual_mass_pct,
        ica: derived.ica,
        icc: derived.icc,
        ideal_weight_kg: derived.ideal_weight_kg,
        corrected_weight_kg: derived.corrected_weight_kg,
        // Somatotipo (0080) se anula para que el read lo recalcule fresco.
        somatotype_endomorphy: null,
        somatotype_mesomorphy: null,
        somatotype_ectomorphy: null,
        somatotype_x: null,
        somatotype_y: null,
      })
      .eq("id", row.id as string);

    recalculated += 1;
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  return { recalculated };
}

// Cambia patients.lean_mass_formula. Hoy la masa magra solo cambia el display
// (los derivados 0079 ya se persisten con Boer al guardar la medición), así que
// no se recalculan filas. Si en el futuro se persiste con otra fórmula, extender
// este action igual que el de % grasa.
export async function changePatientLeanMassFormula(
  patientId: string,
  newFormula: string,
): Promise<FormulaChangeResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase
    .from("patients")
    .update({ lean_mass_formula: newFormula })
    .eq("id", patientId);

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  return { recalculated: 0 };
}
