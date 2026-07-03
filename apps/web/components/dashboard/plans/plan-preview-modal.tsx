"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Copy,
  Loader2,
  Pencil,
  Share2,
  X,
} from "lucide-react";

import { createPlanShareUrl } from "@/lib/plans/share-url";

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

const INDICATION_LABEL: Record<string, string> = {
  horarios: "Horarios",
  reglas: "Reglas",
  digestion: "Digestión",
  hidratacion: "Hidratación",
  suplementos: "Suplementos",
  recovery: "Recuperación",
  vino_alcohol: "Vino / alcohol",
  trasnoche: "Trasnoche",
  consulta: "Consulta",
  otros: "Otros",
};

type PreviewData = {
  patientId: string;
  patientName: string | null;
  plan: {
    title: string;
    description: string | null;
    total_calories: number | null;
    target_protein_g: number | null;
    target_carbs_g: number | null;
    target_fat_g: number | null;
    format: string | null;
    created_at: string;
  };
  meals: {
    mealType: string;
    name: string;
    description: string | null;
    calories: number | null;
    items: { name: string; quantityG: number | null; householdMeasure: string | null }[];
  }[];
  indications: { type: string; title: string | null; content: string }[];
  athlete: { label: string; summary: string }[];
  shareUrl: string | null;
};

type Props = {
  planId: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function PlanPreviewModal({ planId, trigger, open, onOpenChange }: Props) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open != null;
  const isOpen = isControlled ? open : internalOpen;

  const setOpen = useCallback(
    (v: boolean) => {
      if (isControlled) onOpenChange?.(v);
      else setInternalOpen(v);
    },
    [isControlled, onOpenChange],
  );

  const [data, setData] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [athleteOpen, setAthleteOpen] = useState(false);

  useEffect(() => {
    if (!isOpen || data) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/plans/${planId}/preview`)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.ok) {
          setData(json as PreviewData);
          setShareUrl(json.shareUrl ?? null);
        } else {
          setError(json.message ?? "No se pudo cargar el plan.");
        }
      })
      .catch(() => {
        if (!cancelled) setError("No se pudo cargar el plan.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, planId, data]);

  // Cerrar con Escape.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setOpen]);

  async function onShare() {
    setCopied(false);
    let url = shareUrl;
    if (!url) {
      setSharing(true);
      const res = await createPlanShareUrl(planId);
      setSharing(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      url = res.url;
      setShareUrl(url);
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copia el link manualmente: " + url);
    }
  }

  return (
    <>
      {trigger ? (
        <span onClick={() => setOpen(true)}>{trigger}</span>
      ) : null}

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="my-8 w-full max-w-2xl rounded-xl border border-border bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border p-6">
              <div className="min-w-0">
                <p className="kc-eyebrow">Vista previa</p>
                <h2 className="mt-0.5 truncate font-display-sans text-xl font-semibold text-ink">
                  {data?.plan.title ?? "Plan"}
                </h2>
                {data ? (
                  <p className="mt-1 font-mono text-[11px] text-ink-muted">
                    {data.patientName ?? "—"} ·{" "}
                    {new Date(data.plan.created_at).toLocaleDateString("es-PE", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[60vh] overflow-y-auto p-6">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-ink-muted">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : error ? (
                <p className="py-8 text-center text-sm text-destructive">{error}</p>
              ) : data ? (
                <div className="space-y-6">
                  {/* Macros */}
                  <div className="grid grid-cols-4 gap-2">
                    <MacroCard
                      label="kcal"
                      value={data.plan.total_calories}
                      big
                    />
                    <MacroCard label="Carbs" value={data.plan.target_carbs_g} unit="g" />
                    <MacroCard label="Prot." value={data.plan.target_protein_g} unit="g" />
                    <MacroCard label="Grasa" value={data.plan.target_fat_g} unit="g" />
                  </div>

                  {data.plan.description ? (
                    <p className="text-sm text-ink-muted">{data.plan.description}</p>
                  ) : null}

                  {/* Comidas */}
                  <div className="space-y-3">
                    {data.meals.map((meal, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-border bg-surface-soft p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                              {MEAL_LABEL[meal.mealType] ?? meal.mealType}
                            </p>
                            <h3 className="font-display-sans text-base font-semibold text-ink">
                              {meal.name}
                            </h3>
                          </div>
                          {meal.calories ? (
                            <span className="shrink-0 font-mono text-sm text-ink-muted">
                              {meal.calories} kcal
                            </span>
                          ) : null}
                        </div>
                        {meal.items.length > 0 ? (
                          <ul className="mt-3 space-y-1">
                            {meal.items.map((it, j) => (
                              <li
                                key={j}
                                className="flex justify-between gap-3 text-sm"
                              >
                                <span className="text-ink">{it.name}</span>
                                <span className="shrink-0 font-mono text-ink-muted">
                                  {it.quantityG ? `${it.quantityG} g` : ""}
                                  {it.householdMeasure ? ` · ${it.householdMeasure}` : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {meal.description ? (
                          <p className="mt-2 text-xs text-ink-muted">
                            {meal.description}
                          </p>
                        ) : null}
                      </div>
                    ))}
                    {data.meals.length === 0 ? (
                      <p className="text-sm text-ink-muted">
                        Este plan aún no tiene comidas.
                      </p>
                    ) : null}
                  </div>

                  {/* Indicaciones */}
                  {data.indications.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="kc-eyebrow">Indicaciones clínicas</h3>
                      {data.indications.map((ind, i) => (
                        <div key={i} className="rounded-lg bg-surface-soft p-3">
                          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-faint">
                            {ind.title?.trim() ||
                              INDICATION_LABEL[ind.type] ||
                              ind.type}
                          </p>
                          <p className="mt-1 whitespace-pre-line text-sm text-ink">
                            {ind.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Modo deportista (colapsable) */}
                  {data.athlete.length > 0 ? (
                    <div className="rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => setAthleteOpen((v) => !v)}
                        className="flex w-full items-center justify-between p-3 text-left"
                      >
                        <span className="kc-eyebrow">
                          Modo deportista ({data.athlete.length})
                        </span>
                        <ChevronDown
                          className={
                            "size-4 text-ink-muted transition-transform " +
                            (athleteOpen ? "rotate-180" : "")
                          }
                        />
                      </button>
                      {athleteOpen ? (
                        <div className="space-y-2 border-t border-border p-3">
                          {data.athlete.map((a, i) => (
                            <div key={i}>
                              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                                {a.label}
                              </p>
                              <p className="mt-0.5 text-sm text-ink">{a.summary}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-border p-4">
              <button
                type="button"
                onClick={onShare}
                disabled={sharing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm font-medium text-ink hover:border-foreground disabled:opacity-60"
              >
                {sharing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : copied ? (
                  <Check className="size-4 text-accent" />
                ) : shareUrl ? (
                  <Copy className="size-4" />
                ) : (
                  <Share2 className="size-4" />
                )}
                {copied ? "Copiado" : "Compartir link público"}
              </button>
              {data ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(
                      `/dashboard/patients/${data.patientId}/plans/${planId}/edit`,
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  <Pencil className="size-4" />
                  Editar este plan
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function MacroCard({
  label,
  value,
  unit,
  big,
}: {
  label: string;
  value: number | null;
  unit?: string;
  big?: boolean;
}) {
  return (
    <div className="rounded-lg bg-surface-soft p-2.5 text-center">
      <span
        className={
          "block font-display font-extrabold leading-none text-ink " +
          (big ? "text-xl" : "text-lg")
        }
      >
        {value != null ? value.toLocaleString("es-PE") : "—"}
        {unit ? <span className="text-xs font-normal text-ink-muted">{unit}</span> : null}
      </span>
      <span className="mt-1 block font-mono text-[8px] uppercase tracking-[0.1em] text-ink-faint">
        {label}
      </span>
    </div>
  );
}
