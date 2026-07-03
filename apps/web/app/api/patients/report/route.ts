import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";

import {
  PatientReportPdfDocument,
  type PatientReportRow,
} from "@/components/patient-report-pdf";
import { createClient } from "@/lib/supabase/server";

// GET /api/patients/report — genera un PDF con la lista de pacientes activos
// del nutri autenticado. RLS filtra por professional_id; aquí solo añadimos
// active=true. Por cada paciente traemos su última medición y, si existe, su
// plan vigente. Mismo patrón de respuesta que /api/plans/[planId]/pdf.

export async function GET() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const [{ data: professional }, { data: patients }] = await Promise.all([
    supabase
      .from("professionals")
      .select("full_name, specialty, professional_license")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("patients")
      .select("id, full_name, birth_date, gender, goal, created_at")
      .eq("active", true)
      .order("full_name", { ascending: true }),
  ]);

  const patientList = patients ?? [];
  const patientIds = patientList.map((p) => p.id);

  // Última medición por paciente (1 query, ordenada desc; nos quedamos con la
  // primera de cada paciente = la más reciente).
  const lastMedByPatient = new Map<
    string,
    { measured_at: string; weight_kg: number | null }
  >();
  // Plan vigente por paciente (meal_plans.active = true).
  const planByPatient = new Map<string, string | null>();

  if (patientIds.length > 0) {
    const [{ data: meas }, { data: plans }] = await Promise.all([
      supabase
        .from("measurements")
        .select("patient_id, measured_at, weight_kg")
        .in("patient_id", patientIds)
        .order("measured_at", { ascending: false }),
      supabase
        .from("meal_plans")
        .select("patient_id, title, active")
        .in("patient_id", patientIds)
        .eq("active", true),
    ]);

    for (const m of meas ?? []) {
      if (!lastMedByPatient.has(m.patient_id)) {
        lastMedByPatient.set(m.patient_id, {
          measured_at: m.measured_at,
          weight_kg: m.weight_kg,
        });
      }
    }
    for (const pl of plans ?? []) {
      if (!planByPatient.has(pl.patient_id)) {
        planByPatient.set(pl.patient_id, pl.title ?? null);
      }
    }
  }

  const rows: PatientReportRow[] = patientList.map((p) => {
    const med = lastMedByPatient.get(p.id);
    return {
      fullName: p.full_name,
      age: ageFromBirthDate(p.birth_date),
      goal: p.goal ?? null,
      lastMeasuredAt: med?.measured_at ?? null,
      lastWeightKg: med?.weight_kg ?? null,
      planTitle: planByPatient.get(p.id) ?? null,
    };
  });

  const generatedAt = new Date().toISOString();

  const buffer = await renderToBuffer(
    PatientReportPdfDocument({
      professionalName: professional?.full_name ?? "—",
      professionalSpecialty: formatSpecialty(professional?.specialty),
      professionalLicense: professional?.professional_license ?? null,
      generatedAt,
      patients: rows,
    }),
  );

  const fecha = generatedAt.slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="reporte-pacientes-${fecha}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const m = now.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function formatSpecialty(value: string | null | undefined): string | null {
  if (!value) return null;
  const map: Record<string, string> = {
    nutricionista: "Nutricionista",
    entrenador: "Entrenador personal",
    nutricionista_deportivo: "Nutricionista deportivo",
    ambos: "Nutricionista y entrenador",
  };
  return map[value] ?? value;
}
