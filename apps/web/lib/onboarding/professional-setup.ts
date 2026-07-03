import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = ReturnType<typeof createClient>;

export type SetupStatus = {
  onboardedAt: string | null;
  steps: {
    profile: boolean;
    logo: boolean;
    location: boolean;
    pricing: boolean;
    firstPatient: boolean;
  };
  completed: number;
  total: number;
  pct: number;
};

// Calcula el estado de configuración del consultorio para el wizard + banner.
// Tolerante a columnas/tablas faltantes (migraciones pendientes).
export async function getSetupStatus(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<SetupStatus> {
  const { data: pro } = await supabase
    .from("professionals")
    .select(
      "full_name, professional_license, logo_url, onboarded_at, consultation_pricing",
    )
    .eq("id", userId)
    .maybeSingle();

  const [{ count: locationCount }, { count: patientCount }] = await Promise.all([
    supabase
      .from("professional_locations")
      .select("id", { head: true, count: "exact" })
      .eq("professional_id", userId),
    supabase
      .from("patients")
      .select("id", { head: true, count: "exact" })
      .eq("professional_id", userId),
  ]);

  const steps = {
    profile: Boolean(
      pro?.full_name && pro.full_name !== "Profesional" && pro?.professional_license,
    ),
    logo: Boolean(pro?.logo_url),
    location: (locationCount ?? 0) > 0,
    pricing: Boolean(pro?.consultation_pricing),
    firstPatient: (patientCount ?? 0) > 0,
  };

  const total = 5;
  const completed = Object.values(steps).filter(Boolean).length;
  const pct = Math.round((completed / total) * 100);

  return {
    onboardedAt: (pro?.onboarded_at as string | null) ?? null,
    steps,
    completed,
    total,
    pct,
  };
}
