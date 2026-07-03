import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { Users } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdherenceSummary } from "./adherence-summary";

type SearchParams = Promise<{
  range?: string;
  goal?: string;
  estado?: string;
  sort?: string;
  dir?: string;
}>;

const MEALS_PER_DAY = 5; // ideal asumido (consistente con la ficha)

type LogRow = { patient_id: string; logged_at: string };

function windowAdherence(
  logs: LogRow[],
  days: number,
): number {
  const since = Date.now() - days * 86400000;
  const n = logs.filter((l) => new Date(l.logged_at).getTime() >= since).length;
  const expected = days * MEALS_PER_DAY;
  return expected > 0 ? Math.min(100, Math.round((n / expected) * 100)) : 0;
}

function streakDays(logs: LogRow[]): number {
  const days = new Set(logs.map((l) => l.logged_at.slice(0, 10)));
  let s = 0;
  const d = new Date();
  for (;;) {
    const key = d.toISOString().slice(0, 10);
    if (days.has(key)) {
      s++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return s;
}

function adherenceTone(pct: number): "red" | "amber" | "green" {
  if (pct < 40) return "red";
  if (pct < 70) return "amber";
  return "green";
}

export default async function AdherencePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const range = sp.range === "7" || sp.range === "90" ? Number(sp.range) : 30;
  const goalFilter = sp.goal ?? "";
  const estado = sp.estado === "archivado" ? "archivado" : "activo";
  const sort = sp.sort ?? "adh";
  const dir = sp.dir === "desc" ? "desc" : "asc";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let patientsQuery = supabase
    .from("patients")
    .select("id, full_name, goal, active")
    .eq("professional_id", user.id)
    .eq("active", estado === "activo");
  if (goalFilter) patientsQuery = patientsQuery.eq("goal", goalFilter);

  const { data: patients } = await patientsQuery;
  const patientList = patients ?? [];
  const patientIds = patientList.map((p) => p.id);

  // meal_logs de los últimos 90 días para todos los pacientes (1 query).
  const since90 = new Date(Date.now() - 90 * 86400000).toISOString();
  const logsByPatient = new Map<string, LogRow[]>();
  if (patientIds.length > 0) {
    const { data: logs } = await supabase
      .from("meal_logs")
      .select("patient_id, logged_at")
      .in("patient_id", patientIds)
      .gte("logged_at", since90);
    for (const l of logs ?? []) {
      const arr = logsByPatient.get(l.patient_id) ?? [];
      arr.push(l);
      logsByPatient.set(l.patient_id, arr);
    }
  }

  // Plan vigente por paciente.
  const planByPatient = new Map<string, string>();
  if (patientIds.length > 0) {
    const { data: plans } = await supabase
      .from("meal_plans")
      .select("patient_id, title, active")
      .in("patient_id", patientIds)
      .eq("active", true);
    for (const p of plans ?? []) {
      if (!planByPatient.has(p.patient_id)) {
        planByPatient.set(p.patient_id, p.title);
      }
    }
  }

  const rows = patientList.map((p) => {
    const logs = logsByPatient.get(p.id) ?? [];
    const sorted = [...logs].sort(
      (a, b) =>
        new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime(),
    );
    const adh7 = windowAdherence(logs, 7);
    const adh30 = windowAdherence(logs, 30);
    const adhRange = windowAdherence(logs, range);
    const lastLog = sorted[0]?.logged_at ?? null;
    const daysSinceLog = lastLog
      ? Math.floor((Date.now() - new Date(lastLog).getTime()) / 86400000)
      : null;
    return {
      id: p.id,
      name: p.full_name,
      goal: p.goal,
      plan: planByPatient.get(p.id) ?? null,
      adh7,
      adh30,
      adhRange,
      lastLog,
      daysSinceLog,
      streak: streakDays(logs),
      hasLogs: logs.length > 0,
    };
  });

  rows.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "name":
        cmp = a.name.localeCompare(b.name);
        break;
      case "adh30":
        cmp = a.adh30 - b.adh30;
        break;
      case "last":
        cmp = (a.daysSinceLog ?? 9999) - (b.daysSinceLog ?? 9999);
        break;
      case "streak":
        cmp = a.streak - b.streak;
        break;
      case "adh":
      default:
        cmp = a.adhRange - b.adhRange;
        break;
    }
    return dir === "desc" ? -cmp : cmp;
  });

  // Resumen por tono (mismo criterio que la columna de alerta).
  const summary = rows.reduce(
    (acc, r) => {
      const tone = adherenceTone(r.adhRange);
      if (tone === "red") acc.enRiesgo += 1;
      else if (tone === "amber") acc.aVigilar += 1;
      else acc.alDia += 1;
      return acc;
    },
    { enRiesgo: 0, aVigilar: 0, alDia: 0 },
  );

  const goals: { value: string; label: string }[] = [
    { value: "", label: "Todos los objetivos" },
    { value: "lose_weight", label: "Bajar de peso" },
    { value: "gain_muscle", label: "Ganar músculo" },
    { value: "maintain", label: "Mantener" },
    { value: "health", label: "Salud" },
    { value: "sports", label: "Deporte" },
  ];

  function sortLink(col: string): string {
    const nextDir = sort === col && dir === "asc" ? "desc" : "asc";
    const q = new URLSearchParams({
      range: String(range),
      goal: goalFilter,
      estado,
      sort: col,
      dir: nextDir,
    });
    return `/dashboard/adherence?${q.toString()}`;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Seguimiento"
        title="Adherencia"
        sub="Quién sigue su plan y quién necesita un empujón. Los rezagados aparecen primero."
      />

      {rows.length > 0 && (
        <AdherenceSummary
          enRiesgo={summary.enRiesgo}
          aVigilar={summary.aVigilar}
          alDia={summary.alDia}
        />
      )}

      {/* Filtros */}
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Rango
          </span>
          <Select name="range" defaultValue={String(range)}>
            <option value="7">7 días</option>
            <option value="30">30 días</option>
            <option value="90">90 días</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Objetivo
          </span>
          <Select name="goal" defaultValue={goalFilter}>
            {goals.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Estado
          </span>
          <Select name="estado" defaultValue={estado}>
            <option value="activo">Activos</option>
            <option value="archivado">Inactivos</option>
          </Select>
        </label>
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Aplicar
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Sin datos de adherencia"
          description="Necesitas pacientes con plan activo para ver su adherencia. Ajusta los filtros o registra el primer plan."
          cta={
            <Link
              href="/dashboard/patients"
              className={cn(buttonVariants({ variant: "secondary" }))}
            >
              Ir a pacientes
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                <th className="px-4 py-3">
                  <SortHead label="Paciente" href={sortLink("name")} />
                </th>
                <th className="px-4 py-3">Plan vigente</th>
                <th className="px-4 py-3">
                  <SortHead label="Adh. 7d" href={sortLink("adh")} />
                </th>
                <th className="px-4 py-3">
                  <SortHead label="Adh. 30d" href={sortLink("adh30")} />
                </th>
                <th className="px-4 py-3">
                  <SortHead label="Último registro" href={sortLink("last")} />
                </th>
                <th className="px-4 py-3">
                  <SortHead label="Racha" href={sortLink("streak")} />
                </th>
                <th className="px-4 py-3">Alerta</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const tone = adherenceTone(r.adhRange);
                const accent =
                  tone === "red"
                    ? "#B3261E"
                    : tone === "amber"
                      ? "var(--warn)"
                      : "var(--accent)";
                return (
                  <tr
                    key={r.id}
                    className={cn(
                      "border-b border-border last:border-0 transition-colors hover:bg-surface-soft",
                      i < 12 && "kc-enter-item",
                    )}
                    style={
                      {
                        "--kc-i": i < 12 ? i : 0,
                        boxShadow: `inset 3px 0 0 ${accent}`,
                      } as React.CSSProperties
                    }
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/patients/${r.id}`}
                        className="font-medium text-ink hover:text-accent"
                      >
                        {r.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {r.plan ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <AdherenceCell pct={r.adh7} active={r.hasLogs} />
                    </td>
                    <td className="px-4 py-3">
                      <AdherenceCell pct={r.adh30} active={r.hasLogs} />
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {r.daysSinceLog == null
                        ? "Sin registros"
                        : r.daysSinceLog === 0
                          ? "Hoy"
                          : `Hace ${r.daysSinceLog}d`}
                    </td>
                    <td className="px-4 py-3 font-mono text-ink">
                      {r.streak}d
                    </td>
                    <td className="px-4 py-3">
                      {tone === "red" ? (
                        <Badge variant="muted" className="!bg-red-500/15 !text-red-600">
                          En riesgo
                        </Badge>
                      ) : tone === "amber" ? (
                        <Badge variant="muted" className="!bg-amber-500/15 !text-amber-700">
                          Atención
                        </Badge>
                      ) : (
                        <Badge variant="muted" className="!bg-accent/15 !text-accent">
                          En curso
                        </Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SortHead({ label, href }: { label: string; href: string }) {
  return (
    <Link href={href} className="hover:text-accent">
      {label} ↕
    </Link>
  );
}

function AdherenceCell({ pct, active }: { pct: number; active: boolean }) {
  if (!active) return <span className="text-ink-faint">—</span>;
  const tone = adherenceTone(pct);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-mono text-xs font-semibold",
        tone === "red" && "text-red-600",
        tone === "amber" && "text-amber-700",
        tone === "green" && "text-accent",
      )}
    >
      <span className="inline-block h-1.5 w-10 overflow-hidden rounded-full bg-border">
        <span
          className={cn(
            "block h-full rounded-full",
            tone === "red" && "bg-red-500",
            tone === "amber" && "bg-amber-500",
            tone === "green" && "bg-accent",
          )}
          style={{ width: `${pct}%` }}
        />
      </span>
      {pct}%
    </span>
  );
}
