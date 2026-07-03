"use client";

// Tabla unificada de Antropometría (mockup v4 · Lote B). Reemplaza la vista plana
// `AntropometriaComparativa` por una tabla transpuesta: indicadores en filas,
// últimas N mediciones en columnas. Cinco secciones colapsables (básicas,
// perímetros, pliegues, diámetros óseos, índices/derivados), edición inline por
// celda de las medidas base, derivados read-only, flechas coloreadas por
// DESEABILIDAD clínica (INDICATOR_META), toggle Resumida/Completa, toggle para
// desbloquear medidas pasadas (>7 días) y botón de borrado por columna (Bug #18).
//
// Spec visual: docs/reference/mockups/kcaelum-antropometria-lote3-v4.html.
// El servidor recalcula los derivados tras cada edición (updateMeasurementField);
// esta tabla solo dispara la action y muestra el toast; la revalidación refresca.

import * as React from "react";
import { Lock, LockOpen, Trash2, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  PERIMETER_FIELDS,
  SKINFOLD_FIELDS,
  DIAMETER_FIELDS,
  FIELD_LABELS,
  unitOf,
  formatValue,
  bmiLabel,
  type FieldUnit,
} from "@/components/dashboard/measurements/shared";
import { arrowState } from "@/lib/anthropometry/indicator-meta";
import { getFormulaInfo } from "@/lib/anthropometry/formula-info";
import type { IndicatorKey } from "@/lib/anthropometry/indicator-meta";
import { IndicatorPopup } from "@/components/dashboard/antropometria/indicator-popup";
import type {
  EditorRow,
  DerivedView,
} from "@/components/dashboard/antropometria/measurements-editor";
import type { EditMeasurementResult } from "@/app/(dashboard)/dashboard/patients/[id]/measurements/inline-edit-actions";

type EditAction = (
  measurementId: string,
  field: string,
  value: string | null,
) => Promise<EditMeasurementResult>;

type DeleteAction = (measurementId: string) => Promise<EditMeasurementResult>;

type Sex = "M" | "F" | null;

// ── Deseabilidad clínica por medida base (columna de `measurements`) ──────────
// INDICATOR_META cubre los derivados; para las medidas base definimos acá su
// dirección deseable. Bajar es deseable en peso/%grasa/perímetros/pliegues;
// la masa muscular sube; talla, diámetros óseos y brazo contraído son neutros.
const BASE_DESIRABILITY: Record<string, boolean | null> = {
  weight_kg: false,
  body_fat_percent: false,
  muscle_mass_kg: true,
  height_cm: null,
  neck_cm: null,
  chest_cm: null,
  waist_cm: false,
  hip_cm: false,
  arm_cm: false,
  forearm_cm: false,
  thigh_cm: false,
  calf_cm: false,
  biceps_flexed_cm: null,
  humerus_diameter_cm: null,
  femur_diameter_cm: null,
};
for (const f of SKINFOLD_FIELDS) BASE_DESIRABILITY[f] = false;

// ── Tags clínicos ─────────────────────────────────────────────────────────────
type Tone = "ok" | "warn" | "err" | "neutral";
type ClinicalTag = { label: string; tone: Tone };

function bmiTag(v: number): ClinicalTag {
  const label = bmiLabel(v);
  if (v < 18.5) return { label, tone: "warn" };
  if (v < 25) return { label, tone: "ok" };
  if (v < 30) return { label, tone: "warn" };
  return { label, tone: "err" };
}

function waistTag(v: number, sex: Sex): ClinicalTag | null {
  // Umbrales de riesgo cardiometabólico (OMS/IDF): F 80/88, M 94/102.
  const [ok, high] = sex === "M" ? [94, 102] : [80, 88];
  if (v < ok) return { label: `<${ok}cm OK`, tone: "ok" };
  if (v < high) return { label: "vigilar", tone: "warn" };
  return { label: "riesgo", tone: "err" };
}

function icaTag(v: number): ClinicalTag {
  if (v < 0.5) return { label: "saludable", tone: "ok" };
  if (v < 0.6) return { label: "vigilar", tone: "warn" };
  return { label: "riesgo", tone: "err" };
}

function iccTag(v: number, sex: Sex): ClinicalTag {
  const [ok, high] = sex === "M" ? [0.9, 1.0] : [0.8, 0.85];
  if (v < ok) return { label: sex === "M" ? "normal M" : "normal F", tone: "ok" };
  if (v < high) return { label: "vigilancia", tone: "warn" };
  return { label: "riesgo alto", tone: "err" };
}

const TAG_CLASSES: Record<Tone, string> = {
  ok: "bg-accent/10 text-accent",
  warn: "bg-[color:var(--warn-tint)] text-[color:var(--warn-ink)]",
  err: "bg-destructive/10 text-destructive",
  neutral: "border border-border bg-surface-soft text-ink-muted",
};

function Tag({ tag }: { tag: ClinicalTag }) {
  return (
    <span
      className={cn(
        "ml-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em]",
        TAG_CLASSES[tag.tone],
      )}
    >
      {tag.label}
    </span>
  );
}

// ── Descriptor de fila ────────────────────────────────────────────────────────
type RowDef = {
  key: string;
  label: string;
  unit?: string;
  decimals: number;
  desirability: boolean | null;
  /** Medida base editable (clave en row.values) o derivado read-only. */
  editableField?: string;
  /** Getter de un derivado read-only. */
  getDerived?: (d: DerivedView | undefined) => number | null;
  /** Somatotipo se muestra como string. */
  getString?: (d: DerivedView | undefined) => string | null;
  /** Para popup clínico + ficha de fórmula. */
  indicatorKey?: IndicatorKey;
  /** Chip de fórmula activa junto al label. */
  formulaChip?: string | null;
  /** Tag clínico sobre la columna más reciente. */
  tag?: (v: number, sex: Sex) => ClinicalTag | null;
  /** Habilita el detalle expandible (chevron + sparkline + clínica). */
  expandable?: boolean;
};

type Section = {
  id: "basicas" | "perimetros" | "pliegues" | "diametros" | "indices";
  emoji: string;
  title: string;
  count: string;
  /** Abierta por defecto en modo Resumida. */
  summaryOpen: boolean;
  rows: RowDef[];
};

function buildSections(
  sex: Sex,
  bodyFatFormulaLabel: string | null,
  leanMassFormulaLabel: string | null,
): Section[] {
  const perimRows: RowDef[] = PERIMETER_FIELDS.map((f) => ({
    key: f,
    label: FIELD_LABELS[f],
    unit: unitOf(f),
    decimals: 1,
    desirability: BASE_DESIRABILITY[f] ?? null,
    editableField: f,
    tag:
      f === "waist_cm" ? (v: number, s: Sex) => waistTag(v, s) : undefined,
  }));

  const pliegueRows: RowDef[] = SKINFOLD_FIELDS.map((f) => ({
    key: f,
    label: FIELD_LABELS[f],
    unit: "mm",
    decimals: 1,
    desirability: false,
    editableField: f,
  }));

  const diamRows: RowDef[] = DIAMETER_FIELDS.map((f) => ({
    key: f,
    label: FIELD_LABELS[f],
    unit: "cm",
    decimals: 1,
    desirability: null,
    editableField: f,
  }));

  return [
    {
      id: "basicas",
      emoji: "📏",
      title: "Básicas",
      count: "4",
      summaryOpen: true,
      rows: [
        {
          key: "weight_kg",
          label: "Peso",
          unit: "kg",
          decimals: 1,
          desirability: false,
          editableField: "weight_kg",
          indicatorKey: "weight_kg",
          expandable: true,
        },
        {
          key: "body_fat_percent",
          label: "% Grasa",
          unit: "%",
          decimals: 1,
          desirability: false,
          editableField: "body_fat_percent",
          indicatorKey: "body_fat_percent",
          formulaChip: bodyFatFormulaLabel,
          expandable: true,
        },
        {
          key: "bmi",
          label: "IMC",
          decimals: 1,
          desirability: false,
          getDerived: (d) => d?.bmi ?? null,
          indicatorKey: "bmi",
          tag: (v) => bmiTag(v),
        },
        {
          key: "height_cm",
          label: "Talla",
          unit: "cm",
          decimals: 1,
          desirability: null,
          editableField: "height_cm",
        },
      ],
    },
    {
      id: "perimetros",
      emoji: "📐",
      title: "Perímetros",
      count: `${PERIMETER_FIELDS.length} medidas`,
      summaryOpen: false,
      rows: perimRows,
    },
    {
      id: "pliegues",
      emoji: "🤏",
      title: "Pliegues cutáneos",
      count: `${SKINFOLD_FIELDS.length} sitios ISAK`,
      summaryOpen: false,
      rows: pliegueRows,
    },
    {
      id: "diametros",
      emoji: "🦴",
      title: "Diámetros óseos",
      count: `${DIAMETER_FIELDS.length} medidas`,
      summaryOpen: false,
      rows: diamRows,
    },
    {
      id: "indices",
      emoji: "📊",
      title: "Índices y derivados",
      count: "read-only · se calculan",
      summaryOpen: true,
      rows: [
        {
          key: "ica",
          label: "ICA (cintura/talla)",
          decimals: 2,
          desirability: false,
          getDerived: (d) => d?.ica ?? null,
          indicatorKey: "ica",
          tag: (v) => icaTag(v),
          expandable: true,
        },
        {
          key: "icc",
          label: "ICC (cintura/cadera)",
          decimals: 2,
          desirability: false,
          getDerived: (d) => d?.icc ?? null,
          indicatorKey: "icc",
          tag: (v, s) => iccTag(v, s),
          expandable: true,
        },
        {
          key: "body_water_total_kg",
          label: "Agua corporal total",
          unit: "kg",
          decimals: 1,
          desirability: null,
          getDerived: (d) => d?.bodyWaterKg ?? null,
          indicatorKey: "body_water_total_kg",
        },
        {
          key: "fat_mass_kg",
          label: "Masa grasa",
          unit: "kg",
          decimals: 1,
          desirability: false,
          getDerived: (d) => d?.fatMassKg ?? null,
          indicatorKey: "fat_mass_kg",
          expandable: true,
        },
        {
          key: "fat_free_mass_kg",
          label: "Masa libre de grasa",
          unit: "kg",
          decimals: 1,
          desirability: true,
          getDerived: (d) => d?.fatFreeMassKg ?? null,
          indicatorKey: "fat_free_mass_kg",
        },
        {
          key: "lean_body_mass_kg",
          label: "Masa magra",
          unit: "kg",
          decimals: 1,
          desirability: true,
          getDerived: (d) => d?.leanBodyMassKg ?? null,
          indicatorKey: "lean_body_mass_kg",
          formulaChip: leanMassFormulaLabel,
        },
        {
          key: "residual_mass_kg",
          label: "Masa residual",
          unit: "kg",
          decimals: 1,
          desirability: null,
          getDerived: (d) => d?.residualMassKg ?? null,
          indicatorKey: "residual_mass_kg",
        },
        {
          key: "ideal_weight_kg",
          label: "Peso ideal",
          unit: "kg",
          decimals: 1,
          desirability: null,
          getDerived: (d) => d?.idealWeightKg ?? null,
          indicatorKey: "ideal_weight_kg",
        },
        {
          key: "somatotype",
          label: "Somatotipo",
          decimals: 1,
          desirability: null,
          getString: (d) => d?.somatotype ?? null,
          indicatorKey: "somatotype",
        },
      ],
    },
  ];
}

// ── Medición vieja (>7 días): edición bloqueada salvo toggle global ──────────
const OLD_DAYS = 7;
function isOld(measuredAt: string): boolean {
  const t = new Date(measuredAt).getTime();
  if (Number.isNaN(t)) return false;
  return t < Date.now() - OLD_DAYS * 24 * 60 * 60 * 1000;
}

function fmtColDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

function arrowGlyph(delta: number): string {
  if (delta > 0) return "▲";
  if (delta < 0) return "▼";
  return "●";
}

function arrowClass(delta: number, desirability: boolean | null): string {
  switch (arrowState(delta, desirability)) {
    case "good":
      return "text-accent";
    case "bad":
      return "text-destructive";
    default:
      return "text-ink-faint";
  }
}

// ── Celda editable inline ─────────────────────────────────────────────────────
function EditableCell({
  rowId,
  field,
  value,
  unit,
  editAction,
  locked,
  oldUnlocked,
}: {
  rowId: string;
  field: string;
  value: number | null;
  unit: string | undefined;
  editAction: EditAction;
  locked: boolean;
  oldUnlocked: boolean;
}) {
  const toast = useToast();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const orig = value == null ? "" : String(value);

  const open = () => {
    if (locked) {
      toast.warning(
        "Medición bloqueada",
        'Activa "Editar medidas pasadas" para modificar mediciones de más de 7 días.',
      );
      return;
    }
    setDraft(orig);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next === orig) return;
    startTransition(async () => {
      const r = await editAction(rowId, field, next === "" ? null : next);
      if (r.ok) toast.success("Guardado", "Recalculando derivados…");
      else toast.error("No se pudo guardar", r.error);
    });
  };

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        inputMode="decimal"
        step="0.1"
        min="0"
        defaultValue={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === "Escape") {
            setEditing(false);
          }
        }}
        className="w-16 rounded-md border border-accent bg-surface px-1 py-0.5 text-right font-mono text-[13px] text-ink outline-none"
      />
    );
  }

  const empty = value == null;
  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "rounded-md border border-transparent px-1.5 py-0.5 text-right font-mono text-[13px] transition-colors",
        empty ? "text-ink-faint" : "text-ink",
        pending && "opacity-50",
        locked
          ? "cursor-not-allowed opacity-70 hover:border-transparent"
          : "hover:border-accent hover:bg-surface",
        oldUnlocked &&
          "border-[color:var(--warn)] bg-[color:var(--warn-tint)] hover:border-[color:var(--warn)]",
      )}
      title={
        locked
          ? 'Activa "Editar medidas pasadas"'
          : empty
            ? "Agregar valor"
            : "Click para editar"
      }
    >
      {empty ? "—" : formatValue(value, (unit ?? "cm") as FieldUnit).split(" ")[0]}
    </button>
  );
}

function ReadonlyCell({
  value,
  decimals,
  str,
}: {
  value: number | null;
  decimals: number;
  str?: string | null;
}) {
  const text =
    str != null ? str : value == null ? "—" : value.toFixed(decimals);
  return (
    <span className="px-1.5 font-mono text-[13px] italic text-ink-muted">
      {text}
    </span>
  );
}

// ── Sparkline del detalle ─────────────────────────────────────────────────────
function Sparkline({ series }: { series: Array<number | null> }) {
  const pts = series
    .map((v, i) => ({ v, i }))
    .filter((p): p is { v: number; i: number } => p.v != null);
  if (pts.length < 2) {
    return (
      <div className="grid h-24 place-items-center rounded-lg border border-border bg-surface-soft text-[11px] text-ink-faint">
        Sin datos suficientes para graficar
      </div>
    );
  }
  const n = series.length;
  const values = pts.map((p) => p.v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const H = 32;
  const x = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * W);
  const y = (v: number) => H - ((v - min) / span) * (H - 6) - 3;
  const d = pts
    .map((p, k) => `${k === 0 ? "M" : "L"} ${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`)
    .join(" ");
  const last = pts[pts.length - 1]!;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="h-24 w-full rounded-lg border border-border bg-surface-soft p-1"
    >
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
      <circle cx={x(last.i)} cy={y(last.v)} r={1.6} fill="var(--accent)" />
    </svg>
  );
}

// ── Detalle expandido de una fila (gráfico + significado clínico) ────────────
function RowDetail({
  row,
  series,
  sex,
  colSpan,
}: {
  row: RowDef;
  series: Array<number | null>;
  sex: Sex;
  colSpan: number;
}) {
  const info = row.indicatorKey ? getFormulaInfo(row.indicatorKey) : null;
  const vals = series.filter((v): v is number => v != null);
  const first = vals[0];
  const last = vals[vals.length - 1];
  const delta = first != null && last != null ? last - first : null;
  const rangeForSex =
    info?.referenceRanges && sex
      ? sex === "M"
        ? info.referenceRanges.male
        : info.referenceRanges.female
      : null;

  return (
    <tr className="bg-surface-soft">
      <td colSpan={colSpan} className="px-3 pb-4 pt-1">
        <div className="grid gap-4 rounded-xl border border-border bg-surface p-4 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              Evolución · {vals.length} mediciones
            </p>
            <Sparkline series={series} />
            {vals.length >= 2 ? (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] text-ink-muted">
                <span>
                  Mín <b className="text-ink">{Math.min(...vals).toFixed(row.decimals)}</b>
                </span>
                <span>
                  Máx <b className="text-ink">{Math.max(...vals).toFixed(row.decimals)}</b>
                </span>
                {delta != null ? (
                  <span>
                    Δ{" "}
                    <b
                      className={
                        arrowState(delta, row.desirability) === "good"
                          ? "text-accent"
                          : arrowState(delta, row.desirability) === "bad"
                            ? "text-destructive"
                            : "text-ink"
                      }
                    >
                      {delta > 0 ? "+" : ""}
                      {delta.toFixed(row.decimals)}
                      {row.unit ? ` ${row.unit}` : ""}
                    </b>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              Significado clínico
            </p>
            {info ? (
              <>
                <p className="rounded-md bg-surface-soft px-2.5 py-1.5 font-mono text-[11px] leading-snug text-ink">
                  {info.formula}
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                  {info.clinicalMeaning}
                </p>
                {rangeForSex ? (
                  <p className="mt-2 border-t border-border pt-2 font-mono text-[10.5px] leading-snug text-ink-muted">
                    {rangeForSex}
                  </p>
                ) : null}
                <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                  {info.reference}
                </p>
              </>
            ) : (
              <p className="text-[12px] leading-relaxed text-ink-muted">
                Medida antropométrica directa. Su evolución se interpreta junto
                con el resto de la composición corporal.
              </p>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export function AntropometriaTablaUnificada({
  rows,
  derived,
  sex,
  bodyFatFormulaLabel = null,
  leanMassFormulaLabel = null,
  editAction,
  deleteAction,
  maxColumns = 5,
}: {
  /** Mediciones (orden indistinto; se ordenan por fecha adentro). */
  rows: EditorRow[];
  derived: Record<string, DerivedView>;
  sex: Sex;
  bodyFatFormulaLabel?: string | null;
  leanMassFormulaLabel?: string | null;
  editAction: EditAction;
  deleteAction: DeleteAction;
  maxColumns?: number;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [pendingDelete, startDelete] = React.useTransition();

  const sections = React.useMemo(
    () => buildSections(sex, bodyFatFormulaLabel, leanMassFormulaLabel),
    [sex, bodyFatFormulaLabel, leanMassFormulaLabel],
  );

  // Orden ascendente por fecha (antigua → reciente), como el mockup.
  const sorted = React.useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
      ),
    [rows],
  );
  const cols = sorted.slice(-maxColumns);

  const [view, setView] = React.useState<"resumida" | "completa">("resumida");
  const [openSections, setOpenSections] = React.useState<Set<string>>(
    () => new Set(sections.filter((s) => s.summaryOpen).map((s) => s.id)),
  );
  const [unlockOld, setUnlockOld] = React.useState(false);
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(new Set());

  // Cambiar de vista sincroniza qué secciones quedan abiertas.
  const applyView = (v: "resumida" | "completa") => {
    setView(v);
    setOpenSections(
      v === "completa"
        ? new Set(sections.map((s) => s.id))
        : new Set(sections.filter((s) => s.summaryOpen).map((s) => s.id)),
    );
  };

  const toggleSection = (id: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleRow = (key: string) =>
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const askDelete = (measurementId: string, measuredAt: string) => {
    const only = cols.length === 1 && sorted.length === 1;
    startDelete(async () => {
      const ok = await confirm({
        title: only
          ? "¿Borrar la única medición?"
          : `¿Borrar la medición del ${fmtColDate(measuredAt)}?`,
        description: only
          ? "Esta es la única medición del paciente. Se eliminará permanentemente y la tab quedará sin datos."
          : "Se eliminará permanentemente. Los derivados y gráficos de evolución se recalcularán sin este dato.",
        confirmLabel: "Sí, borrar",
        variant: "danger",
      });
      if (!ok) return;
      const r = await deleteAction(measurementId);
      if (r.ok) toast.success("Medición eliminada");
      else toast.error("No se pudo borrar", r.error);
    });
  };

  const baseValuesLatest = React.useMemo(() => {
    const latest = cols[cols.length - 1];
    if (!latest) return {} as Partial<Record<string, number | null>>;
    const d = derived[latest.id];
    return {
      weight_kg: latest.values.weight_kg ?? null,
      height_cm: latest.values.height_cm ?? null,
      body_fat_percent: latest.values.body_fat_percent ?? null,
      ideal_weight_kg: d?.idealWeightKg ?? null,
    };
  }, [cols, derived]);

  // Serie completa (todas las mediciones) de un indicador, para el sparkline.
  const seriesFor = (row: RowDef): Array<number | null> =>
    sorted.map((m) => {
      if (row.editableField) return m.values[row.editableField] ?? null;
      if (row.getDerived) return row.getDerived(derived[m.id]);
      return null;
    });

  const colSpan = cols.length + 1;

  if (cols.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold text-ink">Antropometría</h3>
        <p className="mt-3 text-sm text-ink-muted">
          Aún no hay mediciones para comparar.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-soft px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="inline-flex overflow-hidden rounded-lg border border-border bg-surface">
            {(["resumida", "completa"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => applyView(v)}
                className={cn(
                  "px-3.5 py-1.5 text-[13px] capitalize transition-colors",
                  view === v
                    ? "bg-ink font-medium text-surface"
                    : "text-ink-muted hover:bg-surface-soft",
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            · últimas {cols.length}{" "}
            {cols.length === 1 ? "medición" : "mediciones"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setUnlockOld((v) => !v)}
          aria-pressed={unlockOld}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] transition-colors",
            unlockOld
              ? "border-[color:var(--warn)] bg-[color:var(--warn)] font-medium text-white"
              : "border-border bg-surface text-ink-muted hover:border-[color:var(--warn)] hover:text-[color:var(--warn-ink)]",
          )}
          title="Permite editar mediciones de más de 7 días"
        >
          {unlockOld ? (
            <>
              <LockOpen className="size-3.5" aria-hidden="true" />
              Bloquear medidas pasadas
            </>
          ) : (
            <>
              <Lock className="size-3.5" aria-hidden="true" />
              Editar medidas pasadas
            </>
          )}
        </button>
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            <tr className="border-b border-border">
              <th className="sticky top-0 z-[5] w-[38%] bg-surface py-2.5 pr-3 text-left font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                Indicador
              </th>
              {cols.map((c) => {
                const old = isOld(c.measuredAt);
                return (
                  <th
                    key={c.id}
                    className="sticky top-0 z-[5] bg-surface px-2 py-2.5 text-right font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted"
                  >
                    <span className="inline-flex items-center gap-1">
                      {old ? (
                        unlockOld ? (
                          <LockOpen
                            className="size-2.5 text-[color:var(--warn)]"
                            aria-label="Medición vieja desbloqueada"
                          />
                        ) : (
                          <Lock
                            className="size-2.5 text-ink-faint"
                            aria-label="Medición protegida (>7 días)"
                          />
                        )
                      ) : null}
                      {fmtColDate(c.measuredAt)}
                      <button
                        type="button"
                        onClick={() => askDelete(c.id, c.measuredAt)}
                        disabled={pendingDelete}
                        aria-label={`Borrar medición del ${fmtColDate(c.measuredAt)}`}
                        title="Borrar esta medición"
                        className="text-ink-faint transition-colors hover:text-destructive disabled:opacity-40"
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                      </button>
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sections.map((section) => {
              const open = openSections.has(section.id);
              return (
                <React.Fragment key={section.id}>
                  <tr
                    className="cursor-pointer bg-surface-soft transition-colors hover:bg-[color:var(--border)]/40"
                    onClick={() => toggleSection(section.id)}
                  >
                    <td
                      colSpan={colSpan}
                      className="border-b border-border px-2 py-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-accent"
                    >
                      <ChevronRight
                        className={cn(
                          "mr-1.5 inline size-3 transition-transform",
                          open && "rotate-90",
                        )}
                        aria-hidden="true"
                      />
                      {section.emoji} {section.title}
                      <span className="ml-2 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[9px] font-normal normal-case tracking-normal text-ink-faint">
                        {section.count}
                      </span>
                    </td>
                  </tr>

                  {open &&
                    section.rows.map((row) => {
                      const rowExpanded = expandedRows.has(row.key);
                      const info = row.indicatorKey
                        ? getFormulaInfo(row.indicatorKey)
                        : null;
                      // Valor por columna + valor de la columna anterior (arrow).
                      const cellValues = cols.map((c) => {
                        if (row.editableField)
                          return c.values[row.editableField] ?? null;
                        if (row.getDerived) return row.getDerived(derived[c.id]);
                        return null;
                      });
                      const latestVal = cellValues[cellValues.length - 1];
                      const tag =
                        row.tag && latestVal != null
                          ? row.tag(latestVal, sex)
                          : null;

                      return (
                        <React.Fragment key={row.key}>
                          <tr className="border-b border-border/60 hover:bg-surface-soft/60">
                            <td className="py-2 pl-3 pr-3 text-left align-middle">
                              <span className="inline-flex items-center">
                                {row.expandable ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleRow(row.key)}
                                    aria-label={`Detalle de ${row.label}`}
                                    aria-expanded={rowExpanded}
                                    className="mr-1 text-ink-faint hover:text-accent"
                                  >
                                    <ChevronRight
                                      className={cn(
                                        "size-3 transition-transform",
                                        rowExpanded && "rotate-90 text-accent",
                                      )}
                                      aria-hidden="true"
                                    />
                                  </button>
                                ) : (
                                  <span className="mr-1 inline-block w-3" />
                                )}
                                <span className="text-ink">
                                  {info ? (
                                    <IndicatorPopup
                                      indicatorKey={row.indicatorKey!}
                                      sex={sex}
                                      baseValues={baseValuesLatest}
                                    >
                                      {row.label}
                                    </IndicatorPopup>
                                  ) : (
                                    row.label
                                  )}
                                </span>
                                {row.unit ? (
                                  <span className="ml-1 font-mono text-[10px] text-ink-faint">
                                    {row.unit}
                                  </span>
                                ) : null}
                                {row.formulaChip ? (
                                  <span className="ml-1.5 rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[9px] text-accent">
                                    {row.formulaChip}
                                  </span>
                                ) : null}
                              </span>
                            </td>
                            {cols.map((c, i) => {
                              const v = cellValues[i] ?? null;
                              const prev = i > 0 ? cellValues[i - 1] ?? null : null;
                              const delta =
                                v != null && prev != null ? v - prev : null;
                              const old = isOld(c.measuredAt);
                              const editable = row.editableField != null;
                              const isLast = i === cols.length - 1;
                              return (
                                <td
                                  key={c.id}
                                  className="whitespace-nowrap px-2 py-2 text-right align-middle"
                                >
                                  {delta != null ? (
                                    <span
                                      className={cn(
                                        "mr-0.5 text-[10px]",
                                        arrowClass(delta, row.desirability),
                                      )}
                                    >
                                      {arrowGlyph(delta)}
                                    </span>
                                  ) : null}
                                  {editable ? (
                                    <EditableCell
                                      rowId={c.id}
                                      field={row.editableField!}
                                      value={v}
                                      unit={row.unit}
                                      editAction={editAction}
                                      locked={old && !unlockOld}
                                      oldUnlocked={old && unlockOld}
                                    />
                                  ) : row.getString ? (
                                    <ReadonlyCell
                                      value={null}
                                      decimals={row.decimals}
                                      str={row.getString(derived[c.id])}
                                    />
                                  ) : (
                                    <ReadonlyCell value={v} decimals={row.decimals} />
                                  )}
                                  {isLast && tag ? <Tag tag={tag} /> : null}
                                </td>
                              );
                            })}
                          </tr>
                          {row.expandable && rowExpanded ? (
                            <RowDetail
                              row={row}
                              series={seriesFor(row)}
                              sex={sex}
                              colSpan={colSpan}
                            />
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11.5px] italic text-ink-faint">
        💡 Click en el nombre (▶) para ver gráfico e interpretación. Click en un
        valor para editar. Las medidas de más de 7 días requieren activar
        &ldquo;Editar medidas pasadas&rdquo;.
      </p>
    </div>
  );
}
