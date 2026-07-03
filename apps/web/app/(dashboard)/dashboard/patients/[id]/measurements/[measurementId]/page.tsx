import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import {
  asBodyFatMethod,
  BODY_FAT_METHOD_META,
  calculateBodyFat,
  type Sex,
} from "@/lib/anthropometry/body-fat";
import { createClient } from "@/lib/supabase/server";
import {
  BASIC_FIELDS,
  bmiLabel,
  calculateBmi,
  calculateWhr,
  calculateWhtr,
  DIAMETER_FIELDS,
  FIELD_LABELS,
  formatField,
  formatValue,
  formatDate,
  formatSource,
  num,
  PERIMETER_FIELDS,
  SKINFOLD_FIELDS,
  sumSkinfolds,
  type MeasurementRow,
} from "@/components/dashboard/measurements/shared";

import { deleteMeasurement } from "../../actions";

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

// Columnas numéricas de measurements que cargamos (todas).
const NUMERIC_SELECT = [
  ...BASIC_FIELDS,
  ...PERIMETER_FIELDS,
  ...SKINFOLD_FIELDS,
  ...DIAMETER_FIELDS,
].join(", ");

type Params = Promise<{ id: string; measurementId: string }>;

export default async function MeasurementDetailPage({
  params,
}: {
  params: Params;
}) {
  const { id, measurementId } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, gender, height_cm, birth_date")
    .eq("id", id)
    .maybeSingle();

  if (!patient) notFound();

  const { data: measurement } = await supabase
    .from("measurements")
    .select(`id, measured_at, notes, source, ${NUMERIC_SELECT}`)
    .eq("id", measurementId)
    .eq("patient_id", id)
    .maybeSingle<MeasurementRow>();

  if (!measurement) notFound();

  const heightCm = patient.height_cm != null ? Number(patient.height_cm) : null;

  // ── % grasa calculado a partir de pliegues con el método del profesional ──
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profRow } = await supabase
    .from("professionals")
    .select("body_fat_method")
    .eq("id", user?.id ?? "")
    .maybeSingle();
  const method = asBodyFatMethod(
    (profRow as { body_fat_method?: unknown } | null)?.body_fat_method,
  );
  const sex: Sex = patient.gender === "female" ? "female" : "male";
  const ageYears = ageFromBirthDate(patient.birth_date);
  const calculatedBodyFat = calculateBodyFat(method, {
    sex,
    age: ageYears,
    skinfolds: {
      triceps_mm: measurement.triceps_skinfold_mm,
      subscapular_mm: measurement.subscapular_skinfold_mm,
      biceps_mm: measurement.biceps_skinfold_mm,
      suprailiac_mm: measurement.suprailiac_skinfold_mm,
      supraspinal_mm: measurement.supraspinal_skinfold_mm,
      abdominal_mm: measurement.abdominal_skinfold_mm,
      thigh_mm: measurement.thigh_skinfold_mm,
      calf_mm: measurement.calf_skinfold_mm,
      axilar_medial_mm: measurement.axilar_medial_skinfold_mm,
      muslo_medial_mm: measurement.muslo_medial_skinfold_mm,
      torax_mm: measurement.torax_skinfold_mm,
    },
  });

  const bmi = calculateBmi(measurement.weight_kg, heightCm);
  const whr = calculateWhr(measurement.waist_cm, measurement.hip_cm);
  const whtr = calculateWhtr(measurement.waist_cm, heightCm);
  const skinfoldSum = sumSkinfolds(measurement);

  const filledPerimeters = PERIMETER_FIELDS.filter(
    (k) => num(measurement[k]) != null,
  );
  const filledSkinfolds = SKINFOLD_FIELDS.filter(
    (k) => num(measurement[k]) != null,
  );
  const filledDiameters = DIAMETER_FIELDS.filter(
    (k) => num(measurement[k]) != null,
  );

  const storedBodyFat = num(measurement.body_fat_percent);
  const muscleMass = num(measurement.muscle_mass_kg);
  const weight = num(measurement.weight_kg);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}/measurements`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a mediciones
        </Link>
        <PageHeader
          eyebrow="Medición"
          title={formatDate(measurement.measured_at)}
          sub={`${patient.full_name} · registrada por ${formatSource(measurement.source)}`}
          actions={
            <form
              action={async () => {
                "use server";
                await deleteMeasurement(id, measurementId);
              }}
            >
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                aria-label="Eliminar medición"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Eliminar
              </Button>
            </form>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ── Básicos ── */}
        <SectionCard title="Básicos">
          <DataGrid
            items={[
              { label: "Peso", value: formatValue(weight, "kg") },
              {
                label: "Talla",
                value: formatValue(heightCm, "cm"),
                hint: "de la ficha",
              },
              {
                label: "IMC",
                value: bmi != null ? bmi.toFixed(1) : "—",
                hint: bmi != null ? bmiLabel(bmi) : undefined,
              },
            ]}
          />
        </SectionCard>

        {/* ── Composición corporal ── */}
        <SectionCard title="Composición corporal">
          <DataGrid
            items={[
              {
                label: "% Grasa (registrado)",
                value: formatValue(storedBodyFat, "%"),
              },
              {
                label: "% Grasa (calculado)",
                value: formatValue(calculatedBodyFat, "%"),
                hint:
                  calculatedBodyFat != null
                    ? BODY_FAT_METHOD_META[method].label
                    : "faltan pliegues",
              },
              {
                label: "Masa muscular",
                value: formatValue(muscleMass, "kg"),
              },
            ]}
          />
        </SectionCard>

        {/* ── Índices clínicos ── */}
        <SectionCard title="Índices clínicos">
          <DataGrid
            items={[
              {
                label: "IMC",
                value: bmi != null ? bmi.toFixed(1) : "—",
                hint: bmi != null ? bmiLabel(bmi) : undefined,
              },
              {
                label: "ICC",
                value: whr != null ? whr.toFixed(2) : "—",
                hint: "cintura / cadera",
              },
              {
                label: "ICT",
                value: whtr != null ? whtr.toFixed(2) : "—",
                hint: "cintura / talla",
              },
            ]}
          />
        </SectionCard>

        {/* ── Perímetros ── */}
        <SectionCard
          title="Perímetros"
          empty={filledPerimeters.length === 0}
          emptyText="Sin perímetros registrados."
        >
          {filledPerimeters.length > 0 && (
            <DataGrid
              items={filledPerimeters.map((k) => ({
                label: FIELD_LABELS[k],
                value: formatField(measurement, k),
              }))}
            />
          )}
        </SectionCard>

        {/* ── Pliegues cutáneos ── */}
        <SectionCard
          title="Pliegues cutáneos"
          empty={filledSkinfolds.length === 0}
          emptyText="Sin pliegues registrados."
        >
          {filledSkinfolds.length > 0 && (
            <>
              <DataGrid
                items={filledSkinfolds.map((k) => ({
                  label: FIELD_LABELS[k],
                  value: formatField(measurement, k),
                }))}
              />
              <div className="mt-4 flex items-baseline justify-between border-t border-border pt-3">
                <span className="text-sm text-ink-muted">Σ pliegues</span>
                <span className="font-mono text-sm font-medium text-ink">
                  {formatValue(skinfoldSum, "mm")}
                </span>
              </div>
            </>
          )}
        </SectionCard>

        {/* ── Diámetros óseos ── */}
        {filledDiameters.length > 0 && (
          <SectionCard title="Diámetros óseos">
            <DataGrid
              items={filledDiameters.map((k) => ({
                label: FIELD_LABELS[k],
                value: formatField(measurement, k),
              }))}
            />
          </SectionCard>
        )}
      </div>

      {measurement.notes && (
        <div className="rounded-lg border border-border bg-surface p-5">
          <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
            Notas
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-muted">
            {measurement.notes}
          </p>
        </div>
      )}
    </div>
  );
}

function SectionCard({
  title,
  children,
  empty,
  emptyText,
}: {
  title: string;
  children?: React.ReactNode;
  empty?: boolean;
  emptyText?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="font-display-sans text-base font-semibold tracking-tight text-ink">
        {title}
      </h2>
      <div className="mt-4">
        {empty ? (
          <p className="text-sm text-ink-faint">{emptyText ?? "Sin datos."}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function DataGrid({
  items,
}: {
  items: Array<{ label: string; value: string; hint?: string }>;
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
      {items.map((it) => (
        <div key={it.label} className="space-y-0.5">
          <dt className="text-xs text-ink-muted">{it.label}</dt>
          <dd className="font-mono text-sm font-medium text-ink">
            {it.value}
          </dd>
          {it.hint && (
            <dd className="text-[0.6875rem] text-ink-faint">{it.hint}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
