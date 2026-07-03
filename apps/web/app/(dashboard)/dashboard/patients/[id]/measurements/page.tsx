import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { AnthropometryFields } from "@/components/dashboard/anthropometry-fields";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { asBodyFatMethod } from "@/lib/anthropometry/body-fat";
import { createClient } from "@/lib/supabase/server";
import { MeasurementCompare } from "@/components/dashboard/measurements/measurement-compare";
import {
  ALL_NUMERIC_FIELDS,
  countFilledFields,
  type MeasurementNumericKey,
} from "@/components/dashboard/measurements/shared";

import { createMeasurement, deleteMeasurement } from "../actions";

// Edad en años a partir de la fecha de nacimiento (para Jackson-Pollock).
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

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string }>;

// Fila de measurements con todos los campos numéricos (para conteo + comparativa).
type MeasurementListRow = {
  id: string;
  measured_at: string;
  notes: string | null;
  source: string | null;
} & Record<MeasurementNumericKey, number | null>;

export default async function PatientMeasurementsPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, gender, height_cm, initial_weight_kg, birth_date")
    .eq("id", id)
    .maybeSingle();

  if (!patient) notFound();

  // Método de % grasa del profesional (tolerante a migración 0056 pendiente).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profRow } = await supabase
    .from("professionals")
    .select("body_fat_method")
    .eq("id", user?.id ?? "")
    .maybeSingle();
  const bodyFatMethod = asBodyFatMethod(
    (profRow as { body_fat_method?: unknown } | null)?.body_fat_method,
  );
  const ageYears = ageFromBirthDate(patient.birth_date);

  const { data: measurements } = await supabase
    .from("measurements")
    .select(
      `id, measured_at, notes, source, ${ALL_NUMERIC_FIELDS.join(", ")}`,
    )
    .eq("patient_id", id)
    .order("measured_at", { ascending: false })
    .returns<MeasurementListRow[]>();

  async function createAction(formData: FormData) {
    "use server";
    await createMeasurement(id, formData);
  }

  const weights = (measurements ?? [])
    .filter((m) => m.weight_kg != null)
    .reverse(); // ascending para el gráfico

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
        <PageHeader
          eyebrow="Mediciones"
          title={`Mediciones de ${patient.full_name}`}
          sub="Registra peso, composición corporal y perímetros para seguir el progreso a lo largo del tiempo."
        />
      </div>

      {weights.length >= 2 && <WeightSparkline data={weights} />}

      {measurements && measurements.length >= 2 && (
        <MeasurementCompare rows={measurements} />
      )}

      <div className="rounded-lg border border-border bg-surface p-5">
        <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
          Nueva medición
        </h2>
        <form action={createAction} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Fecha" htmlFor="measured_at">
              <Input
                id="measured_at"
                name="measured_at"
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
              />
            </Field>
            <Field label="Peso (kg)" htmlFor="weight_kg">
              <Input
                id="weight_kg"
                name="weight_kg"
                type="number"
                step="0.1"
                min="0"
                placeholder="72.5"
              />
            </Field>
            <Field label="% Grasa corporal" htmlFor="body_fat_percent">
              <Input
                id="body_fat_percent"
                name="body_fat_percent"
                type="number"
                step="0.1"
                min="0"
                max="80"
                placeholder="22.5"
              />
            </Field>
            <Field label="Masa muscular (kg)" htmlFor="muscle_mass_kg">
              <Input
                id="muscle_mass_kg"
                name="muscle_mass_kg"
                type="number"
                step="0.1"
                min="0"
                placeholder="55"
              />
            </Field>
          </div>

          <AnthropometryFields
            gender={patient.gender}
            heightCm={
              patient.height_cm != null ? Number(patient.height_cm) : null
            }
            weightKg={
              patient.initial_weight_kg != null
                ? Number(patient.initial_weight_kg)
                : null
            }
            bodyFatMethod={bodyFatMethod}
            ageYears={ageYears}
          />

          <Field label="Notas" htmlFor="notes">
            <Textarea id="notes" name="notes" rows={2} />
          </Field>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="default">
              Guardar medición
            </Button>
          </div>
        </form>
      </div>

      {(!measurements || measurements.length === 0) && (
        <div className="rounded-lg border border-dashed border-border bg-surface-soft p-8 text-center text-sm text-ink-muted">
          Aún no hay mediciones registradas.
        </div>
      )}

      {measurements && measurements.length > 0 && (
        <div className="rounded-lg border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Peso</TableHead>
                <TableHead>% Grasa</TableHead>
                <TableHead>Cintura</TableHead>
                <TableHead>Detalles</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {measurements.map((m) => {
                const detailHref = `/dashboard/patients/${id}/measurements/${m.id}`;
                const fieldCount = countFilledFields(m);
                return (
                  <TableRow
                    key={m.id}
                    className="cursor-pointer transition-colors duration-150 hover:bg-surface-soft"
                  >
                    <TableCell>
                      <Link
                        href={detailHref}
                        className="font-medium text-ink hover:text-accent"
                      >
                        {formatDate(m.measured_at)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={detailHref} className="block">
                        {formatKg(m.weight_kg)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={detailHref} className="block">
                        {formatPct(m.body_fat_percent)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={detailHref} className="block">
                        {formatCm(m.waist_cm)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      <Link href={detailHref} className="block">
                        {fieldCount > 0
                          ? `${fieldCount} ${fieldCount === 1 ? "medida" : "medidas"}`
                          : "—"}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      {formatSource(m.source)}
                    </TableCell>
                    <TableCell className="text-right">
                      <form
                        action={async () => {
                          "use server";
                          await deleteMeasurement(id, m.id);
                        }}
                        className="inline"
                      >
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          aria-label="Eliminar medición"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </form>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function WeightSparkline({
  data,
}: {
  data: Array<{ measured_at: string; weight_kg: number | null }>;
}) {
  const values = data
    .map((d) => d.weight_kg)
    .filter((v): v is number => v != null);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 600;
  const height = 80;
  const padding = 4;
  const stepX =
    values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;

  const points = values
    .map((v, i) => {
      const x = padding + i * stepX;
      const y = padding + ((max - v) / range) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const delta = last - first;

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
          Evolución del peso
        </h2>
        <p
          className={
            delta < 0
              ? "font-mono text-sm font-medium text-accent"
              : delta > 0
                ? "font-mono text-sm font-medium text-destructive"
                : "font-mono text-sm text-ink-muted"
          }
        >
          {delta > 0 ? "+" : ""}
          {delta.toFixed(1)} kg desde la primera medición
        </p>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        preserveAspectRatio="none"
        aria-label="Gráfico de evolución del peso"
      >
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-xs text-ink-faint">
        <span>{min.toFixed(1)} kg</span>
        <span>{max.toFixed(1)} kg</span>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function formatKg(n: number | null): string {
  return n == null ? "—" : `${Number(n).toFixed(1)} kg`;
}
function formatCm(n: number | null): string {
  return n == null ? "—" : `${Number(n).toFixed(0)} cm`;
}
function formatPct(n: number | null): string {
  return n == null ? "—" : `${Number(n).toFixed(1)}%`;
}
function formatSource(s: string | null): string {
  if (!s) return "—";
  return (
    {
      professional: "Tú",
      patient: "App del paciente",
      daily_coach: "Daily Coach",
    }[s] ?? s
  );
}
