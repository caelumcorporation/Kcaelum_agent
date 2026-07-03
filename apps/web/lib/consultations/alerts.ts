import type { createClient } from "@/lib/supabase/server";

type DbClient = ReturnType<typeof createClient>;

export type AlertLevel = "info" | "warning" | "critical";

export type ConsultationAlert = {
  level: AlertLevel;
  title: string;
  detail?: string;
  cta?: { label: string; href: string };
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}

function daysUntil(iso: string): number | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const ms = d.getTime() - Date.now();
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

function daysSince(iso: string): number | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const ms = Date.now() - d.getTime();
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

/**
 * Detecta alertas contextuales para una consulta y las devuelve priorizadas
 * (crítico → atención → info). Cada query es tolerante: si una tabla/columna
 * falta, esa alerta simplemente no aparece.
 */
export async function getConsultationAlerts(
  supabase: DbClient,
  consultationId: string,
  patientId: string,
): Promise<ConsultationAlert[]> {
  const alerts: ConsultationAlert[] = [];

  // 1 · Cuestionario de onboarding completado, disponible para pre-llenar.
  const { data: onboarding } = await supabase
    .from("onboarding_responses")
    .select("id, completed_at")
    .eq("patient_id", patientId)
    .eq("status", "completed")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (onboarding) {
    alerts.push({
      level: "info",
      title: `El paciente completó el cuestionario el ${fmtDate(onboarding.completed_at)}.`,
      detail: "Puedes pre-llenar la anamnesis con sus respuestas.",
      cta: {
        label: "Pre-llenar →",
        href: `/dashboard/consultations/${consultationId}?step=0`,
      },
    });
  }

  // 2 · Plan vigente que vence pronto (≤ 7 días).
  const { data: plan } = await supabase
    .from("meal_plans")
    .select("end_date")
    .eq("patient_id", patientId)
    .eq("active", true)
    .not("end_date", "is", null)
    .order("end_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (plan?.end_date) {
    const days = daysUntil(plan.end_date as string);
    if (days !== null && days <= 7) {
      alerts.push({
        level: days <= 3 ? "warning" : "info",
        title:
          days < 0
            ? `El plan venció hace ${Math.abs(days)} días.`
            : days === 0
              ? "El plan vence hoy."
              : `El plan vence en ${days} días.`,
        detail: "Renueva o ajusta el plan del paciente.",
        cta: {
          label: "Renovar o ajustar →",
          href: `/dashboard/patients/${patientId}/plans/new`,
        },
      });
    }
  }

  // 3 · Adherencia baja según el último cumplimiento reportado.
  const { data: lastDone } = await supabase
    .from("consultations")
    .select("steps_completed")
    .eq("patient_id", patientId)
    .eq("status", "completed")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const compliance = (
    lastDone?.steps_completed as {
      anamnesis_data?: { reported_compliance?: number | null };
    } | null
  )?.anamnesis_data?.reported_compliance;
  if (typeof compliance === "number" && compliance < 40) {
    alerts.push({
      level: "critical",
      title: `Adherencia reportada baja: ${compliance}%.`,
      detail: "Vale la pena conversar las barreras con el paciente.",
      cta: { label: "Conversar →", href: `/dashboard/patients/${patientId}` },
    });
  }

  // 4 · Sin medición reciente (> 30 días o ninguna).
  const { data: lastM } = await supabase
    .from("measurements")
    .select("measured_at")
    .eq("patient_id", patientId)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const mdays = lastM?.measured_at
    ? daysSince(lastM.measured_at as string)
    : null;
  if (mdays === null || mdays > 30) {
    alerts.push({
      level: "warning",
      title:
        mdays === null
          ? "No hay peso registrado todavía."
          : `No hay peso registrado en ${mdays} días.`,
      detail: "Toma una medición en este control.",
      cta: {
        label: "Tomar medición →",
        href: `/dashboard/consultations/${consultationId}?step=1`,
      },
    });
  }

  const order: Record<AlertLevel, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  return alerts.sort((a, b) => order[a.level] - order[b.level]);
}
