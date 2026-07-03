import Link from "next/link";
import dynamic from "next/dynamic";
import { cookies } from "next/headers";
import { CalendarDays, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge, type BadgeProps } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import {
  AppointmentsCalendar,
  type CalAppt,
} from "@/components/dashboard/appointments-calendar";
const NewAppointmentModal = dynamic(() =>
  import("@/components/dashboard/new-appointment-modal").then(
    (m) => m.NewAppointmentModal,
  ),
);

import {
  convertGuestToPatient,
  setAppointmentStatus,
} from "./actions";

type SearchParams = Promise<{ error?: string }>;

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Pendiente",
  confirmed: "Confirmada",
  completed: "Completada",
  canceled: "Cancelada",
  no_show: "No asistió",
};

const STATUS_TONE: Record<string, BadgeProps["variant"]> = {
  scheduled: "warn",
  confirmed: "accent",
  completed: "muted",
  canceled: "outline",
  no_show: "outline",
};

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: appointments } = await supabase
    .from("appointments")
    .select(
      "id, scheduled_at, duration_minutes, status, type, modality, guest_name, guest_email, guest_phone, notes, patient_id, patients(full_name)",
    )
    .order("scheduled_at", { ascending: true })
    .limit(200);

  // Lista de pacientes activos para el modal "+ Agendar".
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

  const calAppointments: CalAppt[] = (appointments ?? []).map((a) => {
    const rel = a.patients as
      | { full_name: string }
      | { full_name: string }[]
      | null;
    const name =
      (Array.isArray(rel) ? rel[0]?.full_name : rel?.full_name) ??
      a.guest_name ??
      "Reserva";
    return {
      id: a.id,
      at: a.scheduled_at,
      minutes: a.duration_minutes ?? 30,
      name,
      status: a.status,
      patientId: a.patient_id,
    };
  });

  const now = Date.now();
  const upcoming = (appointments ?? []).filter(
    (a) => new Date(a.scheduled_at).getTime() >= now - 60 * 60 * 1000,
  );
  const past = (appointments ?? [])
    .filter((a) => new Date(a.scheduled_at).getTime() < now - 60 * 60 * 1000)
    .reverse();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agenda"
        title="Citas"
        sub="Reservas hechas desde tu página pública y citas que creas manualmente."
        actions={<NewAppointmentModal patients={patientOptions} />}
      />

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {decodeURIComponent(error)}
        </div>
      )}

      <AppointmentsCalendar
        appointments={calAppointments}
        patients={patientOptions}
      />

      <Section title="Próximas">
        {upcoming.length === 0 ? (
          <EmptyState
            message="Cuando tus pacientes reserven desde tu página pública o agendes citas manualmente, las verás aquí."
          />
        ) : (
          <AppointmentTable items={upcoming} />
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Pasadas">
          <AppointmentTable items={past} />
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
        {title}
      </h2>
      {children}
    </section>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface-soft p-10 text-center">
      <CalendarDays
        className="mx-auto size-8 text-ink-faint"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm text-ink-muted">{message}</p>
    </div>
  );
}

type ApptRow = {
  id: string;
  scheduled_at: string;
  duration_minutes: number | null;
  status: string;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  patient_id: string | null;
  patients: { full_name: string }[] | { full_name: string } | null;
};

function patientName(row: ApptRow): string | undefined {
  const p = row.patients;
  if (!p) return undefined;
  if (Array.isArray(p)) return p[0]?.full_name;
  return p.full_name;
}

function AppointmentTable({ items }: { items: ApptRow[] }) {
  return (
    <div className="rounded-lg border border-border bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha y hora</TableHead>
            <TableHead>Paciente</TableHead>
            <TableHead>Contacto</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((a, i) => {
            const linkedName = patientName(a);
            const knownPatient = a.patient_id && linkedName;
            const displayName = linkedName ?? a.guest_name ?? "Sin nombre";

            return (
              <TableRow
                key={a.id}
                className={cn(i < 12 && "kc-enter-item")}
                style={{ "--kc-i": i < 12 ? i : 0 } as React.CSSProperties}
              >
                <TableCell>
                  <div className="font-medium text-ink">
                    {formatDateTime(a.scheduled_at)}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {a.duration_minutes ?? 30} min
                  </div>
                </TableCell>
                <TableCell>
                  {knownPatient && a.patient_id ? (
                    <Link
                      href={`/dashboard/patients/${a.patient_id}`}
                      className="font-medium text-ink hover:underline"
                    >
                      {displayName}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">
                      {displayName}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-ink-muted">
                  {a.guest_phone ?? a.guest_email ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_TONE[a.status] ?? "muted"} size="sm">
                    {STATUS_LABEL[a.status] ?? a.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {a.status === "scheduled" && (
                      <ActionForm
                        action={async () => {
                          "use server";
                          await setAppointmentStatus(a.id, "confirmed");
                        }}
                        label="Confirmar"
                      />
                    )}
                    {(a.status === "scheduled" ||
                      a.status === "confirmed") && (
                      <>
                        <ActionForm
                          action={async () => {
                            "use server";
                            await setAppointmentStatus(a.id, "completed");
                          }}
                          label="Completar"
                        />
                        <ActionForm
                          action={async () => {
                            "use server";
                            await setAppointmentStatus(a.id, "canceled");
                          }}
                          label="Cancelar"
                          variant="outline"
                        />
                      </>
                    )}
                    {!a.patient_id && a.guest_name && (
                      <ActionForm
                        action={async () => {
                          "use server";
                          await convertGuestToPatient(a.id);
                        }}
                        label="Crear paciente"
                        icon="user"
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ActionForm({
  action,
  label,
  variant = "ghost",
  icon,
}: {
  action: () => Promise<void>;
  label: string;
  variant?: "ghost" | "outline";
  icon?: "user";
}) {
  return (
    <form action={action} className="inline">
      <Button type="submit" variant={variant} size="sm">
        {icon === "user" && <UserPlus aria-hidden="true" />}
        {label}
      </Button>
    </form>
  );
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
