"use client";

import type {
  TrainingTiming,
  TrainingTimingBlock,
} from "@/lib/plans/athlete-types";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type AthleteFormProps, NumberField } from "./_shared";

const EMPTY_BLOCK: TrainingTimingBlock = {
  cho_g: null,
  protein_g: null,
  fat_g: null,
  notes: null,
};

const DEFAULTS: TrainingTiming = {
  pre_2_3h: { ...EMPTY_BLOCK },
  pre_30_60min: { ...EMPTY_BLOCK },
  intra: { cho_g_per_hour: null, electrolytes_ml: null, only_if_duration_min: 60 },
  post_0_30min: { cho_g_per_kg: null, protein_g: null, notes: null },
  post_1_2h: { full_meal: true, notes: null },
};

export function TrainingTimingForm({ value, onChange }: AthleteFormProps) {
  const v = value.training_timing ?? DEFAULTS;
  const set = (patch: Partial<TrainingTiming>) =>
    onChange({ ...value, training_timing: { ...v, ...patch } });

  return (
    <div className="space-y-4">
      <MacroBlock
        title="Pre 2–3 h"
        block={v.pre_2_3h}
        onChange={(b) => set({ pre_2_3h: b })}
      />
      <MacroBlock
        title="Pre 30–60 min"
        block={v.pre_30_60min}
        onChange={(b) => set({ pre_30_60min: b })}
      />

      <div className="space-y-2 rounded-md border border-border p-3">
        <p className="text-xs font-semibold text-foreground">Intra-entreno</p>
        <div className="grid grid-cols-3 gap-3">
          <NumberField
            label="CHO"
            suffix="g/h"
            value={v.intra.cho_g_per_hour}
            onChange={(x) =>
              set({ intra: { ...v.intra, cho_g_per_hour: x } })
            }
          />
          <NumberField
            label="Electrolitos"
            suffix="ml"
            value={v.intra.electrolytes_ml}
            onChange={(x) =>
              set({ intra: { ...v.intra, electrolytes_ml: x } })
            }
          />
          <NumberField
            label="Solo si dura ≥"
            suffix="min"
            value={v.intra.only_if_duration_min}
            onChange={(x) =>
              set({ intra: { ...v.intra, only_if_duration_min: x } })
            }
          />
        </div>
      </div>

      <div className="space-y-2 rounded-md border border-border p-3">
        <p className="text-xs font-semibold text-foreground">Post 0–30 min</p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="CHO"
            suffix="g/kg"
            step="0.1"
            value={v.post_0_30min.cho_g_per_kg}
            onChange={(x) =>
              set({ post_0_30min: { ...v.post_0_30min, cho_g_per_kg: x } })
            }
          />
          <NumberField
            label="Proteína"
            suffix="g"
            value={v.post_0_30min.protein_g}
            onChange={(x) =>
              set({ post_0_30min: { ...v.post_0_30min, protein_g: x } })
            }
          />
        </div>
        <Textarea
          rows={1}
          value={v.post_0_30min.notes ?? ""}
          onChange={(e) =>
            set({
              post_0_30min: {
                ...v.post_0_30min,
                notes: e.target.value || null,
              },
            })
          }
          placeholder="Notas…"
          className="text-sm"
        />
      </div>

      <div className="space-y-2 rounded-md border border-border p-3">
        <p className="text-xs font-semibold text-foreground">Post 1–2 h</p>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={v.post_1_2h.full_meal}
            onChange={(e) =>
              set({ post_1_2h: { ...v.post_1_2h, full_meal: e.target.checked } })
            }
            className="size-4 rounded border-border text-primary"
          />
          Comida completa
        </label>
        <Textarea
          rows={1}
          value={v.post_1_2h.notes ?? ""}
          onChange={(e) =>
            set({ post_1_2h: { ...v.post_1_2h, notes: e.target.value || null } })
          }
          placeholder="Notas…"
          className="text-sm"
        />
      </div>
    </div>
  );
}

function MacroBlock({
  title,
  block,
  onChange,
}: {
  title: string;
  block: TrainingTimingBlock;
  onChange: (b: TrainingTimingBlock) => void;
}) {
  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <div className="grid grid-cols-3 gap-3">
        <NumberField
          label="CHO"
          suffix="g"
          value={block.cho_g}
          onChange={(x) => onChange({ ...block, cho_g: x })}
        />
        <NumberField
          label="Proteína"
          suffix="g"
          value={block.protein_g}
          onChange={(x) => onChange({ ...block, protein_g: x })}
        />
        <NumberField
          label="Grasa"
          suffix="g"
          value={block.fat_g}
          onChange={(x) => onChange({ ...block, fat_g: x })}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Notas</Label>
        <Textarea
          rows={1}
          value={block.notes ?? ""}
          onChange={(e) => onChange({ ...block, notes: e.target.value || null })}
          className="text-sm"
        />
      </div>
    </div>
  );
}
