import Link from "next/link";
import dynamic from "next/dynamic";
import { cookies } from "next/headers";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import {
  IncomeChart,
  type IncomeBar,
} from "@/components/dashboard/finances/income-chart";
import { FinancesKpis } from "@/components/dashboard/finances/finances-kpis";
import {
  PaymentMethods,
  type MethodBreakdown,
} from "@/components/dashboard/finances/payment-methods";
const RegisterPaymentModal = dynamic(() =>
  import("@/components/dashboard/finances/register-payment-modal").then(
    (m) => m.RegisterPaymentModal,
  ),
);

type SearchParams = Promise<{
  method?: string;
  status?: string;
  from?: string;
  to?: string;
}>;

// ── Tipos de fila tal como llegan de Supabase (joins anidados) ──────────────

type JoinOne<T> = T | T[] | null;

type PaymentRow = {
  id: string;
  patient_id: string | null;
  consultation_id: string | null;
  amount: number | string | null;
  currency: string | null;
  method: string | null;
  status: string | null;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  patients: JoinOne<{ full_name: string }>;
  consultations: JoinOne<{ type: string }>;
};

// ── Helpers de display ──────────────────────────────────────────────────────

const METHOD_LABEL: Record<string, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  card: "Tarjeta",
  transfer: "Transferencia",
  prepaid: "Prepago",
};

const METHOD_COLOR: Record<string, string> = {
  yape: "#1f4e3d",
  plin: "#2a6b53",
  card: "#4fb58c",
  transfer: "#7fae9a",
  cash: "#9a8f76",
  prepaid: "#b8ae93",
};

const STATUS_LABEL: Record<string, string> = {
  paid: "Cobrado",
  pending: "Pendiente",
  refunded: "Reembolsado",
};

const STATUS_TONE: Record<string, BadgeProps["variant"]> = {
  paid: "accent",
  pending: "warn",
  refunded: "muted",
};

const CONSULTATION_TYPE_LABEL: Record<string, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  domicilio: "A domicilio",
  cuestionario: "Cuestionario",
};

function joinValue<T>(value: JoinOne<T>): T | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) return value[0];
  return value;
}

function toNumber(value: number | string | null): number {
  if (value === null) return 0;
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? n : 0;
}

function formatSoles(value: number): string {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function monthRange(base: Date): { start: Date; end: Date } {
  const start = new Date(base.getFullYear(), base.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 1, 0, 0, 0, 0);
  return { start, end };
}

// ── Página ───────────────────────────────────────────────────────────────

export default async function FinancesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const methodFilter = params.method ?? "";
  const statusFilter = params.status ?? "";
  const fromFilter = params.from ?? "";
  const toFilter = params.to ?? "";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // La tabla payments quizá no esté aplicada todavía: Supabase devuelve `error`
  // (no lanza). Tratamos cualquier error como "sin pagos" para no romper la UI.
  let query = supabase
    .from("payments")
    .select(
      "id, patient_id, consultation_id, amount, currency, method, status, paid_at, notes, created_at, patients(full_name), consultations(type)",
    )
    .order("paid_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500);

  if (methodFilter) query = query.eq("method", methodFilter);
  if (statusFilter) query = query.eq("status", statusFilter);
  if (fromFilter) query = query.gte("paid_at", `${fromFilter}T00:00:00`);
  if (toFilter) query = query.lte("paid_at", `${toFilter}T23:59:59`);

  const { data, error } = await query.returns<PaymentRow[]>();
  const payments: PaymentRow[] = error ? [] : (data ?? []);

  // ── KPIs del mes actual ──────────────────────────────────────────────────
  const now = new Date();
  const { start: monthStart, end: monthEnd } = monthRange(now);

  // Para KPIs del mes consultamos sin los filtros de la tabla (que son de la
  // vista de movimientos). Reusamos un fetch dedicado salvo error.
  const { data: kpiData, error: kpiError } = await supabase
    .from("payments")
    .select("amount, status, paid_at, method")
    .limit(2000)
    .returns<
      {
        amount: number | string | null;
        status: string | null;
        paid_at: string | null;
        method: string | null;
      }[]
    >();
  const kpiRows = kpiError ? [] : (kpiData ?? []);

  const paidThisMonth = kpiRows.filter((p) => {
    if (p.status !== "paid" || !p.paid_at) return false;
    const t = new Date(p.paid_at).getTime();
    return t >= monthStart.getTime() && t < monthEnd.getTime();
  });
  const incomeThisMonth = paidThisMonth.reduce(
    (acc, p) => acc + toNumber(p.amount),
    0,
  );
  const consultsCharged = paidThisMonth.length;
  const pendingRows = kpiRows.filter((p) => p.status === "pending");
  const pendingTotal = pendingRows.reduce(
    (acc, p) => acc + toNumber(p.amount),
    0,
  );
  const pendingCount = pendingRows.length;
  const avgTicket = consultsCharged > 0 ? incomeThisMonth / consultsCharged : 0;

  // Ingresos del mes anterior (mismo cálculo, una ventana atrás) para el delta
  // del hero. Sin base de comparación (mes previo en cero) → null, no se inventa.
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const { start: prevStart, end: prevEnd } = monthRange(prevMonthDate);
  const incomePrevMonth = kpiRows
    .filter((p) => {
      if (p.status !== "paid" || !p.paid_at) return false;
      const t = new Date(p.paid_at).getTime();
      return t >= prevStart.getTime() && t < prevEnd.getTime();
    })
    .reduce((acc, p) => acc + toNumber(p.amount), 0);
  const incomeDeltaPct =
    incomePrevMonth > 0
      ? Math.round(((incomeThisMonth - incomePrevMonth) / incomePrevMonth) * 100)
      : null;

  // ── Agregado mensual (últimos 12 meses) para el gráfico ──────────────────
  const chartData: IncomeBar[] = buildMonthlySeries(kpiRows, now);

  // ── Desglose por método de pago (cobros pagados) ─────────────────────────
  const methodTotals = new Map<string, number>();
  let methodGrand = 0;
  for (const p of kpiRows) {
    if (p.status !== "paid" || !p.method) continue;
    const amt = toNumber(p.amount);
    methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + amt);
    methodGrand += amt;
  }
  const paymentMethods: MethodBreakdown[] = [...methodTotals.entries()]
    .map(([method, amount]) => ({
      method,
      label: METHOD_LABEL[method] ?? method,
      amount,
      pct: methodGrand > 0 ? Math.round((amount / methodGrand) * 100) : 0,
      color: METHOD_COLOR[method] ?? "#9a8f76",
    }))
    .sort((a, b) => b.amount - a.amount);

  const monthLabel = now.toLocaleDateString("es-PE", {
    month: "long",
    year: "numeric",
  });

  const exportHref = buildExportHref({
    method: methodFilter,
    status: statusFilter,
    from: fromFilter,
    to: toFilter,
  });

  const hasAnyPayment = !error && (kpiRows.length > 0 || payments.length > 0);

  // Pacientes para el modal "Registrar pago".
  const { data: patientsRaw } = await supabase
    .from("patients")
    .select("id, full_name")
    .eq("active", true)
    .order("full_name", { ascending: true })
    .limit(500);
  const patientOptions = (patientsRaw ?? []).map((p) => ({
    id: p.id,
    name: p.full_name,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Finanzas · control interno"
        title="Finanzas"
        sub="Control interno de cobros y pagos."
        actions={
          <div className="flex items-center gap-2">
            {hasAnyPayment ? (
              <Link href={exportHref}>
                <Button variant="secondary" size="sm">
                  <Download aria-hidden="true" /> Exportar
                </Button>
              </Link>
            ) : null}
            <RegisterPaymentModal patients={patientOptions} />
          </div>
        }
      />

      <>
          {/* ── Hero + KPIs (count-up, hero oscuro, barras que crecen) ── */}
          <FinancesKpis
            incomeThisMonth={Math.round(incomeThisMonth)}
            consultsCharged={consultsCharged}
            pendingTotal={Math.round(pendingTotal)}
            pendingCount={pendingCount}
            avgTicket={Math.round(avgTicket)}
            monthLabel={capitalize(monthLabel)}
            incomeDeltaPct={incomeDeltaPct}
            series={chartData}
          />

          {/* ── Métodos de pago + gráfico ── */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.6fr]">
            <PaymentMethods items={paymentMethods} />
            <div
              className="kc-enter-item"
              style={{ "--kc-i": 5 } as React.CSSProperties}
            >
              <IncomeChart data={chartData} />
            </div>
          </div>

          {/* ── Filtros ── */}
          <form
            method="get"
            className="kc-enter-item flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4"
            style={{ "--kc-i": 5 } as React.CSSProperties}
          >
            <FilterField label="Desde">
              <Input
                type="date"
                name="from"
                defaultValue={fromFilter}
                className="w-[150px]"
              />
            </FilterField>
            <FilterField label="Hasta">
              <Input
                type="date"
                name="to"
                defaultValue={toFilter}
                className="w-[150px]"
              />
            </FilterField>
            <FilterField label="Método">
              <Select
                name="method"
                defaultValue={methodFilter}
                className="w-[160px]"
              >
                <option value="">Todos</option>
                {Object.entries(METHOD_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FilterField>
            <FilterField label="Estado">
              <Select
                name="status"
                defaultValue={statusFilter}
                className="w-[160px]"
              >
                <option value="">Todos</option>
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FilterField>
            <div className="flex items-center gap-2">
              <Button type="submit" variant="secondary" size="sm">
                Filtrar
              </Button>
              <Link href="/dashboard/finances">
                <Button variant="ghost" size="sm">
                  Limpiar
                </Button>
              </Link>
            </div>
          </form>

          {/* ── Tabla de movimientos ── */}
          <section
            className="kc-enter-item space-y-3"
            style={{ "--kc-i": 6 } as React.CSSProperties}
          >
            <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
              Movimientos recientes
            </h2>
            {payments.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-surface-soft p-10 text-center">
                <p className="text-sm text-ink-muted">
                  No hay movimientos para los filtros seleccionados.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-surface">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Paciente</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Método</TableHead>
                      <TableHead>Consulta</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((p) => {
                      const patient = joinValue(p.patients);
                      const consultation = joinValue(p.consultations);
                      const amount = toNumber(p.amount);
                      return (
                        <TableRow
                          key={p.id}
                          className={
                            p.status === "pending"
                              ? "bg-warn-tint"
                              : undefined
                          }
                        >
                          <TableCell>
                            {p.patient_id && patient?.full_name ? (
                              <Link
                                href={`/dashboard/patients/${p.patient_id}`}
                                className="font-display-sans text-[14px] font-semibold text-ink hover:underline"
                              >
                                {patient.full_name}
                              </Link>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-[11.5px] text-ink-muted">
                            {formatDate(p.paid_at ?? p.created_at)}
                          </TableCell>
                          <TableCell>
                            {p.method ? (
                              <Badge variant="outline" size="sm">
                                {METHOD_LABEL[p.method] ?? p.method}
                              </Badge>
                            ) : (
                              <span className="text-ink-faint">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-ink-muted">
                            {consultation
                              ? CONSULTATION_TYPE_LABEL[consultation.type] ??
                                consultation.type
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                p.status ? STATUS_TONE[p.status] ?? "muted" : "muted"
                              }
                              size="sm"
                            >
                              {p.status
                                ? STATUS_LABEL[p.status] ?? p.status
                                : "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-display text-[18px] font-bold leading-none text-ink">
                            {formatSoles(amount)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
      </>
    </div>
  );
}

// ── Subcomponentes ──────────────────────────────────────────────────────────

function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
        {label}
      </span>
      {children}
    </label>
  );
}

// ── Lógica de agregación ──────────────────────────────────────────────────

function buildMonthlySeries(
  rows: { amount: number | string | null; status: string | null; paid_at: string | null }[],
  now: Date,
): IncomeBar[] {
  const buckets = new Map<string, number>();
  const order: string[] = [];
  const meta = new Map<string, { label: string; fullLabel: string }>();

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    buckets.set(key, 0);
    order.push(key);
    meta.set(key, {
      label: d.toLocaleDateString("es-PE", { month: "short" }),
      fullLabel: capitalize(
        d.toLocaleDateString("es-PE", { month: "long", year: "numeric" }),
      ),
    });
  }

  for (const row of rows) {
    if (row.status !== "paid" || !row.paid_at) continue;
    const d = new Date(row.paid_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + toNumber(row.amount));
    }
  }

  return order.map((key) => {
    const m = meta.get(key);
    return {
      label: m?.label ?? "",
      fullLabel: m?.fullLabel ?? key,
      amount: buckets.get(key) ?? 0,
    };
  });
}

function buildExportHref(filters: {
  method: string;
  status: string;
  from: string;
  to: string;
}): string {
  const sp = new URLSearchParams();
  if (filters.method) sp.set("method", filters.method);
  if (filters.status) sp.set("status", filters.status);
  if (filters.from) sp.set("from", filters.from);
  if (filters.to) sp.set("to", filters.to);
  const qs = sp.toString();
  return `/dashboard/finances/export${qs ? `?${qs}` : ""}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
