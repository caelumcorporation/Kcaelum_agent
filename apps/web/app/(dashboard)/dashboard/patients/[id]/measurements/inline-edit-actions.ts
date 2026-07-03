"use server";

// Edición inline de una medida base de `measurements` desde la tab Antropometría
// del perfil. Solo permite editar medidas NO derivadas (allowlist); las
// derivadas (IMC, ICA, masas…) son read-only y se recalculan acá tras el edit,
// reusando el mismo helper de cálculo que la consulta (computeAnthroDerived).
//
// No usa redirect: devuelve un resultado para que el cliente muestre el toast y
// la revalidación refresque los derivados en su sitio.

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";
import {
  computeAnthroDerived,
  sexFromGender,
} from "@/lib/anthropometry/calculations";
import { asPatientBodyFatFormula } from "@/lib/anthropometry/body-fat";
import {
  bodyFatFromSkinfolds,
  SKINFOLD_SELECT,
} from "@/lib/anthropometry/body-fat-recalc";
import {
  ALL_NUMERIC_FIELDS,
  SKINFOLD_FIELDS,
} from "@/components/dashboard/measurements/shared";

// Medidas base editables inline: todas las numéricas de `shared` (perímetros,
// pliegues, diámetros, peso/%grasa/masa muscular) + talla de la medición y notas.
// Las derivadas NO están: se recalculan, no se editan a mano.
const EDITABLE_FIELDS = new Set<string>([
  ...ALL_NUMERIC_FIELDS,
  "height_cm",
  "notes",
]);

export type EditMeasurementResult = { ok: boolean; error?: string };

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

export async function updateMeasurementField(
  patientId: string,
  measurementId: string,
  fieldName: string,
  rawValue: string | null,
): Promise<EditMeasurementResult> {
  if (!EDITABLE_FIELDS.has(fieldName)) {
    return {
      ok: false,
      error: "Campo no editable directamente, se recalcula.",
    };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }

  // Parseo del valor según el tipo de campo.
  let value: number | string | null;
  if (fieldName === "notes") {
    value = rawValue && rawValue.trim() ? rawValue.trim() : null;
  } else if (rawValue == null || rawValue.trim() === "") {
    value = null;
  } else {
    const n = Number(rawValue.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      return { ok: false, error: "Ingresa un número válido (≥ 0)." };
    }
    value = Math.round(n * 100) / 100;
  }

  const { error: updateError } = await supabase
    .from("measurements")
    .update({ [fieldName]: value })
    .eq("id", measurementId)
    .eq("patient_id", patientId);

  if (updateError) {
    return { ok: false, error: updateError.message };
  }

  // M2: la talla es canónica de la ficha (la usan IMC, ICT, etc.). Si se editó
  // height_cm con un valor válido, se refleja también en patients.height_cm.
  if (fieldName === "height_cm" && typeof value === "number") {
    await supabase
      .from("patients")
      .update({ height_cm: value })
      .eq("id", patientId);
  }

  // Recalcular derivados (migración 0079) salvo que se haya editado solo la nota.
  // Best-effort y tolerante: si las columnas derivadas aún no existen, el read
  // las recalcula al vuelo (history.ts) y este update simplemente no persiste.
  if (fieldName !== "notes") {
    const { data: patient } = await supabase
      .from("patients")
      .select("gender, birth_date, height_cm, body_fat_formula")
      .eq("id", patientId)
      .maybeSingle();

    // Bloque 1 (Lote 3.5): si se editó un pliegue ISAK, re-derivar
    // body_fat_percent con la fórmula del paciente antes de recalcular los
    // derivados 0079. Así el % grasa visible refleja los pliegues editados y el
    // recálculo de abajo (que lee body_fat_percent fresco) queda sincronizado.
    if (patient && (SKINFOLD_FIELDS as readonly string[]).includes(fieldName)) {
      const { data: sfRow } = await supabase
        .from("measurements")
        .select(SKINFOLD_SELECT)
        .eq("id", measurementId)
        .maybeSingle();
      if (sfRow) {
        const formula = asPatientBodyFatFormula(
          (patient as { body_fat_formula?: unknown }).body_fat_formula,
        );
        const sex = patient.gender === "female" ? "female" : "male";
        const bf = bodyFatFromSkinfolds(
          formula,
          sex,
          ageFromBirthDate(patient.birth_date),
          sfRow as unknown as Record<string, unknown>,
        );
        // bf == null → faltan los pliegues que la fórmula requiere: se deja el
        // valor previo de body_fat_percent (no se falla).
        if (bf != null) {
          await supabase
            .from("measurements")
            .update({ body_fat_percent: Math.round(bf * 100) / 100 })
            .eq("id", measurementId);
        }
      }
    }

    const { data: row } = await supabase
      .from("measurements")
      .select("weight_kg, height_cm, body_fat_percent, waist_cm, hip_cm")
      .eq("id", measurementId)
      .maybeSingle();

    if (patient && row) {
      const heightCm =
        toNum(row.height_cm) ??
        (patient.height_cm != null ? Number(patient.height_cm) : null);
      const derived = computeAnthroDerived({
        sex: sexFromGender(patient.gender as string | null),
        ageYears: ageFromBirthDate(patient.birth_date),
        heightCm,
        weightKg: toNum(row.weight_kg),
        bodyFatPct: toNum(row.body_fat_percent),
        waistCm: toNum(row.waist_cm),
        hipCm: toNum(row.hip_cm),
      });

      // Se anulan los componentes de somatotipo persistidos (0080) para que el
      // read los recalcule frescos a partir de los pliegues/diámetros del row.
      await supabase
        .from("measurements")
        .update({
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
          somatotype_endomorphy: null,
          somatotype_mesomorphy: null,
          somatotype_ectomorphy: null,
          somatotype_x: null,
          somatotype_y: null,
        })
        .eq("id", measurementId);
    }
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  return { ok: true };
}

// Borra una medición desde la tab Antropometría del perfil (Bug #18). A
// diferencia de `deleteMeasurement` (actions.ts), NO redirige: revalida y
// devuelve un resultado para que la tabla unificada muestre el toast y se quede
// en el perfil. Borrar una medición no altera los derivados de las demás (cada
// fila es independiente): basta con revalidar para que desaparezca la columna.
export async function deleteMeasurementInline(
  patientId: string,
  measurementId: string,
): Promise<EditMeasurementResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await assertPatientOwnership(patientId, user.id))) {
    return { ok: false, error: "No autorizado." };
  }

  const { error } = await supabase
    .from("measurements")
    .delete()
    .eq("id", measurementId)
    .eq("patient_id", patientId);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath(`/dashboard/patients/${patientId}/measurements`);
  return { ok: true };
}
