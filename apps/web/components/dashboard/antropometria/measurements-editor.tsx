"use client";

// Tabla de mediciones con fila expandible e inline-edit (Lote A). Cada fila
// muestra un resumen (fecha · peso · % grasa · cintura · N medidas) y, al
// expandir, el detalle COMPLETO agrupado: básicas, perímetros, los pliegues
// ISAK, diámetros óseos y la composición/índices derivados (read-only). Las
// medidas base se editan en sitio (click → input → Enter/blur); al guardar, el
// server recalcula los derivados y el toast lo confirma.

import * as React from "react";
import { Lock, LockOpen } from "lucide-react";

import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import {
  PERIMETER_FIELDS,
  SKINFOLD_FIELDS,
  DIAMETER_FIELDS,
  FIELD_LABELS,
  unitOf,
  formatValue,
  formatDate,
  formatSource,
  type FieldUnit,
} from "@/components/dashboard/measurements/shared";
import type { EditMeasurementResult } from "@/app/(dashboard)/dashboard/patients/[id]/measurements/inline-edit-actions";

export type EditorRow = {
  id: string;
  measuredAt: string;
  notes: string | null;
  source: string | null;
  filledCount: number;
  /** Medidas base (incluye height_cm como "Talla"). */
  values: Partial<Record<string, number | null>>;
};

export type DerivedView = {
  bmi: number | null;
  fatMassKg: number | null;
  fatFreeMassKg: number | null;
  leanBodyMassKg: number | null;
  residualMassKg: number | null;
  residualMassPct: number | null;
  bodyWaterKg: number | null;
  bodyWaterPct: number | null;
  ica: number | null;
  icc: number | null;
  idealWeightKg: number | null;
  correctedWeightKg: number | null;
  somatotype: string | null;
};

type EditAction = (
  measurementId: string,
  field: string,
  value: string | null,
) => Promise<EditMeasurementResult>;

// Una medición es "vieja" si tiene más de 7 días: editarla exige activar el
// toggle de la toolbar (salvaguarda contra cambios accidentales en históricos).
const OLD_DAYS = 7;
function isOldMeasurement(measuredAt: string): boolean {
  const t = new Date(measuredAt).getTime();
  if (Number.isNaN(t)) return false;
  return t < Date.now() - OLD_DAYS * 24 * 60 * 60 * 1000;
}

// ── Celda editable ────────────────────────────────────────────────────────
function EditableCell({
  rowId,
  field,
  value,
  unit,
  editAction,
  locked = false,
  oldUnlocked = false,
}: {
  rowId: string;
  field: string;
  value: number | null;
  unit: FieldUnit;
  editAction: EditAction;
  /** Medición vieja con el toggle apagado: no se puede editar. */
  locked?: boolean;
  /** Medición vieja con el toggle encendido: editable, marcada en ámbar. */
  oldUnlocked?: boolean;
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
        "Activa “Editar medidas pasadas” para modificar mediciones de más de 7 días.",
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
        className="w-20 rounded-md border border-accent bg-surface px-1.5 py-0.5 text-right font-mono text-sm text-ink outline-none"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "rounded-md px-1.5 py-0.5 text-right font-mono text-sm transition-colors",
        value == null ? "text-ink-faint" : "text-ink",
        pending && "opacity-50",
        locked
          ? "cursor-not-allowed opacity-70"
          : "hover:bg-accent/10",
        oldUnlocked &&
          "border border-[color:var(--warn)] bg-[color:var(--warn-tint)]",
      )}
      title={locked ? "Activa “Editar medidas pasadas”" : "Click para editar"}
    >
      {formatValue(value, unit)}
    </button>
  );
}

function ReadonlyCell({
  value,
  unit,
  decimals = 1,
}: {
  value: number | null;
  unit?: string;
  decimals?: number;
}) {
  return (
    <span className="font-mono text-sm text-ink-muted">
      {value == null ? "—" : `${value.toFixed(decimals)}${unit ? ` ${unit}` : ""}`}
    </span>
  );
}

function Group({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-soft/40 p-3">
      <div className="mb-2 flex items-center gap-2">
        <h5 className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
          {title}
        </h5>
        {badge ? (
          <span className="rounded-full bg-surface px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">
            {badge}
          </span>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        {children}
      </dl>
    </div>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-[11px] text-ink-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// ── Detalle expandido de una fila ──────────────────────────────────────────
function RowDetail({
  row,
  derived,
  editAction,
  locked = false,
  oldUnlocked = false,
}: {
  row: EditorRow;
  derived: DerivedView | undefined;
  editAction: EditAction;
  locked?: boolean;
  oldUnlocked?: boolean;
}) {
  const editable = (field: string, unit: FieldUnit) => (
    <EditableCell
      rowId={row.id}
      field={field}
      value={row.values[field] ?? null}
      unit={unit}
      editAction={editAction}
      locked={locked}
      oldUnlocked={oldUnlocked}
    />
  );

  return (
    <div className="space-y-3 border-t border-border bg-surface px-4 py-4">
      <Group title="Antropometría básica">
        <FieldRow label="Peso">{editable("weight_kg", "kg")}</FieldRow>
        <FieldRow label="Talla">{editable("height_cm", "cm")}</FieldRow>
        <FieldRow label="% grasa">{editable("body_fat_percent", "%")}</FieldRow>
        <FieldRow label="Masa muscular">
          {editable("muscle_mass_kg", "kg")}
        </FieldRow>
        <FieldRow label="IMC">
          <ReadonlyCell value={derived?.bmi ?? null} />
        </FieldRow>
      </Group>

      <Group title="Perímetros" badge={`${PERIMETER_FIELDS.length} sitios`}>
        {PERIMETER_FIELDS.map((f) => (
          <FieldRow key={f} label={FIELD_LABELS[f]}>
            {editable(f, unitOf(f))}
          </FieldRow>
        ))}
      </Group>

      <Group title="Pliegues cutáneos" badge={`${SKINFOLD_FIELDS.length} ISAK`}>
        {SKINFOLD_FIELDS.map((f) => (
          <FieldRow key={f} label={FIELD_LABELS[f]}>
            {editable(f, unitOf(f))}
          </FieldRow>
        ))}
      </Group>

      <Group title="Diámetros óseos" badge={`${DIAMETER_FIELDS.length} sitios`}>
        {DIAMETER_FIELDS.map((f) => (
          <FieldRow key={f} label={FIELD_LABELS[f]}>
            {editable(f, unitOf(f))}
          </FieldRow>
        ))}
      </Group>

      <Group title="Composición e índices (derivados, read-only)">
        <FieldRow label="Masa grasa">
          <ReadonlyCell value={derived?.fatMassKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Masa libre de grasa">
          <ReadonlyCell value={derived?.fatFreeMassKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Masa magra">
          <ReadonlyCell value={derived?.leanBodyMassKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Masa residual">
          <ReadonlyCell value={derived?.residualMassKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Agua corporal">
          <ReadonlyCell value={derived?.bodyWaterKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Peso ideal">
          <ReadonlyCell value={derived?.idealWeightKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="Peso corregido">
          <ReadonlyCell value={derived?.correctedWeightKg ?? null} unit="kg" />
        </FieldRow>
        <FieldRow label="ICA">
          <ReadonlyCell value={derived?.ica ?? null} decimals={2} />
        </FieldRow>
        <FieldRow label="ICC">
          <ReadonlyCell value={derived?.icc ?? null} decimals={2} />
        </FieldRow>
        <FieldRow label="Somatotipo">
          <span className="font-mono text-sm text-ink-muted">
            {derived?.somatotype ?? "—"}
          </span>
        </FieldRow>
      </Group>
    </div>
  );
}

// ── Tabla principal ────────────────────────────────────────────────────────
export function MeasurementsEditor({
  rows,
  derived,
  editAction,
}: {
  rows: EditorRow[];
  derived: Record<string, DerivedView>;
  editAction: EditAction;
}) {
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  // Salvaguarda: las mediciones >7 días están bloqueadas hasta activar este
  // toggle. No persiste entre sesiones (se reinicia al recargar).
  const [unlockOld, setUnlockOld] = React.useState(false);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-soft p-6 text-center text-sm text-ink-muted">
        Aún no hay mediciones registradas.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold text-ink">
          Mediciones · detalle editable
        </h3>
        <button
          type="button"
          onClick={() => setUnlockOld((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
            unlockOld
              ? "border-[color:var(--warn)] bg-[color:var(--warn)] text-white"
              : "border-border bg-surface text-ink hover:bg-surface-soft",
          )}
          title="Permite editar mediciones de más de 7 días"
          aria-pressed={unlockOld}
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
      <ul className="divide-y divide-border">
        {rows.map((row) => {
          const isOpen = expanded.has(row.id);
          const old = isOldMeasurement(row.measuredAt);
          const locked = old && !unlockOld;
          const oldUnlocked = old && unlockOld;
          return (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => toggle(row.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-soft"
                aria-expanded={isOpen}
              >
                <span
                  className={cn(
                    "font-mono text-xs text-ink-faint transition-transform",
                    isOpen && "rotate-90",
                  )}
                  aria-hidden="true"
                >
                  ▶
                </span>
                <span className="flex min-w-[7rem] items-center gap-1.5 text-sm font-medium text-ink">
                  {formatDate(row.measuredAt)}
                  {old ? (
                    locked ? (
                      <Lock
                        className="size-3 text-ink-faint"
                        aria-label="Medición protegida (más de 7 días)"
                      />
                    ) : (
                      <LockOpen
                        className="size-3 text-[color:var(--warn)]"
                        aria-label="Medición vieja desbloqueada"
                      />
                    )
                  ) : null}
                </span>
                <span className="min-w-[5rem] font-mono text-sm text-ink-muted">
                  {row.values.weight_kg != null
                    ? `${row.values.weight_kg} kg`
                    : "—"}
                </span>
                <span className="hidden min-w-[4rem] font-mono text-sm text-ink-muted sm:inline">
                  {row.values.body_fat_percent != null
                    ? `${row.values.body_fat_percent}%`
                    : "—"}
                </span>
                <span className="hidden flex-1 font-mono text-xs text-ink-faint sm:inline">
                  {row.filledCount} medidas · {formatSource(row.source)}
                </span>
              </button>
              {isOpen ? (
                <RowDetail
                  row={row}
                  derived={derived[row.id]}
                  editAction={editAction}
                  locked={locked}
                  oldUnlocked={oldUnlocked}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
