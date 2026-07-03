import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { NewPlanWizard } from "@/components/dashboard/plan-builder/new-plan-wizard";
import { createClient } from "@/lib/supabase/server";

type Params = Promise<{ id: string }>;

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

export default async function NewPlanPage({ params }: { params: Params }) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, goal, initial_weight_kg, height_cm, target_weight_kg, birth_date, gender, nutrition_targets",
    )
    .eq("id", id)
    .maybeSingle();
  if (!patient) notFound();

  // Peso de referencia: ficha o última medición con peso.
  const { data: lastWeightMeasurement } = await supabase
    .from("measurements")
    .select("weight_kg")
    .eq("patient_id", id)
    .not("weight_kg", "is", null)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const weightKg =
    patient.initial_weight_kg ??
    (lastWeightMeasurement?.weight_kg != null
      ? Number(lastWeightMeasurement.weight_kg)
      : null);

  // Plantillas del profesional (tolerante: si la tabla no existe, lista vacía).
  let templates: { id: string; title: string; total_calories: number | null }[] =
    [];
  const templatesRes = await supabase
    .from("plan_templates")
    .select("id, title, total_calories, times_used")
    .order("times_used", { ascending: false })
    .limit(20);
  if (!templatesRes.error && templatesRes.data) {
    templates = templatesRes.data.map((t) => ({
      id: t.id as string,
      title: (t.title as string) ?? "Plantilla",
      total_calories: (t.total_calories as number | null) ?? null,
    }));
  }

  // Planes anteriores del paciente.
  const { data: prevRaw } = await supabase
    .from("meal_plans")
    .select("id, title, total_calories, created_at")
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .limit(10);
  const previousPlans = (prevRaw ?? []).map((p) => ({
    id: p.id as string,
    title: (p.title as string) ?? "Plan",
    total_calories: (p.total_calories as number | null) ?? null,
    created_at: p.created_at as string,
  }));

  const nutritionTargets = (patient.nutrition_targets ?? null) as {
    calories?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
  } | null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-ink">
          Nuevo plan
        </h1>
        <p className="mt-2 text-ink-muted">
          Para {patient.full_name}. Elige cómo armarlo, fija los targets y entra
          al armador.
        </p>
      </div>

      <NewPlanWizard
        patientId={id}
        patient={{
          weight_kg: weightKg,
          height_cm:
            patient.height_cm != null ? Number(patient.height_cm) : null,
          age: ageFromBirthDate(patient.birth_date),
          gender: patient.gender ?? null,
          goal: patient.goal ?? null,
        }}
        nutritionTargets={nutritionTargets}
        templates={templates}
        previousPlans={previousPlans}
      />
    </div>
  );
}
