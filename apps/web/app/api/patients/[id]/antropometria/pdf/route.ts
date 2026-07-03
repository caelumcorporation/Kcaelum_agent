// Bug #13.7 · Route handler para descargar el PDF "Reporte de medidas"
// del paciente. Patrón gemelo de /api/patients/report (PDF listado de
// pacientes) y /api/plans/[planId]/pdf (PDF del plan).
//
// GET /api/patients/[id]/antropometria/pdf
//   → 200 application/pdf con `Reporte-medidas-<paciente>.pdf` como filename.
//   → 401 si no hay sesión.
//   → 404 si el paciente no existe o RLS lo filtra.

import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";

import {
  AntropometriaPdfDocument,
  type AntropometriaMeasurement,
} from "@/components/antropometria-pdf";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function calcAge(dob: string | null): number | null {
  if (!dob) return null;
  try {
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  } catch {
    return null;
  }
}

function sanitizeFilename(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9 -]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Datos del paciente (RLS filtra por professional_id)
  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, gender, birth_date")
    .eq("id", id)
    .maybeSingle();
  if (!patient) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Datos del profesional (auth.uid()) para el header del PDF
  const { data: professional } = await supabase
    .from("professionals")
    .select("full_name, specialty, professional_license")
    .eq("id", user.id)
    .maybeSingle();

  // Mediciones del paciente, más recientes primero
  const { data: rows } = await supabase
    .from("measurements")
    .select(
      [
        "measured_at",
        "weight_kg",
        "height_cm",
        "body_fat_percent",
        "waist_cm",
        "hip_cm",
        "arm_cm",
        "biceps_flexed_cm",
        "forearm_cm",
        "thigh_cm",
        "calf_cm",
        "neck_cm",
        "chest_cm",
        "triceps_skinfold_mm",
        "biceps_skinfold_mm",
        "subscapular_skinfold_mm",
        "suprailiac_skinfold_mm",
        "abdominal_skinfold_mm",
        "thigh_skinfold_mm",
        "axilar_medial_skinfold_mm",
        "muslo_medial_skinfold_mm",
        "torax_skinfold_mm",
        "humerus_diameter_cm",
        "femur_diameter_cm",
        "ica",
        "icc",
        "fat_mass_kg",
        "fat_free_mass_kg",
        "lean_body_mass_kg",
        "residual_mass_kg",
        "body_water_total_kg",
        "ideal_weight_kg",
        "source",
      ].join(","),
    )
    .eq("patient_id", id)
    .order("measured_at", { ascending: false })
    .limit(50);

  // Cast doble para forzar el tipo: Supabase devuelve un tipo derivado del
  // string del .select() que no acepta indexing por string arbitrario.
  const measurements: AntropometriaMeasurement[] = (rows ?? []).map((r) => {
    const m = r as unknown as Record<string, unknown>;
    const num = (k: string): number | null => {
      const v = m[k];
      if (v == null) return null;
      const n = typeof v === "string" ? Number(v) : (v as number);
      return Number.isFinite(n) ? n : null;
    };
    return {
      measuredAt: String(m["measured_at"] ?? ""),
      weightKg: num("weight_kg"),
      heightCm: num("height_cm"),
      bodyFatPercent: num("body_fat_percent"),
      waistCm: num("waist_cm"),
      hipCm: num("hip_cm"),
      armRelaxedCm: num("arm_cm"),
      armFlexedCm: num("biceps_flexed_cm"),
      forearmCm: num("forearm_cm"),
      thighCm: num("thigh_cm"),
      calfCm: num("calf_cm"),
      neckCm: num("neck_cm"),
      chestCm: num("chest_cm"),
      tricepMm: num("triceps_skinfold_mm"),
      bicepMm: num("biceps_skinfold_mm"),
      subscapularMm: num("subscapular_skinfold_mm"),
      suprailiacMm: num("suprailiac_skinfold_mm"),
      abdominalMm: num("abdominal_skinfold_mm"),
      thighSkinfoldMm: num("thigh_skinfold_mm"),
      axilarMedialMm: num("axilar_medial_skinfold_mm"),
      musloMedialMm: num("muslo_medial_skinfold_mm"),
      toraxMm: num("torax_skinfold_mm"),
      humerusDiameterCm: num("humerus_diameter_cm"),
      femurDiameterCm: num("femur_diameter_cm"),
      ica: num("ica"),
      icc: num("icc"),
      fatMassKg: num("fat_mass_kg"),
      fatFreeMassKg: num("fat_free_mass_kg"),
      leanBodyMassKg: num("lean_body_mass_kg"),
      residualMassKg: num("residual_mass_kg"),
      bodyWaterTotalKg: num("body_water_total_kg"),
      idealWeightKg: num("ideal_weight_kg"),
      source: (m["source"] as string | null) ?? null,
    };
  });

  const pdfBuffer = await renderToBuffer(
    AntropometriaPdfDocument({
      professionalName:
        (professional?.full_name as string | undefined) ??
        user.email ??
        "Profesional",
      professionalSpecialty:
        (professional?.specialty as string | null | undefined) ?? null,
      professionalLicense:
        (professional?.professional_license as string | null | undefined) ??
        null,
      patientName: (patient.full_name as string) ?? "Paciente",
      patientSex:
        patient.gender === "male"
          ? "M"
          : patient.gender === "female"
            ? "F"
            : null,
      patientAgeYears: calcAge(patient.birth_date as string | null),
      generatedAt: new Date().toISOString(),
      measurements,
    }),
  );

  const filename = `Reporte-medidas-${sanitizeFilename(
    (patient.full_name as string) ?? "paciente",
  )}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
