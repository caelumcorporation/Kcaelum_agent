import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { SecurityPanel } from "@/components/dashboard/settings/security-panel";
import { AccountDeletionSection } from "@/components/dashboard/settings/account-deletion-section";
import {
  ExportDataModal,
  type ExportPatient,
} from "@/components/dashboard/settings/export-data-modal";
import { createClient } from "@/lib/supabase/server";

export default async function SecuritySettingsPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Estadísticas para el modal de eliminación + estado de eliminación pendiente
  // + lista de pacientes para el modal de exportación (habeas data).
  const [proRes, patientsRes, plansRes, consultsRes, paymentsRes, patientListRes] =
    await Promise.all([
      supabase
        .from("professionals")
        .select("scheduled_deletion_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("patients")
        .select("id", { count: "exact", head: true })
        .eq("active", true),
      supabase.from("meal_plans").select("id", { count: "exact", head: true }),
      supabase
        .from("consultations")
        .select("id", { count: "exact", head: true }),
      supabase.from("payments").select("amount").eq("status", "paid"),
      supabase
        .from("patients")
        .select("id, full_name")
        .eq("active", true)
        .order("full_name"),
    ]);

  const exportPatients: ExportPatient[] = (patientListRes.data ?? []).map(
    (p) => ({ id: p.id, full_name: p.full_name }),
  );

  const billed = (paymentsRes.data ?? []).reduce(
    (sum, p) => sum + Number(p.amount ?? 0),
    0,
  );

  const stats = {
    patients: patientsRes.count ?? 0,
    plans: plansRes.count ?? 0,
    consultations: consultsRes.count ?? 0,
    billed,
  };

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/settings"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="size-3.5" /> Configuración
      </Link>
      <PageHeader
        eyebrow="Seguridad"
        title="Seguridad"
        sub="Protege tu cuenta con 2FA y gestiona tus sesiones."
      />
      <SecurityPanel />
      <ExportDataModal patients={exportPatients} />
      <AccountDeletionSection
        email={user.email ?? ""}
        stats={stats}
        scheduledAt={proRes.data?.scheduled_deletion_at ?? null}
      />
    </div>
  );
}
