"use client";

import type {
  SupplementEntry,
  SupplementEvidence,
} from "@/lib/plans/athlete-types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type AthleteFormProps } from "./_shared";

// Activos genéricos (no marcas) con su nivel de evidencia hardcodeado.
const CATALOG: {
  active: string;
  label: string;
  evidence: SupplementEvidence;
}[] = [
  { active: "creatina_monohidratada", label: "Creatina monohidratada", evidence: "strong" },
  { active: "cafeina", label: "Cafeína", evidence: "strong" },
  { active: "beta_alanina", label: "Beta-alanina", evidence: "strong" },
  { active: "citrulina_malato", label: "Citrulina malato", evidence: "moderate" },
  { active: "nitrato_remolacha", label: "Nitrato (remolacha)", evidence: "moderate" },
  { active: "bicarbonato_sodio", label: "Bicarbonato de sodio", evidence: "strong" },
  { active: "whey_protein", label: "Whey protein", evidence: "strong" },
  { active: "caseina", label: "Caseína", evidence: "moderate" },
  { active: "taurina", label: "Taurina", evidence: "mixed" },
  { active: "glutamina", label: "Glutamina", evidence: "weak" },
  { active: "hmb", label: "HMB", evidence: "mixed" },
  { active: "ashwagandha", label: "Ashwagandha", evidence: "moderate" },
  { active: "multivitaminico", label: "Multivitamínico", evidence: "mixed" },
  { active: "omega3_epa_dha", label: "Omega-3 EPA+DHA", evidence: "moderate" },
  { active: "vitamin_d3", label: "Vitamina D3", evidence: "moderate" },
];

const EVIDENCE_LABEL: Record<SupplementEvidence, string> = {
  strong: "Fuerte",
  moderate: "Moderada",
  mixed: "Mixta",
  weak: "Débil",
};
const EVIDENCE_CLASS: Record<SupplementEvidence, string> = {
  strong: "bg-emerald-100 text-emerald-800",
  moderate: "bg-sky-100 text-sky-800",
  mixed: "bg-amber-100 text-amber-800",
  weak: "bg-secondary text-muted-foreground",
};

export function SupplementsForm({ value, onChange }: AthleteFormProps) {
  const list = value.supplements ?? [];
  const selected = new Map(list.map((s) => [s.active, s]));

  function setList(next: SupplementEntry[]) {
    onChange({ ...value, supplements: next.length > 0 ? next : null });
  }

  function toggle(active: string, evidence: SupplementEvidence) {
    if (selected.has(active)) {
      setList(list.filter((s) => s.active !== active));
    } else {
      setList([
        ...list,
        {
          active,
          dosage: "",
          timing: "",
          evidence_strength: evidence,
          notes: "",
        },
      ]);
    }
  }

  function update(active: string, patch: Partial<SupplementEntry>) {
    setList(list.map((s) => (s.active === active ? { ...s, ...patch } : s)));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {CATALOG.map((c) => {
          const on = selected.has(c.active);
          return (
            <button
              key={c.active}
              type="button"
              onClick={() => toggle(c.active, c.evidence)}
              className={
                "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
                (on
                  ? "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground")
              }
            >
              {on ? "✓ " : "+ "}
              {c.label}
            </button>
          );
        })}
      </div>

      {list.length > 0 && (
        <ul className="space-y-2">
          {list.map((s) => {
            const meta = CATALOG.find((c) => c.active === s.active);
            return (
              <li
                key={s.active}
                className="space-y-2 rounded-md border border-border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {meta?.label ?? s.active}
                  </span>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-[10px] font-medium " +
                      EVIDENCE_CLASS[s.evidence_strength]
                    }
                  >
                    Evidencia: {EVIDENCE_LABEL[s.evidence_strength]}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={s.dosage}
                    onChange={(e) => update(s.active, { dosage: e.target.value })}
                    placeholder="Dosis (ej. 5 g/día)"
                    className="h-9 text-sm"
                  />
                  <Input
                    value={s.timing}
                    onChange={(e) => update(s.active, { timing: e.target.value })}
                    placeholder="Timing (ej. post-entreno)"
                    className="h-9 text-sm"
                  />
                </div>
                <Textarea
                  rows={1}
                  value={s.notes}
                  onChange={(e) => update(s.active, { notes: e.target.value })}
                  placeholder="Notas del nutricionista…"
                  className="text-sm"
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
